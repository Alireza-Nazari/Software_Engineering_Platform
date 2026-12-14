#!/usr/bin/env node
// Lists the lessons of one or more stages that are not yet on master, as compact JSON, ordered:
// reviewed/verified branches first ("Lesson"/"Revise" commits), then Codex drafts, then the rest
// in plan order. Used by the content workflow instead of a model doing the same git queries.
// Usage: node scripts/select-lessons.mjs <stage> [<stage> ...]
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const REPO = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const draftedOnly = process.argv.includes('--drafted'); // only lessons Codex (or a Claude agent) has already drafted
const undraftedOnly = process.argv.includes('--undrafted'); // only lessons with no draft and no Codex claim (for Claude to draft)
const stages = new Set(process.argv.slice(2).filter((a) => !a.startsWith('--')).map(Number));
spawnSync('npm', ['run', '-s', 'syllabus:quiet'], { cwd: REPO });
const plan = JSON.parse(readFileSync(`${REPO}/coverage/plan.json`, 'utf8'));
const git = (...a) => spawnSync('git', a, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout;
const onMaster = new Set(git('ls-tree', '-r', '--name-only', 'master', 'content/stages').split('\n'));
const branches = new Set(git('for-each-ref', '--format=%(refname:short)', 'refs/heads/team/').split('\n'));

const rank = (l) => {
  const br = `team/l-${l.id.replace(/\//g, '-')}`;
  if (!branches.has(br)) return 2;
  const subjects = git('log', '--format=%s', `master..${br}`);
  if (/^(Lesson|Revise) /m.test(subjects)) return 0;
  if (/^Codex draft /m.test(subjects)) return 1;
  return 2;
};
const todo = plan.lessons
  .filter((l) => stages.has(l.stage) && !onMaster.has(`content/stages/${l.stageDir}/${l.module}/${l.slug}/index.mdx`))
  .map((l, i) => ({ l, i, r: rank(l) }));
const out = todo
  .filter((x) => !draftedOnly || x.r < 2)
  .filter((x) => !undraftedOnly || x.r === 2)
  // Never hand out a lesson the Codex drafter is writing right now (its claim folder exists).
  .filter((x) => x.r < 2 || !existsSync(`${REPO}/.git/sea-drafting/${x.l.id.replace(/\//g, '-')}`))
  .sort((a, b) => a.r - b.r || a.i - b.i)
  .map(({ l }) => ({ id: l.id, stage: l.stage, stageDir: l.stageDir, module: l.module, slug: l.slug, title: l.title, minutes: l.minutes }));
// Codex counts as limited when the drafter's latest LIMIT line is recent and no draft finished after it.
let codexLimited = false;
try {
  const log = readFileSync(`${REPO}/.git/sea-drafter.log`, 'utf8').trim().split('\n');
  const last = (re) => { for (let i = log.length - 1; i >= 0; i--) if (re.test(log[i])) return i; return -1; };
  const li = last(/ LIMIT /), di = last(/ DONE /);
  if (li > di) codexLimited = Date.now() - new Date(log[li].slice(0, 19).replace(' ', 'T')).getTime() < 45 * 60 * 1000;
} catch {}
console.log(JSON.stringify({ remaining: todo.length, codexLimited, lessons: out }));
