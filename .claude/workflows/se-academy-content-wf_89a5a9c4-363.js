export const meta = {
  name: 'se-academy-content',
  description: 'Write remaining lessons for the given stages: Codex gpt-6-astra drafts, Sonnet verifies and rewrites for beginners, Opus reviews every lesson, Sonnet revises below the bar, then merge',
  phases: [
    { title: 'Select', detail: 'list unwritten lessons for the stages in args', model: 'sonnet' },
    { title: 'Draft+verify', detail: 'Codex astra draft, Sonnet verify/fix/beginner pass (worktree per lesson)', model: 'sonnet' },
    { title: 'Opus review', detail: 'Opus scores every lesson against the golden standard', model: 'opus' },
    { title: 'Revise', detail: 'Sonnet fixes lessons below the bar', model: 'sonnet' },
    { title: 'Merge', detail: 'merge lesson branches into master and run checks', model: 'sonnet' },
  ],
}
const REPO = '/Users/alireza/Coding/Software_Engineering'
const STAGES = (args && args.stages) || [0,1,2,3,4,5,6,7,8,9]
const MAX = (args && args.max) || 3        // lessons in flight at once (RAM: 16 GB machine)
const BATCH = (args && args.batch) || 12   // merge into master after every BATCH lessons
const RUN = (args && args.run) || 'x'
const SIGN = 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>'

const DRAFT_SCHEMA = { type: 'object', properties: {
  id: { type: 'string' }, branch: { type: 'string' }, worktree: { type: 'string' }, folder: { type: 'string' },
  lintPassed: { type: 'boolean' }, codexFinished: { type: 'boolean' }, codexFallback: { type: 'boolean' },
  draftProblemsFound: { type: 'array', items: { type: 'string' } }, fixesMade: { type: 'array', items: { type: 'string' } } },
  required: ['id', 'branch', 'worktree', 'folder', 'lintPassed', 'codexFinished', 'draftProblemsFound'] }
const REVIEW_SCHEMA = { type: 'object', properties: {
  overall: { type: 'number' }, accuracy: { type: 'number' }, depth: { type: 'number' }, pedagogy: { type: 'number' },
  exercisesAndQuiz: { type: 'number' }, diagrams: { type: 'number' }, references: { type: 'number' },
  errors: { type: 'array', items: { type: 'string' } }, requiredFixes: { type: 'array', items: { type: 'string' } } },
  required: ['overall', 'accuracy', 'pedagogy', 'errors', 'requiredFixes'] }

async function tryAgent(label, prompt, opts, n) {
  for (let a = 1; a <= (n || 4); a++) {
    const r = await agent(a === 1 ? prompt : prompt + '\nNOTE: a previous attempt died (API error/limit). Inspect the branch/worktree and continue from what exists.', { ...opts, label: a === 1 ? label : `${label} (retry ${a - 1})` })
    if (r) return r
  }
  return null
}

const WAIT = `python3 -c "import os,time; t=time.time()
while not os.path.exists('codex.done') and time.time()-t<570: time.sleep(10)
print('DONE' if os.path.exists('codex.done') else 'STILL RUNNING'); print(open('codex.log').read()[-500:])"`


// Concurrency limiter: at most MAX lessons in flight (each lesson runs Codex + Python checks).
let active = 0
const waiting = []
async function limit(fn) {
  while (active >= MAX) await new Promise((r) => waiting.push(r))
  active++
  try { return await fn() } finally { active--; const n = waiting.shift(); if (n) n() }
}
const STAGE_FNS = [
  // 1. Codex draft + Sonnet verify
  (L) => {
    const br = `team/l-${L.id.replace(/\//g, '-')}`
    const folder = `content/stages/${L.stageDir}/${L.module}/${L.slug}`
    return tryAgent(`draft:${L.id}`, `You are a Sonnet engineer on SE Academy (${REPO}). You are in an isolated git worktree (your cwd). Lesson: ${L.id} "${L.title}".
SETUP: \`ln -s ${REPO}/node_modules node_modules\`; \`npm run syllabus:quiet\` (plan.json is generated, never commit it); branch \`${br}\` (create; if it exists and is free check it out and continue; if checked out elsewhere, cd to that worktree path from \`git worktree list\` and continue there).
00. BACKGROUND DRAFTER (do this BEFORE the SETUP branch step): a separate Codex drafter (scripts/codex-drafter.py) drafts lessons ahead of you. Claim dir: ${REPO}/.git/sea-drafting/${L.id.replace(/\//g, '-')}.
   - If branch ${br} has a commit whose message starts with "Codex draft ${L.id}": Codex already wrote the draft. Check out the branch (wait until no other worktree has it checked out: poll \`git worktree list\` every 60s, up to 30 min), SKIP step 1, and do steps 2-5 on it (record codexFinished: true). If that commit message says "self-verified" (a second Codex pass already ran the code, fixed outputs and did the beginner pass; its notes may be in ${REPO}/.git/sea-verify-notes/${L.id.replace(/\//g, '-')}.txt), do a LIGHTER step 3: spot-check a few code blocks and the exercise tests, check every RUN-OUTSIDE marker and anything the notes say could not be verified, and fix only what is wrong; still do steps 2, 4 and 5. Save Claude usage: do not re-run what Codex already verified unless a spot-check fails.
   - Else if the claim dir exists: the drafter is writing it now. Wait: poll every 60s (python3 sleep loop, at most 9 minutes per call, repeat) for that commit to appear, up to 90 minutes. When it appears, continue as above. If the claim dir disappears without a commit, or 90 minutes pass, claim it yourself and do step 1.
   - Else claim it yourself first (\`mkdir -p ${REPO}/.git/sea-drafting && mkdir ${REPO}/.git/sea-drafting/${L.id.replace(/\//g, '-')}\`; if that mkdir fails, the drafter just claimed it: follow the previous bullet) and continue normally.
0. ALREADY DRAFTED? If the branch already has a commit whose message starts with "Lesson ${L.id}" (a finished, verified draft from an earlier session) and no later "WIP:" commit, do NOT redraft: if the tracked tree contains scratch folders (.verify, .checks, .preview, .venv, __pycache__) under ${folder}, remove them with \`git rm -r --cached\` and commit; run \`node scripts/lint-content.mjs\`, fix any errors for this lesson, then return (codexFinished: true, draftProblemsFound: []). If the last commit is "WIP: partial lesson draft (paused)", the draft was interrupted: keep what exists, remove any scratch folders from the index, and continue from step 1 only if the lesson is clearly incomplete (otherwise go to step 2).
RAM IS LIMITED: never start a dev server, astro build, preview, Playwright or browser; never leave background processes running (except the single Codex job you wait for). Use \`node scripts/lint-content.mjs\` and \`node scripts/verify-code.mjs\` with a filter for this lesson only.
NEVER commit scratch folders (.verify, .checks, .preview, .venv, __pycache__, node_modules) or codex.* files: always \`git add ${folder}\` after checking \`git status\` shows only lesson files.
1. DRAFT WITH CODEX (best model). Launch detached:
\`nohup sh -c 'codex exec -m gpt-6-astra -c model_reasoning_effort="\\"xhigh\\"" -c sandbox_workspace_write.network_access=true -s workspace-write -C "$PWD" -o codex-last.txt "Follow docs/codex-brief.md exactly. Your lesson is ${L.id}. Write only inside ${folder}/." > codex.log 2>&1; echo $? > codex.done' > /dev/null 2>&1 &\`
Then wait by repeating this call until it prints DONE (Codex takes 15-45 min; NEVER return while it runs):
\`${WAIT}\`
If codex.log shows a usage/rate limit: wait (repeat the wait call on a fresh launch after ~10 minutes, up to 90 minutes total). If Codex is still unusable after that, write the lesson yourself following docs/codex-brief.md (codexFallback: true).
2. LIST the problems in the raw draft (draftProblemsFound) before changing anything: wrong facts, fake/sandbox outputs, RUN-OUTSIDE markers, invented URLs, missing sections, shallow parts, files edited outside ${folder} (revert those with git checkout).
3. VERIFY AND FIX (do not rewrite from scratch): run every code block/command and paste real output (replace every RUN-OUTSIDE marker); run each exercise's tests on solution (pass) and starter (fail); verify every reference URL with web-fetch/WebSearch (load via ToolSearch) and fix metadata; check every technical claim.
4. BEGINNER PASS (required; the pilot found Codex prose too dense): rewrite paragraphs that are abstract or qualifier-heavy into short, concrete sentences; concrete example before the general idea; define each term at first use; prose sized to ~70-110 words per planned minute (cut padding, move caveats to a Deeper dive callout); keep estimatedMinutes = plan value unless clearly wrong.
5. \`node scripts/lint-content.mjs\` must show zero errors for this lesson. Commit ONLY ${folder} (git add that path) with message "Lesson ${L.id}: ${L.title.replace(/"/g, "'")}" ending with "${SIGN}". Remove codex.log/codex.done/codex-last.txt from the tree (never commit them).
Return the structured result; worktree = absolute path of the worktree holding the branch; folder = "${folder}".`, { phase: 'Draft+verify', model: 'sonnet', schema: DRAFT_SCHEMA, isolation: 'worktree' })
  },
  // 2. Opus review
  async (d, L) => {
    if (!d || !d.lintPassed) return { L, d, review: null, skipped: 'draft failed' }
    const review = await tryAgent(`review:${L.id}`, `You are the Opus consultant-reviewer for SE Academy. Read ${REPO}/docs/golden-lesson.md and the golden lesson ${REPO}/content/stages/1-python/basics/mutability-and-aliasing/ (10/10 reference). Review lesson ${L.id} at ${d.worktree}/${d.folder}/ (index.mdx and its yaml files; if that path is gone, use \`git -C ${REPO} show ${d.branch}:${d.folder}/index.mdx\` etc.). Do not edit anything.
Score 0-10: accuracy (verify claims; run a few code blocks/commands yourself), depth, pedagogy (beginner clarity: short concrete sentences, example before abstraction, terms defined, appropriate length for ${L.minutes || 'its'} minutes), exercisesAndQuiz, diagrams, references, overall. List every factual/technical error, and requiredFixes: concrete, actionable edits that would bring it to golden quality (empty if none needed). Be strict.`, { phase: 'Opus review', model: 'opus', schema: REVIEW_SCHEMA }, 3)
    return { L, d, review }
  },
  // 3. Revise if below bar
  async (r) => {
    const { L, d, review } = r
    if (!review) return r
    const needs = review.overall < 8 || review.pedagogy < 8 || review.accuracy < 8 || (review.errors || []).length > 0
    if (!needs) return { ...r, revised: false }
    const fix = await tryAgent(`revise:${L.id}`, `You are a Sonnet engineer. Lesson ${L.id} is in the git worktree ${d.worktree} on branch ${d.branch} (folder ${d.folder}). If that worktree no longer exists, run \`git -C ${REPO} worktree add ${REPO}/.claude/worktrees/rev-${L.slug}-${L.stage} ${d.branch}\`, symlink node_modules there, run \`npm run syllabus:quiet\`, and work there.
The Opus reviewer scored it overall ${review.overall}, accuracy ${review.accuracy}, pedagogy ${review.pedagogy}. Fix EVERY item below. USE CODEX FOR THE EDITS (saves Claude usage): write the errors and required fixes into fixes.md in the worktree, then run detached \`nohup sh -c 'codex exec -m gpt-6-astra -c model_reasoning_effort="\\"xhigh\\"" -c sandbox_workspace_write.network_access=true -s workspace-write -C "$PWD" -o codex-last.txt "Apply every fix listed in fixes.md to the lesson in ${d.folder}/ only. Verify each fix by running the code. Run node scripts/lint-content.mjs until zero errors for this lesson." > codex.log 2>&1; echo $? > codex.done' > /dev/null 2>&1 &\` and wait with \`${WAIT}\` (repeat until DONE). Then check each listed item yourself (read the changed parts, run any changed code) and fix whatever Codex missed. If Codex is unusable (usage limit), make the fixes yourself. Delete fixes.md and codex.* files; never commit them. Verify each fix by running code/commands; re-run lint-content (zero errors for this lesson); commit only the lesson folder (message "Revise ${L.id} after Opus review" ending with "${SIGN}").
ERRORS: ${JSON.stringify(review.errors)}
REQUIRED FIXES: ${JSON.stringify(review.requiredFixes)}
Return a short report of what you changed and anything you could not fix.`, { phase: 'Revise', model: 'sonnet' }, 3)
    return { ...r, revised: true, fix }
  },
]
async function processLesson(L) {
  let r = await STAGE_FNS[0](L)
  r = await STAGE_FNS[1](r, L)
  return STAGE_FNS[2](r, L)
}
async function mergeBranches(branches, tag) {
  if (!branches.length) return 'nothing to merge'
  return tryAgent(`merge:${tag}`, `You are a Sonnet integrator in ${REPO} (master). Merge these lesson branches into master with \`git merge --no-ff --no-edit\` (other runs may be merging at the same time). FIRST take the merge lock: run \`python3 -c "import os,time\nwhile True:\n  try: os.mkdir('${REPO}/.git/sea-merge-lock'); break\n  except FileExistsError: time.sleep(20)"\` (if the lock directory is older than 3 hours, a crashed run left it: remove it and retry). Hold it for the whole merge, checks and commit, and ALWAYS remove it at the end with \`rmdir ${REPO}/.git/sea-merge-lock\`, even on failure. If you still hit index.lock or a moving HEAD, wait a minute and retry; never force anything:
${branches.join('\n')}
Each branch should only add its lesson folder; if one touches other files, keep only its lesson folder. If a branch's history contains scratch folders (.verify, .checks, .preview, .venv, __pycache__) or binaries, do NOT merge it: instead copy only the lesson files with \`git checkout <branch> -- <lesson folder>\`, remove any scratch folders from the index, and commit that as "Lesson <id>" (so large junk never enters master history). Then run \`npm run syllabus:quiet\`, \`node scripts/lint-content.mjs\`, \`node scripts/check-coverage.mjs\`, and \`node scripts/verify-code.mjs\` for the merged lessons; fix lesson-level failures in the lessons (not by weakening checks). Run \`npm run build\` once; if it fails because of a merged lesson, fix it. Update PROGRESS.md (lessons now written per stage, next step). Commit (message ends with "${SIGN}"). Then remove the merged lessons' worktrees (\`git worktree remove\` on each worktree whose branch is merged and clean) and \`git worktree prune\`.
Return: merged count, failures, check results.`, { phase: 'Merge', model: 'sonnet' }, 3)
}

const all = []
const merges = []
for (const stage of STAGES) {
  phase('Select')
  const sel = await agent(`In ${REPO}: run \`npm run syllabus:quiet\` if coverage/plan.json is missing. Load coverage/plan.json. A lesson is WRITTEN only if content/stages/<stageDir>/<module>/<slug>/index.mdx exists on master (\`git ls-tree -r --name-only master content\`). Lessons that exist only on an unmerged team/l-* branch are NOT written: include them (they will be finished, reviewed and merged). Return, in plan order, every UNWRITTEN lesson whose stage is in [${stage}]: id (s<stage>/<module>/<slug>), stage, stageDir, module, slug, title, minutes. Order them so lessons whose branch team/l-<id with / replaced by -> already has a commit whose message starts with "Lesson " come FIRST (they only need review), then lessons whose branch has a "Codex draft" commit, then the rest in plan order. Do not modify anything.`, {
  phase: 'Select', model: 'sonnet', label: `select:s${stage}`,
  schema: { type: 'object', properties: { lessons: { type: 'array', items: { type: 'object', properties: {
    id: { type: 'string' }, stage: { type: 'number' }, stageDir: { type: 'string' }, module: { type: 'string' }, slug: { type: 'string' }, title: { type: 'string' }, minutes: { type: 'number' } },
    required: ['id', 'stageDir', 'module', 'slug', 'title'] } } }, required: ['lessons'] },
})
  const lessons = (sel && sel.lessons) || []
  log(`Run ${RUN}: stage ${stage}: ${lessons.length} lessons to finish`)
  for (let i = 0; i < lessons.length; i += BATCH) {
    const chunk = lessons.slice(i, i + BATCH)
    const res = await parallel(chunk.map((L) => () => limit(() => processLesson(L))))
    all.push(...res)
    const ok = res.filter((r) => r && r.d && r.d.lintPassed)
    merges.push(await mergeBranches(ok.map((r) => r.d.branch), `s${stage}-${i / BATCH + 1}`))
    log(`stage ${stage}: ${Math.min(i + BATCH, lessons.length)}/${lessons.length} processed, ${ok.length} merged in this batch`)
  }
}
const results = all
const merge = merges
const ok = all.filter((r) => r && r.d && r.d.lintPassed)

const scored = results.filter((r) => r && r.review)
const avg = (f) => scored.length ? Math.round((scored.reduce((s, r) => s + r.review[f], 0) / scored.length) * 10) / 10 : null
return {
  run: RUN, stages: STAGES, selected: all.length, drafted: ok.length,
  failed: results.filter((r) => !r || !r.d || !r.d.lintPassed).map((r, i) => (r && r.L ? r.L.id : `#${i}`)),
  revised: results.filter((r) => r && r.revised).length,
  firstPassAverages: { overall: avg('overall'), accuracy: avg('accuracy'), pedagogy: avg('pedagogy'), depth: avg('depth') },
  lowScores: scored.filter((r) => r.review.overall < 7).map((r) => ({ id: r.L.id, overall: r.review.overall, pedagogy: r.review.pedagogy })),
  codexFallbacks: results.filter((r) => r && r.d && r.d.codexFallback).map((r) => r.L.id),
  merge,
}
