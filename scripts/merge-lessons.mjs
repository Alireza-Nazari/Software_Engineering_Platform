#!/usr/bin/env node
// Merges finished lesson branches into master with the same checks the Sonnet merge agent ran,
// but as a plain script (no model tokens). Each branch is merged with --no-commit, checked, and
// committed only if its lesson passes lint and code verification; otherwise the merge is aborted
// and the branch is reported for an agent to fix.
//
// Usage: node scripts/merge-lessons.mjs [--build] [--out=result.json] <branch> [<branch> ...]
// Prints (and optionally writes) JSON: { merged: [...], failed: [{branch, reason, output}], build, coverage }
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmdirSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const LOCK = join(REPO, '.git/sea-merge-lock');
const SCRATCH = /\/(\.[^/]+|venv|env|__pycache__|node_modules|site-packages|[^/]*\.dist-info|[^/]*\.egg-info)\/|\.(so|pyc|dylib|whl)$/;
const SIGN = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';
const args = process.argv.slice(2);
const build = args.includes('--build');
const outArg = args.find((a) => a.startsWith('--out='));
const branches = args.filter((a) => !a.startsWith('--'));

const sh = (cmd, cmdArgs, opts = {}) => spawnSync(cmd, cmdArgs, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const git = (...a) => sh('git', a);
const tail = (s, n = 1500) => (s || '').slice(-n);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function lock() {
  for (;;) {
    try { mkdirSync(LOCK); return; } catch {
      try { if (Date.now() - statSync(LOCK).mtimeMs > 3 * 3600 * 1000) { rmdirSync(LOCK); continue; } } catch {}
      sleep(20000);
    }
  }
}

function lessonFolder(branch) {
  const files = git('diff', '--name-only', `master...${branch}`).stdout.split('\n').filter(Boolean);
  const folders = new Set(files.map((f) => f.split('/').slice(0, 5).join('/')));
  const lessonOnly = files.every((f) => f.startsWith('content/stages/'));
  const history = git('log', '--name-only', '--format=', `master..${branch}`).stdout.split('\n').filter(Boolean);
  return { files, folders: [...folders], lessonOnly, dirtyHistory: history.some((f) => SCRATCH.test(f)) };
}

function check(folder) {
  const rel = folder.replace(/^content\/stages\//, '');
  const lint = sh('node', ['scripts/lint-content.mjs', rel]);
  if (lint.status !== 0) return { ok: false, reason: 'lint-content errors', output: tail(lint.stdout + lint.stderr) };
  if (!/lint-content: 1 lesson\(s\)/.test(lint.stdout)) return { ok: false, reason: 'lint-content did not find exactly this lesson', output: tail(lint.stdout) };
  const verify = sh('node', ['scripts/verify-code.mjs', folder], { timeout: 30 * 60 * 1000 });
  if (verify.status !== 0) return { ok: false, reason: 'verify-code failures', output: tail(verify.stdout + verify.stderr) };
  return { ok: true };
}

const result = { merged: [], failed: [], duplicates: [], build: null, coverage: null };
lock();
try {
  if (git('symbolic-ref', '--short', 'HEAD').stdout.trim() !== 'master') throw new Error('main checkout is not on master');
  if (git('status', '--porcelain', '--untracked-files=no').stdout.trim()) throw new Error('master has uncommitted changes');
  sh('npm', ['run', '-s', 'syllabus:quiet']);
  for (const branch of branches) {
    if (git('rev-parse', '--verify', '--quiet', `refs/heads/${branch}`).status !== 0) { result.failed.push({ branch, reason: 'branch not found' }); continue; }
    if (git('merge-base', '--is-ancestor', branch, 'master').status === 0) { result.merged.push({ branch, note: 'already merged' }); continue; }
    const info = lessonFolder(branch);
    const lessonDirs = info.folders.filter((f) => f.startsWith('content/stages/'));
    if (lessonDirs.length !== 1) { result.failed.push({ branch, reason: `expected one lesson folder, found: ${info.folders.join(', ')}` }); continue; }
    const folder = lessonDirs[0];
    if (git('cat-file', '-e', `master:${folder}/index.mdx`).status === 0) {
      // Another version of this lesson is already on master (duplicate branch from an earlier run).
      result.duplicates = result.duplicates || [];
      result.duplicates.push({ branch, folder });
      continue;
    }
    if (info.dirtyHistory || !info.lessonOnly) {
      // Copy only the lesson files so scratch folders or stray edits never enter master history.
      git('checkout', branch, '--', folder);
      const junk = git('ls-files', '--', folder).stdout.split('\n').filter((f) => f && SCRATCH.test(f));
      if (junk.length) git('rm', '-r', '-q', '--cached', '--', ...junk);
      const c = check(folder);
      if (!c.ok) { git('rm', '-r', '-q', '-f', '--', folder); result.failed.push({ branch, ...c }); continue; }
      git('commit', '-q', '-m', `Lesson from ${branch} (lesson files only)\n\n${SIGN}`);
      result.merged.push({ branch, folder, mode: 'copied' });
      continue;
    }
    const m = git('merge', '--no-ff', '--no-commit', branch);
    if (m.status !== 0) { git('merge', '--abort'); result.failed.push({ branch, reason: 'merge conflict', output: tail(m.stdout + m.stderr) }); continue; }
    const c = check(folder);
    if (!c.ok) { git('merge', '--abort'); result.failed.push({ branch, ...c }); continue; }
    git('commit', '-q', '--no-edit', '-m', `Merge branch '${branch}'\n\n${SIGN}`);
    result.merged.push({ branch, folder, mode: 'merged' });
  }
  if (result.merged.some((m) => m.folder)) {
    const cov = sh('node', ['scripts/check-coverage.mjs']);
    result.coverage = tail(cov.stdout, 1200);
    if (build) {
      const b = sh('npm', ['run', '-s', 'build'], { timeout: 45 * 60 * 1000 });
      result.build = b.status === 0 ? 'ok' : `FAILED: ${tail(b.stdout + b.stderr, 2500)}`;
    }
    const ids = result.merged.filter((m) => m.folder).map((m) => m.folder.replace('content/stages/', ''));
    appendFileSync(join(REPO, 'PROGRESS.md'), `\n- ${new Date().toISOString().slice(0, 16).replace('T', ' ')} merged ${ids.length} lesson(s): ${ids.join(', ')}${result.build ? ` · build ${result.build.startsWith('ok') ? 'ok' : 'FAILED'}` : ''}\n`);
    git('add', 'PROGRESS.md');
    git('commit', '-q', '-m', `Progress: merged ${ids.length} lesson(s)\n\n${SIGN}`);
  }
  // Free disk: remove clean worktrees of branches that are now merged.
  const wt = git('worktree', 'list', '--porcelain').stdout.split('\n\n');
  for (const block of wt) {
    const path = /^worktree (.*)$/m.exec(block)?.[1];
    const br = /^branch refs\/heads\/(.*)$/m.exec(block)?.[1];
    if (!path || !br || path === REPO) continue;
    // A branch just created from master (a draft that is still being written) is also an ancestor
    // of master, so require a real merge commit for the branch before removing its worktree.
    if (git('merge-base', '--is-ancestor', br, 'master').status !== 0) continue;
    if (!git('log', 'master', '--merges', '-1', '--format=%H', `--grep=^Merge branch '${br}'`).stdout.trim()) continue;
    git('worktree', 'remove', path);
  }
  git('worktree', 'prune');
} catch (e) {
  result.error = String(e.message || e);
} finally {
  try { rmdirSync(LOCK); } catch {}
}
const json = JSON.stringify(result, null, 2);
if (outArg) writeFileSync(outArg.slice(6), json);
console.log(json);
