export const meta = {
  name: 'se-academy-pilot-astra',
  description: 'Pilot 5 lessons drafted by Codex gpt-6-astra (xhigh) + Sonnet verification, then blind Opus comparison against Opus lessons',
  phases: [
    { title: 'Astra drafts', detail: 'Codex gpt-6-astra drafts, Sonnet verifies', model: 'sonnet' },
    { title: 'Blind review', detail: 'Opus scores anonymized lessons', model: 'opus' },
  ],
}
const REPO = '/Users/alireza/Coding/Software_Engineering'
const SCRATCH = '/private/tmp/claude-501/-Users-alireza-Coding-Software-Engineering/1f54039a-cef6-4c85-9884-0a3b70e5c23f/scratchpad'
const SIGN = 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>'
const PILOT = [
  { slug: 'processes-and-jobs', mod: 'shell' },
  { slug: 'network-and-archive-tools', mod: 'shell' },
  { slug: 'package-managers', mod: 'shell' },
  { slug: 'virtual-environments', mod: 'python-environments' },
  { slug: 'pip-and-pinning', mod: 'python-environments' },
]
const PILOT_SCHEMA = { type: 'object', properties: {
  slug: { type: 'string' }, branch: { type: 'string' }, path: { type: 'string' }, lintPassed: { type: 'boolean' },
  codexFinished: { type: 'boolean' }, codexTokens: { type: 'string' }, codexMinutes: { type: 'number' },
  draftProblemsFound: { type: 'array', items: { type: 'string' } }, fixesMade: { type: 'array', items: { type: 'string' } } },
  required: ['slug', 'branch', 'path', 'lintPassed', 'codexFinished', 'draftProblemsFound', 'fixesMade'] }

async function retry(label, prompt, opts) {
  for (let a = 1; a <= 4; a++) {
    const r = await agent(a === 1 ? prompt : prompt + '\nNOTE: previous attempt died; continue from the branch and any codex output already in the worktree.', { ...opts, label: a === 1 ? label : `${label} (retry ${a - 1})` })
    if (r && (r.codexFinished || r.lintPassed)) return r
    if (r) return r
  }
  return null
}

phase('Astra drafts')
const pilots = await parallel(PILOT.map((p) => () => retry(`astra:${p.slug}`, `You are a Sonnet engineer on SE Academy (${REPO}; spec SPEC.md; standard docs/golden-lesson.md; golden lesson content/stages/1-python/basics/mutability-and-aliasing/). You are in an isolated git worktree (your cwd).
Setup: \`ln -s ${REPO}/node_modules node_modules\`; \`git checkout -b team/pilot2-${p.slug}\` (if it exists, check it out and continue).
GOAL: lesson s0/${p.mod}/${p.slug} (title, syllabus items, minutes, prerequisites in coverage/plan.json) at golden-lesson quality. Drafting is done by the Codex CLI with its best model.
1. Write codex-brief.md (not committed): lesson id, title, the syllabus item texts from coverage/syllabus.json, the full 17-section template and front matter from SPEC Part 4 and docs/CONTRACTS.md, the golden-lesson checklist, the folder layout (index.mdx, quiz.yaml, flashcards.yaml, exercises.yaml), component contracts, rules (run every command/code and paste real output; macOS zsh here, mark Linux-only; no invented flags/URLs; original prose; American English; active voice).
2. Launch Codex DETACHED so it survives and you can wait for it:
   \`nohup sh -c 'codex exec -m gpt-6-astra -c model_reasoning_effort="\\"xhigh\\"" -s workspace-write -C "$PWD" -o codex-last.txt "Read codex-brief.md, the golden lesson in content/stages/1-python/basics/mutability-and-aliasing/ and docs/golden-lesson.md, then write the lesson exactly as the brief says. Run node scripts/lint-content.mjs and fix until it passes." > codex.log 2>&1; echo $? > codex.done' > /dev/null 2>&1 &\`
   (Check codex.log after a few seconds to confirm it started with model gpt-6-astra; if the quoting of the reasoning flag fails, drop that -c flag rather than the model.)
3. WAIT until codex.done exists. Codex may take 10-40 minutes. Wait with repeated calls of exactly this (each call waits up to ~9.5 minutes):
   \`python3 -c "import os,time; t=time.time()
while not os.path.exists('codex.done') and time.time()-t<570: time.sleep(10)
print('DONE' if os.path.exists('codex.done') else 'STILL RUNNING'); print(open('codex.log').read()[-600:])"\`
   Repeat until it prints DONE. NEVER return your result while Codex is still running. If it has not finished after 60 minutes total, or codex.log shows an auth/limit error, record that and write the lesson yourself.
4. Before changing anything, list the problems you find in Codex's draft (draftProblemsFound): wrong facts, outputs that do not match running the code, broken/invented URLs, missing sections, shallow parts. Then fix them (do not rewrite from scratch): run every command/code block, verify every URL with web-fetch/WebSearch (load via ToolSearch), check accuracy line by line, add missing depth per the golden checklist. lint-content and \`npx astro build\` must pass.
5. Commit only the lesson folder (message ends with "${SIGN}").
Return the structured result; path = the lesson folder path relative to the repo (content/stages/...).`, { phase: 'Astra drafts', schema: PILOT_SCHEMA, model: 'sonnet', isolation: 'worktree' })))

phase('Blind review')
const opusSet = [
  { branch: 'team/s0-shell', path: 'content/stages/0-environment/shell/redirection' },
  { branch: 'team/s0-shell', path: 'content/stages/0-environment/shell/searching' },
  { branch: 'team/s0-shell-2', path: 'content/stages/0-environment/shell/environment-and-config' },
  { branch: 'team/s0-shell-2', path: 'content/stages/0-environment/shell/shell-scripting' },
  { branch: 'team/s0-tools-2', path: 'content/stages/0-environment/python-environments/python-versions' },
]
const pilotSet = pilots.filter((p) => p && p.lintPassed).map((p) => ({ branch: p.branch, path: p.path }))
const all = [...opusSet.map((x) => ({ ...x, origin: 'opus' })), ...pilotSet.map((x) => ({ ...x, origin: 'astra+sonnet' }))]
const ORDER = [6, 2, 8, 0, 4, 9, 1, 7, 3, 5]
const labelled = ORDER.filter((i) => i < all.length).map((i, k) => ({ ...all[i], label: 'X' + String(k + 1).padStart(2, '0') }))
await agent(`Remove ${SCRATCH}/blind2 if it exists. Then for each line below run: mkdir -p ${SCRATCH}/blind2/<label> && git -C ${REPO} archive <branch> <path> | tar -x -C ${SCRATCH}/blind2/<label> --strip-components=4 ; verify each folder has index.mdx. Do nothing else. Return "ok" plus failures.
${labelled.map((l) => `${l.label} ${l.branch} ${l.path}`).join('\n')}`, { phase: 'Blind review', model: 'sonnet', label: 'anonymize' })

const REVIEW_SCHEMA = { type: 'object', properties: {
  lessons: { type: 'array', items: { type: 'object', properties: {
    label: { type: 'string' }, accuracy: { type: 'number' }, depth: { type: 'number' }, pedagogy: { type: 'number' },
    exercisesAndQuiz: { type: 'number' }, diagrams: { type: 'number' }, references: { type: 'number' }, overall: { type: 'number' },
    errors: { type: 'array', items: { type: 'string' } }, weaknesses: { type: 'array', items: { type: 'string' } } },
    required: ['label', 'accuracy', 'depth', 'pedagogy', 'exercisesAndQuiz', 'diagrams', 'references', 'overall', 'errors', 'weaknesses'] } },
  generalObservations: { type: 'string' } }, required: ['lessons', 'generalObservations'] }
const review = await agent(`You are the senior Opus reviewer for SE Academy. Read ${REPO}/docs/golden-lesson.md and the golden lesson ${REPO}/content/stages/1-python/basics/mutability-and-aliasing/ (the 10/10 reference). Review EVERY lesson folder in ${SCRATCH}/blind2/ (index.mdx plus its yaml files). Do not try to determine who wrote them and do not look at git history; judge only the content.
Score each 0-10 against the golden standard: accuracy (verify claims; run several commands/code blocks yourself), depth, pedagogy, exercisesAndQuiz, diagrams, references (real, specific, metadata; spot-check URLs), overall. List concrete factual/technical errors and weaknesses. Be strict and consistent across lessons.`, { phase: 'Blind review', model: 'opus', schema: REVIEW_SCHEMA, label: 'opus-blind-review' })

const byOrigin = {}
if (review && review.lessons) for (const l of review.lessons) {
  const o = (labelled.find((x) => x.label === l.label) || {}).origin || 'unknown'
  byOrigin[o] = byOrigin[o] || { n: 0, overall: 0, accuracy: 0, depth: 0, pedagogy: 0, errors: 0 }
  const b = byOrigin[o]; b.n++; b.overall += l.overall; b.accuracy += l.accuracy; b.depth += l.depth; b.pedagogy += l.pedagogy; b.errors += l.errors.length
}
for (const k of Object.keys(byOrigin)) { const b = byOrigin[k]; for (const f of ['overall', 'accuracy', 'depth', 'pedagogy']) b[f] = Math.round((b[f] / b.n) * 10) / 10 }
return { averages: byOrigin, mapping: labelled.map((l) => ({ label: l.label, origin: l.origin, path: l.path })), pilots, review }
