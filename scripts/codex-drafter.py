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
SCRATCH = re.compile(r'/(\.verify|\.checks|\.preview|\.venv|venv|__pycache__|node_modules)/|\.(so|pyc|dylib)$')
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
    if git('rev-parse', '--verify', '--quiet', f"refs/heads/{branch_of(l['id'])}").returncode == 0:
        return False  # already in progress (drafted, WIP, or being worked on by a Claude agent)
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
    wt = os.path.join(REPO, '.claude', 'worktrees', 'draft-' + br[len('team/l-'):])
    if os.path.exists(wt):
        git('worktree', 'remove', '--force', wt)
    git('worktree', 'add', '-q', '-b', br, wt, 'master', check=True)
    try:
        os.symlink(os.path.join(REPO, 'node_modules'), os.path.join(wt, 'node_modules'))
        subprocess.run(['npm', 'run', '-s', 'syllabus:quiet'], cwd=wt, capture_output=True)
        env = {k: v for k, v in os.environ.items() if k not in ('OPENAI_API_KEY', 'ANTHROPIC_API_KEY')}
        prompt = f"Follow docs/codex-brief.md exactly. Your lesson is {lid}. Write only inside {folder}/."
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
        verify = (f"Lesson {lid} in {folder}/ was just drafted per docs/codex-brief.md. Now VERIFY AND IMPROVE it, editing only that folder: "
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
            notes = ''
            try:
                notes = open(os.path.join(wt, 'codex-verify-last.txt'), errors='replace').read()[-1500:]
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
        git('commit', '-q', '-m', f"Codex draft {lid}: {l['title']}\n\nDrafted by Codex gpt-6-astra (xhigh) per docs/codex-brief.md, then self-verified and simplified by a second Codex pass; awaiting Claude check and Opus review.", cwd=wt, check=True)
        log(f'DONE {lid} ({len(keep)} files, {round((time.time() - t0) / 60)} min)')
        ok = True
    except Exception as e:
        if str(e) != 'no draft':
            log(f'ERROR {lid}: {e}')
        ok = False
    git('worktree', 'remove', '--force', wt)
    if not ok:
        # Leave nothing behind, so the Claude workflow drafts this lesson itself.
        git('branch', '-D', br)
        release(l)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--queues', nargs='+', default=['0,1,2,3,4', '5,6,7,8,9'])
    ap.add_argument('--max-mem', type=float, default=0.40,
                    help='do not start a new draft while project processes use more than this share of RAM')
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
        if len(running) >= a.workers or time.time() < pause_until[0] or over_memory_budget(a.max_mem):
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
