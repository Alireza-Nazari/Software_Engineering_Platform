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
const BATCH = (args && args.batch) || 12
const NO_CODEX = !!(args && args.noCodex)  // Codex out of usage: Sonnet drafts and applies fixes itself
const NOCODEX_TEXT = 'CODEX IS UNAVAILABLE (usage limit): never launch or wait for Codex. Wherever these instructions say to draft or edit with Codex, do that work yourself, following docs/codex-brief.md exactly and to the same standard (set codexFallback: true when you write the draft). Do not wait for the background drafter or its claim directories.\n'
const NOCODEX_NOTE = NO_CODEX ? NOCODEX_TEXT : ''   // merge into master after every BATCH lessons
const RUN = (args && args.run) || 'x'
// codexOnly: the background Codex drafter (scripts/codex-drafter.py) writes every draft (draft, self-verify, rubric self-review).
// This workflow only picks up finished drafts: Claude never drafts and never sits polling a Codex job (saves Claude usage).
const CODEX_ONLY = !!(args && args.codexOnly) && !NO_CODEX
const CODEXONLY_NOTE = CODEX_ONLY ? 'DRAFTS COME FROM THE BACKGROUND CODEX DRAFTER: this lesson already has a finished draft on its branch (a "Codex draft", "Lesson" or "Revise" commit). Never launch a Codex draft yourself and never write the lesson from scratch; go straight to step 0/00 on the existing branch.\n' : ''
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
  (L, fallback) => {
    // fallback: Codex is at its usage limit, so a Claude agent drafts this lesson itself to the same standard.
    const noteNoCodex = (NO_CODEX || fallback) ? NOCODEX_TEXT : ''
    const noteCodexOnly = (CODEX_ONLY && !fallback) ? CODEXONLY_NOTE : ''
    const br = `team/l-${L.id.replace(/\//g, '-')}`
    const folder = `content/stages/${L.stageDir}/${L.module}/${L.slug}`
    return tryAgent(`draft:${L.id}`, `You are a Sonnet engineer on SE Academy (${REPO}). You are in an isolated git worktree (your cwd). Lesson: ${L.id} "${L.title}".
${noteNoCodex}${noteCodexOnly}SETUP: \`ln -s ${REPO}/node_modules node_modules\`; \`npm run syllabus:quiet\` (plan.json is generated, never commit it); branch \`${br}\` (create; if it exists and is free check it out and continue; if checked out elsewhere, cd to that worktree path from \`git worktree list\` and continue there).
00. BACKGROUND DRAFTER (do this BEFORE the SETUP branch step): a separate Codex drafter (scripts/codex-drafter.py) drafts lessons ahead of you. Claim dir: ${REPO}/.git/sea-drafting/${L.id.replace(/\//g, '-')}.
   - If branch ${br} has a commit whose message starts with "Codex draft ${L.id}": Codex already wrote the draft. Check out the branch (wait until no other worktree has it checked out: poll \`git worktree list\` every 60s, up to 30 min), SKIP step 1, and do steps 2-5 on it (record codexFinished: true). If that commit message says "self-verified" (a second Codex pass already ran the code, fixed outputs and did the beginner pass; its notes may be in ${REPO}/.git/sea-verify-notes/${L.id.replace(/\//g, '-')}.txt), do a LIGHTER step 3: spot-check a few code blocks and the exercise tests, check every RUN-OUTSIDE marker and anything the notes say could not be verified, and fix only what is wrong; still do steps 2, 4 and 5. Save Claude usage: do not re-run what Codex already verified unless a spot-check fails.
   - Else if the claim dir exists: the drafter is writing it now. Wait: poll every 60s (python3 sleep loop, at most 9 minutes per call, repeat) for that commit to appear, up to 90 minutes. When it appears, continue as above. If the claim dir disappears without a commit, or 90 minutes pass, claim it yourself and do step 1.
   - Else claim it yourself first (\`mkdir -p ${REPO}/.git/sea-drafting && mkdir ${REPO}/.git/sea-drafting/${L.id.replace(/\//g, '-')}\`; if that mkdir fails, the drafter just claimed it: follow the previous bullet) and continue normally.
0. ALREADY DRAFTED? If the branch already has a commit whose message starts with "Lesson ${L.id}" (a finished, verified draft from an earlier session) and no later "WIP:" commit, do NOT redraft: if the tracked tree contains scratch folders (.verify, .checks, .preview, .venv, __pycache__) under ${folder}, remove them with \`git rm -r --cached\` and commit; run \`node scripts/lint-content.mjs\`, fix any errors for this lesson, then return (codexFinished: true, draftProblemsFound: []). If the last commit is "WIP: partial lesson draft (paused)", the draft was interrupted: keep what exists, remove any scratch folders from the index, and continue from step 1 only if the lesson is clearly incomplete (otherwise go to step 2).
READ ONLY WHAT YOU NEED (saves tokens, same standard): docs/codex-brief.md and docs/review-rubric.md are your standard; do not read SPEC.md, docs/golden-lesson.md or the whole golden lesson unless a specific question needs one part of them. Run checks for this lesson only and keep output short: \`node scripts/lint-content.mjs ${folder.replace('content/stages/', '')}\` and \`node scripts/verify-code.mjs ${folder}\`, piping long output through \`tail -40\`.
DISK IS LIMITED: if you make a temp folder (mktemp -d), delete it before you return; never copy the site or node_modules into it. RAM IS LIMITED: never start a dev server, astro build, preview, Playwright or browser; never leave background processes running (except the single Codex job you wait for). Use \`node scripts/lint-content.mjs\` and \`node scripts/verify-code.mjs\` with a filter for this lesson only.
NEVER commit scratch folders (.verify, .checks, .preview, .venv, __pycache__, node_modules) or codex.* files: always \`git add ${folder}\` after checking \`git status\` shows only lesson files.
1. DRAFT WITH CODEX (best model). Launch detached:
\`nohup sh -c 'codex exec -m gpt-6-astra -c model_reasoning_effort="\\"xhigh\\"" -c sandbox_workspace_write.network_access=true -s workspace-write -C "$PWD" -o codex-last.txt "Never build, preview or serve the site and never copy the repo or node_modules; scratch work only in one mktemp -d folder that you delete. Follow docs/codex-brief.md exactly. Your lesson is ${L.id}. Write only inside ${folder}/." > codex.log 2>&1; echo $? > codex.done' > /dev/null 2>&1 &\`
Then wait by repeating this call until it prints DONE (Codex takes 15-45 min; NEVER return while it runs):
\`${WAIT}\`
If codex.log shows a usage/rate limit: wait (repeat the wait call on a fresh launch after ~10 minutes, up to 90 minutes total). If Codex is still unusable after that, write the lesson yourself following docs/codex-brief.md (codexFallback: true).
2. LIST the problems in the raw draft (draftProblemsFound) before changing anything: wrong facts, fake/sandbox outputs, RUN-OUTSIDE markers, invented URLs, missing sections, shallow parts, files edited outside ${folder} (revert those with git checkout).
3. VERIFY AND FIX (do not rewrite from scratch): run every code block/command and paste real output (replace every RUN-OUTSIDE marker); run each exercise's tests on solution (pass) and starter (fail); verify every reference URL with web-fetch/WebSearch (load via ToolSearch) and fix metadata; check every technical claim.
4. BEGINNER PASS (required; the pilot found Codex prose too dense): rewrite paragraphs that are abstract or qualifier-heavy into short, concrete sentences; concrete example before the general idea; define each term at first use; prose sized to ~70-110 words per planned minute (cut padding, move caveats to a Deeper dive callout); keep estimatedMinutes = plan value unless clearly wrong.
5. \`node scripts/lint-content.mjs\` must show zero errors for this lesson. Commit ONLY ${folder} (git add that path) with message "Lesson ${L.id}: ${L.title.replace(/"/g, "'")}" ending with "${SIGN}". Remove codex.log/codex.done/codex-last.txt from the tree (never commit them).
Return the structured result; worktree = absolute path of the worktree holding the branch; folder = "${folder}".`, { phase: 'Draft+verify', model: 'sonnet', schema: DRAFT_SCHEMA, isolation: 'worktree' })
  },
]
const REVIEW_ONE = `Score 0-10: accuracy (verify claims; run a few code blocks/commands yourself), depth, pedagogy (beginner clarity: short concrete sentences, example before abstraction, terms defined, appropriate length for the planned minutes), exercisesAndQuiz, diagrams, references, overall. List every factual/technical error, and requiredFixes: concrete, actionable edits that would bring it to golden quality (empty if none needed). Be strict.`
const REVIEW_INTRO = `You are the Opus consultant-reviewer for SE Academy. Read ${REPO}/docs/review-rubric.md: it is the full golden standard and checklist (sections copied from docs/golden-lesson.md). The golden lesson ${REPO}/content/stages/1-python/basics/mutability-and-aliasing/index.mdx is the 10/10 reference: open the matching part only when you need to compare a specific section. Do not edit anything. Read files and run single code snippets only: never start a dev server, astro build or preview, never copy the site to a temp folder, never leave a process running. If you need a temp folder, make it with mktemp -d, never install node_modules or a site copy there, and delete it before you return.`
const where = (d) => `${d.worktree}/${d.folder}/ (index.mdx and its yaml files; if that path is gone, use \`git -C ${REPO} show ${d.branch}:${d.folder}/index.mdx\` etc.)`
const MULTI_SCHEMA = { type: 'object', properties: { reviews: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, ...REVIEW_SCHEMA.properties }, required: ['id', ...REVIEW_SCHEMA.required] } } }, required: ['reviews'] }

async function reviewGroup(group) {
  if (group.length === 1) {
    const { L, d } = group[0]
    const review = await tryAgent(`review:${L.id}`, `${REVIEW_INTRO}\nReview lesson ${L.id} (${L.minutes || 'its'} planned minutes) at ${where(d)}.\n${REVIEW_ONE}`, { phase: 'Opus review', model: 'opus', schema: REVIEW_SCHEMA }, 3)
    return [{ ...group[0], review }]
  }
  // Several short lessons share one reviewer (the rubric is read once); each still gets its own full, independent review.
  const list = group.map(({ L, d }) => `- ${L.id} (${L.minutes || '?'} planned minutes) at ${where(d)}`).join('\n')
  const out = await tryAgent(`review:${group.map((g) => g.L.slug).join('+')}`, `${REVIEW_INTRO}\nReview EACH of these ${group.length} lessons separately and independently, with the same depth and strictness you would give a single lesson; do not let one lesson's quality influence another's scores:\n${list}\nFor each lesson: ${REVIEW_ONE}\nReturn one entry per lesson in reviews[], with id exactly as listed.`, { phase: 'Opus review', model: 'opus', schema: MULTI_SCHEMA }, 3)
  const byId = new Map(((out && out.reviews) || []).map((r) => [r.id, r]))
  const res = []
  for (const g of group) {
    let review = byId.get(g.L.id) || null
    if (!review) review = (await reviewGroup([g]))[0].review // missing entry: review it alone
    res.push({ ...g, review })
  }
  return res
}

const reviseFn = (
  async (r) => {
    const { L, d, review } = r
    if (!review) return r
    const needs = review.overall < 8 || review.pedagogy < 8 || review.accuracy < 8 || (review.errors || []).length > 0
    if (!needs) return { ...r, revised: false }
    const fix = await tryAgent(`revise:${L.id}`, `You are a Sonnet engineer. ${NOCODEX_NOTE}Lesson ${L.id} is in the git worktree ${d.worktree} on branch ${d.branch} (folder ${d.folder}). If that worktree no longer exists, run \`git -C ${REPO} worktree add ${REPO}/.claude/worktrees/rev-${L.slug}-${L.stage} ${d.branch}\`, symlink node_modules there, run \`npm run syllabus:quiet\`, and work there.
The Opus reviewer scored it overall ${review.overall}, accuracy ${review.accuracy}, pedagogy ${review.pedagogy}. Fix EVERY item below. USE CODEX FOR THE EDITS (saves Claude usage): write the errors and required fixes into fixes.md in the worktree, then run detached \`nohup sh -c 'codex exec -m gpt-6-astra -c model_reasoning_effort="\\"xhigh\\"" -c sandbox_workspace_write.network_access=true -s workspace-write -C "$PWD" -o codex-last.txt "Never build, preview or serve the site and never copy the repo or node_modules; scratch work only in one mktemp -d folder that you delete. Apply every fix listed in fixes.md to the lesson in ${d.folder}/ only. Verify each fix by running the code. Run node scripts/lint-content.mjs until zero errors for this lesson." > codex.log 2>&1; echo $? > codex.done' > /dev/null 2>&1 &\` and wait with \`${WAIT}\` (repeat until DONE). Then check each listed item yourself (read the changed parts, run any changed code) and fix whatever Codex missed. If Codex is unusable (usage limit), make the fixes yourself. Delete fixes.md and codex.* files; never commit them. Verify each fix by running code/commands; re-run lint-content (zero errors for this lesson); commit only the lesson folder (message "Revise ${L.id} after Opus review" ending with "${SIGN}").
ERRORS: ${JSON.stringify(review.errors)}
REQUIRED FIXES: ${JSON.stringify(review.requiredFixes)}
Delete any temp folder you created and never start a dev server or build. Return a short report of what you changed and anything you could not fix.`, { phase: 'Revise', model: 'sonnet' }, 3)
    return { ...r, revised: true, fix }
  }
)

let batchNo = 0
async function mergeBranches(branches, tag) {
  if (!branches.length) return 'nothing to merge'
  batchNo++
  const buildFlag = batchNo % 3 === 0 ? '--build ' : ''
  const run = (list, label) => tryAgent(label, `In ${REPO}, run this merge script and report its JSON result. It takes the merge lock itself, merges each branch only if its lesson passes lint and code verification, and can take 10-40 minutes. Run it detached and poll:
\`cd ${REPO} && rm -f .git/merge-${tag}.json && nohup node scripts/merge-lessons.mjs ${buildFlag}--out=.git/merge-${tag}.json ${list.join(' ')} > /dev/null 2>&1 &\`
then repeat \`python3 -c "import os,time; t=time.time()\nwhile not os.path.exists('${REPO}/.git/merge-${tag}.json') and time.time()-t<570: time.sleep(10)\nprint(open('${REPO}/.git/merge-${tag}.json').read() if os.path.exists('${REPO}/.git/merge-${tag}.json') else 'STILL RUNNING')"\` until it prints JSON. Return that JSON object exactly (merged, failed, duplicates, build, coverage, error).`, { phase: 'Merge', model: 'haiku', effort: 'low', schema: { type: 'object', properties: { merged: { type: 'array' }, failed: { type: 'array', items: { type: 'object', properties: { branch: { type: 'string' }, reason: { type: 'string' }, output: { type: 'string' } } } }, duplicates: { type: 'array' }, build: {}, coverage: {}, error: {} }, required: ['merged', 'failed'] } }, 3)
  const first = await run(branches, `merge:${tag}`)
  const failed = ((first && first.failed) || []).filter((f) => f.branch && f.reason !== 'branch not found')
  let second = null
  if (failed.length) {
    // Only failures cost a Sonnet agent: fix the lesson on its branch, then retry the merge once.
    await parallel(failed.map((f) => () => limit(() => tryAgent(`fixmerge:${f.branch}`, `You are a Sonnet engineer on SE Academy (${REPO}). Branch ${f.branch} failed its merge checks: ${f.reason}.\nOutput:\n${(f.output || '').slice(-1500)}\nFind its worktree with \`git -C ${REPO} worktree list\` (or create one under ${REPO}/.claude/worktrees/ and symlink node_modules; run \`npm run syllabus:quiet\`). Fix the lesson (for a merge conflict: rebase or merge master into the branch and resolve keeping the lesson's best content). Check with \`node scripts/lint-content.mjs <stageDir/module/slug>\` and \`node scripts/verify-code.mjs <lesson folder>\` (tail the output). Commit only the lesson folder (message ends with "${SIGN}"). Report what you fixed.`, { phase: 'Merge', model: 'sonnet' }, 2))))
    second = await run(failed.map((f) => f.branch), `merge:${tag}-retry`)
  }
  return { first, second }
}

async function processChunk(chunk, fallback) {
  // 1. Draft + Sonnet check, up to MAX at once.
  const drafted = await parallel(chunk.map((L) => () => limit(() => STAGE_FNS[0](L, fallback).then((d) => ({ L, d })))))
  const good = drafted.filter((x) => x && x.d && x.d.lintPassed)
  // 2. Opus review: lessons of 35 minutes or less are reviewed in groups of up to 3; longer ones alone.
  const groups = []
  let cur = []
  for (const x of good) {
    if ((x.L.minutes || 40) > 35) { groups.push([x]); continue }
    cur.push(x)
    if (cur.length === 3) { groups.push(cur); cur = [] }
  }
  if (cur.length) groups.push(cur)
  const reviewed = (await parallel(groups.map((g) => () => limit(() => reviewGroup(g))))).filter(Boolean).flat()
  // 3. Revise below the bar.
  const revised = await parallel(reviewed.map((r) => () => limit(() => reviseFn(r))))
  const failedDrafts = drafted.map((x, i) => (x && x.d && x.d.lintPassed ? null : { L: chunk[i], d: x && x.d })).filter(Boolean)
  return [...revised.filter(Boolean), ...failedDrafts]
}

const all = []
const merges = []
const SEL_SCHEMA = { type: 'object', properties: { remaining: { type: 'number' }, codexLimited: { type: 'boolean' }, lessons: { type: 'array', items: { type: 'object', properties: {
  id: { type: 'string' }, stage: { type: 'number' }, stageDir: { type: 'string' }, module: { type: 'string' }, slug: { type: 'string' }, title: { type: 'string' }, minutes: { type: 'number' } },
  required: ['id', 'stageDir', 'module', 'slug', 'title'] } } }, required: ['lessons'] }
const select = (stage, n, flag) => agent(`Run \`cd ${REPO} && node scripts/select-lessons.mjs ${flag || ''} ${stage}\` and return its JSON output exactly (remaining, codexLimited, and the lessons array unchanged and in the same order).`, {
  phase: 'Select', model: 'haiku', effort: 'low', label: `select:s${stage}${n ? '#' + n : ''}${flag === '--undrafted' ? ':fallback' : ''}`, schema: SEL_SCHEMA })
// mode 'drafted': only lessons with a finished draft. mode 'fallback': Codex is limited, so draft up to one batch of undrafted lessons with Claude.
async function runStage(stage, pass, mode) {
  phase('Select')
  const fallback = mode === 'fallback'
  const sel = await select(stage, pass, fallback ? '--undrafted' : (CODEX_ONLY ? '--drafted' : ''))
  let lessons = (sel && sel.lessons) || []
  if (fallback) lessons = lessons.slice(0, BATCH)
  log(`Run ${RUN}: stage ${stage}: ${lessons.length} lessons ${fallback ? 'for Claude to draft (Codex at its limit)' : 'ready'}${CODEX_ONLY ? ` (of ${sel && sel.remaining} remaining)` : ''}`)
  for (let i = 0; i < lessons.length; i += BATCH) {
    const chunk = lessons.slice(i, i + BATCH)
    const res = await processChunk(chunk, fallback)
    all.push(...res)
    const ok = res.filter((r) => r && r.d && r.d.lintPassed)
    merges.push(await mergeBranches(ok.map((r) => r.d.branch), `s${stage}-${pass || 0}${fallback ? 'f' : ''}-${i / BATCH + 1}`))
    log(`stage ${stage}: ${Math.min(i + BATCH, lessons.length)}/${lessons.length} processed`)
  }
  return { ready: lessons.length, remaining: sel ? (sel.remaining ?? lessons.length) : 0, codexLimited: !!(sel && sel.codexLimited) }
}
if (!CODEX_ONLY) {
  for (const stage of STAGES) await runStage(stage, 0)
} else {
  // Keep cycling over the stages, picking up drafts as Codex finishes them. When nothing is ready:
  // if Codex is at its usage limit, Claude drafts a batch per stage itself (same standard); otherwise wait cheaply.
  let pass = 0, idle = 0
  const MAX_IDLE = (args && args.maxIdle) || 18   // ~3 hours of nothing ready while Codex is not limited ends the run
  for (;;) {
    pass++
    let ready = 0, remaining = 0, limited = false
    for (const stage of STAGES) { const r = await runStage(stage, pass, 'drafted'); ready += r.ready; remaining += r.remaining; limited = limited || r.codexLimited }
    if (remaining === 0) { log(`Run ${RUN}: all lessons of stages ${STAGES.join(',')} are done`); break }
    if (ready > 0) { idle = 0; continue }
    if (limited && args.fallbackDraft !== false) {
      let drafted = 0
      for (const stage of STAGES) { const r = await runStage(stage, pass, 'fallback'); drafted += r.ready; if (drafted) break }
      if (drafted) { idle = 0; continue }
    }
    if (++idle > MAX_IDLE) { log(`Run ${RUN}: no drafts became ready for ~${MAX_IDLE * 10} min; stopping (${remaining} lessons still remaining)`); break }
    await agent('Run exactly this one command with a 600000 ms timeout, then reply "ok": python3 -c "import time; time.sleep(540)"', { phase: 'Select', model: 'haiku', effort: 'low', label: `wait-for-codex#${pass}` })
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
