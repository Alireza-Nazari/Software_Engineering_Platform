#!/usr/bin/env python3
"""Background Codex drafter for SE Academy.

Keeps N Codex (gpt-6-astra, xhigh) drafts running ahead of the Claude review runs, so Claude
agents never sit idle waiting for Codex. Each draft is committed as "Codex draft <id>" on the
lesson branch team/l-<id with / as ->; the Claude workflow then verifies, reviews and revises it.

Coordination with the Claude workflow:
  - A lesson is claimed with an atomic mkdir of .git/sea-drafting/<branch-suffix>. Claude
    agents check the same directory, so a lesson is never drafted twice.
  - Lessons already on master, or with an existing branch, are skipped.

Billing: runs the Codex CLI with its ChatGPT login only. Never sets or uses API keys.

Usage:  nohup python3 scripts/codex-drafter.py --workers 6 --queues 0,1,2,3,4 5,6,7,8,9 &
Stop:   touch .git/sea-drafter.stop   (running drafts finish, no new ones start)
Log:    .git/sea-drafter.log
"""
import argparse, json, os, re, shutil, subprocess, sys, threading, time

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GIT = os.path.join(REPO, '.git')
CLAIMS = os.path.join(GIT, 'sea-drafting')
STOP = os.path.join(GIT, 'sea-drafter.stop')
LOG = os.path.join(GIT, 'sea-drafter.log')
# Any hidden folder inside a lesson, virtualenvs, package installs and build output are scratch, never lesson content.
SCRATCH = re.compile(r'/(\.[^/]+|venv|env|__pycache__|node_modules|site-packages|dist-info|[^/]*\.dist-info|[^/]*\.egg-info)/|\.(so|pyc|dylib|whl)$')
lock = threading.Lock()
pause_until = [0.0]


def log(msg):
    line = f"{time.strftime('%Y-%m-%d %H:%M:%S')} {msg}"
    with lock:
        with open(LOG, 'a') as f:
            f.write(line + '\n')
    print(line, flush=True)


def git(*args, cwd=REPO, check=False, retries=5):
    for attempt in range(retries):
        r = subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True)
        if r.returncode == 0 or 'index.lock' not in r.stderr + r.stdout:
            break
        time.sleep(3 + attempt * 2)
    if check and r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)}: {r.stderr.strip()}")
    return r


def over_memory_budget(share):
    """True when Claude Code, Codex and this repo's processes together exceed `share` of physical RAM."""
    try:
        total = int(subprocess.run(['sysctl', '-n', 'hw.memsize'], capture_output=True, text=True).stdout)
        ps = subprocess.run(['ps', '-axo', 'rss=,command='], capture_output=True, text=True).stdout
        used = sum(int(line.split(None, 1)[0]) * 1024 for line in ps.splitlines()
                   if line.strip() and re.search(r'Software_Engineering|codex|claude', line))
        return used > share * total
    except Exception:
        return False


def branch_of(lesson_id):
    return 'team/l-' + lesson_id.replace('/', '-')


def queues(groups):
    subprocess.run(['npm', 'run', '-s', 'syllabus:quiet'], cwd=REPO, capture_output=True)
    plan = json.load(open(os.path.join(REPO, 'coverage/plan.json')))
    out = []
    for g in groups:
        stages = {int(s) for s in g.split(',')}
        out.append([l for l in plan['lessons'] if l['stage'] in stages])
    return out


def needs_draft(l):
    folder = f"content/stages/{l['stageDir']}/{l['module']}/{l['slug']}"
    if git('cat-file', '-e', f'master:{folder}/index.mdx').returncode == 0:
        return False
    br = branch_of(l['id'])
    if git('rev-parse', '--verify', '--quiet', f"refs/heads/{br}").returncode == 0:
        # Drafted, verified or in progress: leave it. Only a branch holding nothing but a paused,
        # half-written draft (WIP commits) is picked up, so Codex finishes it instead of Claude.
        subjects = git('log', '--format=%s', f'master..{br}').stdout.splitlines()
        if subjects and not all(s.startswith('WIP:') for s in subjects):
            return False
        if br in git('worktree', 'list', '--porcelain').stdout.replace('refs/heads/', ' ').split():
            return False  # checked out somewhere (an agent may be working on it)
        l['_wip'] = True  # paused half-draft, or an empty branch left by an aborted start: draft on it
    return True


def claim(l):
    os.makedirs(CLAIMS, exist_ok=True)
    try:
        os.mkdir(os.path.join(CLAIMS, branch_of(l['id'])[len('team/l-'):]))
        return True
    except FileExistsError:
        return False


def release(l):
    shutil.rmtree(os.path.join(CLAIMS, branch_of(l['id'])[len('team/l-'):]), ignore_errors=True)


def draft(l):
    lid, br = l['id'], branch_of(l['id'])
    folder = f"content/stages/{l['stageDir']}/{l['module']}/{l['slug']}"
    wt = os.path.join(os.path.dirname(REPO), '.sea-drafts', 'draft-' + br[len('team/l-'):])  # outside .claude/worktrees: Claude Code sweeps unchanged folders there
    wip = l.get('_wip')
    try:
        if os.path.exists(wt):
            git('worktree', 'remove', '--force', wt)
            shutil.rmtree(wt, ignore_errors=True)  # a stale folder that is no longer a registered worktree
        git('worktree', 'prune')
        if wip:
            git('worktree', 'add', '-q', wt, br, check=True)
        else:
            git('worktree', 'add', '-q', '-b', br, wt, 'master', check=True)
    except Exception as e:
        log(f'ERROR {lid}: could not create worktree: {e}')
        if not wip:
            git('branch', '-D', br)
        release(l)
        return
    try:
        os.symlink(os.path.join(REPO, 'node_modules'), os.path.join(wt, 'node_modules'))
        subprocess.run(['npm', 'run', '-s', 'syllabus:quiet'], cwd=wt, capture_output=True)
        env = {k: v for k, v in os.environ.items() if k not in ('OPENAI_API_KEY', 'ANTHROPIC_API_KEY')}
        prompt = f"LIMITS (RAM and disk are small): never build, preview or serve the site (no npm run build, astro build/dev/preview, browsers), never copy the repository or node_modules anywhere, and do scratch work only in one mktemp -d folder that you delete before finishing; the lesson folder holds only lesson files. Follow docs/codex-brief.md exactly. Your lesson is {lid}. Write only inside {folder}/."
        if wip:
            prompt += (f" A partial draft of this lesson already exists in {folder}/ (an earlier writer was interrupted). "
                       "Read it, keep what is correct and good, and complete the lesson to the full standard of the brief.")
        t0 = time.time()
        with open(os.path.join(wt, 'codex.log'), 'w') as out:
            try:
                rc = subprocess.run(
                    ['codex', 'exec', '-m', 'gpt-6-astra', '-c', 'model_reasoning_effort="xhigh"',
                     '-c', 'sandbox_workspace_write.network_access=true', '-s', 'workspace-write',
                     '-C', wt, '-o', os.path.join(wt, 'codex-last.txt'), prompt],
                    cwd=wt, stdout=out, stderr=subprocess.STDOUT, env=env, timeout=90 * 60).returncode
            except subprocess.TimeoutExpired:
                rc = 124
        tail = open(os.path.join(wt, 'codex.log'), errors='replace').read()[-3000:].lower()
        if rc != 0 or not os.path.exists(os.path.join(wt, folder, 'index.mdx')):
            if 'rate limit' in tail or 'usage limit' in tail or '429' in tail:
                pause_until[0] = time.time() + 20 * 60
                log(f'LIMIT {lid}: Codex usage limit, pausing new drafts for 20 min')
            else:
                log(f'FAIL {lid}: codex exit {rc}')
            raise RuntimeError('no draft')
        # Second Codex pass: verify and simplify, so the Claude step only has to check (saves Claude usage).
        verify = (f"LIMITS (RAM and disk are small): never build, preview or serve the site (no npm run build, astro build/dev/preview, browsers), never copy the repository or node_modules anywhere, and do scratch work only in one mktemp -d folder that you delete before finishing; the lesson folder holds only lesson files. Lesson {lid} in {folder}/ was just drafted per docs/codex-brief.md. Now VERIFY AND IMPROVE it, editing only that folder: "
                  "1) run every code block and command and replace each shown output with the real output (keep RUN-OUTSIDE markers only where the sandbox truly blocks the command); "
                  "2) run each exercise's tests against its solution (must pass) and its starter (must fail), and fix them; "
                  "3) check every technical claim and reference URL, fixing or marking verified: false; "
                  "4) beginner pass: rewrite abstract or qualifier-heavy paragraphs into short concrete sentences, example before the general idea, define each term at first use, keep prose near 70-110 words per planned minute, move caveats into a Deeper dive callout; "
                  "5) run node scripts/lint-content.mjs until it reports zero errors for this lesson. "
                  "At the end, print a short list of what you changed and anything you could not verify.")
        if os.path.exists(os.path.join(wt, folder, 'index.mdx')):
            with open(os.path.join(wt, 'codex-verify.log'), 'w') as out:
                try:
                    subprocess.run(
                        ['codex', 'exec', '-m', 'gpt-6-astra', '-c', 'model_reasoning_effort="xhigh"',
                         '-c', 'sandbox_workspace_write.network_access=true', '-s', 'workspace-write',
                         '-C', wt, '-o', os.path.join(wt, 'codex-verify-last.txt'), verify],
                        cwd=wt, stdout=out, stderr=subprocess.STDOUT, env=env, timeout=60 * 60)
                except subprocess.TimeoutExpired:
                    log(f'VERIFY TIMEOUT {lid}: keeping the first draft')
            # Third Codex pass: a strict review against the same rubric Opus uses, then fix everything found.
            # Raises first-pass quality, so fewer lessons need a Claude revision after the Opus review.
            review = (f"LIMITS (RAM and disk are small): never build, preview or serve the site (no npm run build, astro build/dev/preview, browsers), never copy the repository or node_modules anywhere, and do scratch work only in one mktemp -d folder that you delete before finishing; the lesson folder holds only lesson files. You are a strict senior reviewer. Read docs/review-rubric.md (the golden standard and checklist) and review the lesson in {folder}/ against EVERY item, "
                      "as if scoring it 0-10 on accuracy, depth, pedagogy (beginner clarity), exercises and quiz, diagrams and references. "
                      "Then FIX every problem you find, editing only that folder, until it would score at least 9 on each: wrong or imprecise facts, "
                      "outputs that do not match real runs (re-run the code), missing or shallow sections, unclear prose for a beginner, weak or unrealistic exercises, "
                      "quiz questions without a clear single answer or with weak explanations, diagrams that do not explain, unverified references. "
                      "Do not pad: keep prose near 70-110 words per planned minute. Run node scripts/lint-content.mjs until zero errors for this lesson. "
                      "At the end print a short list of what you fixed and anything you could not verify.")
            with open(os.path.join(wt, 'codex-review.log'), 'w') as out:
                try:
                    subprocess.run(
                        ['codex', 'exec', '-m', 'gpt-6-astra', '-c', 'model_reasoning_effort="xhigh"',
                         '-c', 'sandbox_workspace_write.network_access=true', '-s', 'workspace-write',
                         '-C', wt, '-o', os.path.join(wt, 'codex-review-last.txt'), review],
                        cwd=wt, stdout=out, stderr=subprocess.STDOUT, env=env, timeout=60 * 60)
                except subprocess.TimeoutExpired:
                    log(f'REVIEW TIMEOUT {lid}: keeping the verified draft')
            notes = ''
            try:
                notes = open(os.path.join(wt, 'codex-verify-last.txt'), errors='replace').read()[-1500:]
                if os.path.exists(os.path.join(wt, 'codex-review-last.txt')):
                    notes += '\n--- rubric self-review ---\n' + open(os.path.join(wt, 'codex-review-last.txt'), errors='replace').read()[-1500:]
            except OSError:
                pass
            if notes:
                notes_dir = os.path.join(GIT, 'sea-verify-notes')
                os.makedirs(notes_dir, exist_ok=True)
                with open(os.path.join(notes_dir, br[len('team/l-'):] + '.txt'), 'w') as f:
                    f.write(notes)
        files = git('ls-files', '--others', '--modified', '--exclude-standard', '--', folder, cwd=wt).stdout.split()
        keep = [f for f in files if not SCRATCH.search(f)]
        git('add', '--', *keep, cwd=wt, check=True)
        git('commit', '-q', '-m', f"Codex draft {lid}: {l['title']}\n\nDrafted by Codex gpt-6-astra (xhigh) per docs/codex-brief.md, then self-verified and simplified by a second Codex pass and strictly self-reviewed against docs/review-rubric.md by a third; awaiting Claude check and Opus review.", cwd=wt, check=True)
        log(f'DONE {lid} ({len(keep)} files, {round((time.time() - t0) / 60)} min)')
        ok = True
    except Exception as e:
        if str(e) != 'no draft':
            log(f'ERROR {lid}: {e}')
        ok = False
    git('worktree', 'remove', '--force', wt)
    if not ok:
        # Leave nothing behind, so the Claude workflow drafts this lesson itself.
        if not wip:
            git('branch', '-D', br)
        release(l)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--queues', nargs='+', default=['0,1,2,3,4', '5,6,7,8,9'])
    ap.add_argument('--max-mem', type=float, default=0.40,
                    help='do not start a new draft while project processes use more than this share of RAM')
    ap.add_argument('--min-disk-gb', type=float, default=9,
                    help='do not start a new draft while free disk space is below this (GB)')
    a = ap.parse_args()
    if os.path.exists(STOP):
        os.remove(STOP)
    qs = queues(a.queues)
    pos = [0] * len(qs)
    running = []
    turn = 0
    log(f'drafter started: {a.workers} workers, queues {a.queues}')
    while True:
        running = [t for t in running if t.is_alive()]
        if os.path.exists(STOP):
            if not running:
                log('drafter stopped')
                return
            time.sleep(10)
            continue
        if len(running) >= a.workers or time.time() < pause_until[0] or over_memory_budget(a.max_mem) \
                or shutil.disk_usage(REPO).free < a.min_disk_gb * 2**30:
            time.sleep(10)
            continue
        picked = None
        for _ in range(len(qs)):  # alternate between queues so both Claude runs stay fed
            q = turn % len(qs)
            turn += 1
            while pos[q] < len(qs[q]):
                l = qs[q][pos[q]]
                pos[q] += 1
                if needs_draft(l) and claim(l):
                    picked = l
                    break
            if picked:
                break
        if not picked:
            if not running:
                log('drafter finished: nothing left to draft')
                return
            time.sleep(30)
            continue
        t = threading.Thread(target=draft, args=(picked,), daemon=False)
        t.start()
        running.append(t)
        log(f"START {picked['id']}")
        time.sleep(5)


if __name__ == '__main__':
    main()
