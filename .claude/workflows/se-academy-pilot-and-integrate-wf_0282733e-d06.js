export const meta = {
  name: 'se-academy-pilot-and-integrate',
  description: 'Pilot Codex+Sonnet lessons with a blind Opus quality comparison, while Sonnet integrates all branches with Opus checking',
  phases: [
    { title: 'Pilot drafts', detail: 'Codex drafts, Sonnet verifies and fixes (5 lessons)' },
    { title: 'Integrate', detail: 'Sonnet merges every team branch, gets checks green', model: 'sonnet' },
    { title: 'Blind review', detail: 'Opus scores 10 anonymized lessons against the golden standard', model: 'opus' },
    { title: 'Integration check', detail: 'Opus verifies the integrated platform', model: 'opus' },
    { title: 'Fix', detail: 'Sonnet fixes what Opus found', model: 'sonnet' },
  ],
}
const REPO = '/Users/alireza/Coding/Software_Engineering'
const SCRATCH = '/private/tmp/claude-501/-Users-alireza-Coding-Software-Engineering/1f54039a-cef6-4c85-9884-0a3b70e5c23f/scratchpad'
const SIGN = 'Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>'

async function retry(label, prompt, opts) {
  for (let a = 1; a <= 5; a++) {
    const r = await agent(a === 1 ? prompt : prompt + '\nNOTE: a previous attempt died (API error/limit). Inspect git state and continue from committed work.', { ...opts, label: a === 1 ? label : `${label} (retry ${a - 1})` })
    if (r) return r
    log(`${label} died, retrying`)
  }
  return null
}

const PILOT = [
  { slug: 'processes-and-jobs', mod: 'shell' },
  { slug: 'network-and-archive-tools', mod: 'shell' },
  { slug: 'package-managers', mod: 'shell' },
  { slug: 'virtual-environments', mod: 'python-environments' },
  { slug: 'pip-and-pinning', mod: 'python-environments' },
]
const PILOT_SCHEMA = { type: 'object', properties: {
  slug: { type: 'string' }, branch: { type: 'string' }, path: { type: 'string' }, lintPassed: { type: 'boolean' },
  codexUsed: { type: 'boolean' }, codexTokens: { type: 'string' },
  fixesMade: { type: 'array', items: { type: 'string' } } }, required: ['slug', 'branch', 'path', 'lintPassed', 'codexUsed', 'fixesMade'] }

const pilotThunks = PILOT.map((p) => () => retry(`pilot:${p.slug}`, `You are a Sonnet engineer on SE Academy (${REPO}; spec SPEC.md; standard docs/golden-lesson.md and the golden lesson content/stages/1-python/basics/mutability-and-aliasing/index.mdx). You are in an isolated git worktree (your cwd).
Setup: \`ln -s ${REPO}/node_modules node_modules\`; \`git checkout -b team/pilot-${p.slug}\` (if it exists, continue on it). Then \`git merge --no-edit team/s0-shell team/s0-tools\` is NOT needed; work from master.
GOAL: produce lesson s0/${p.mod}/${p.slug} (see coverage/plan.json for its title, syllabus items, minutes, prerequisites) at golden-lesson quality, with the DRAFTING done by the Codex CLI to save Claude tokens.
1. Draft with Codex. Write a thorough brief file (codex-brief.md, do not commit) containing: the lesson id, title, syllabus item texts from coverage/syllabus.json, the full 17-section template and front-matter schema from SPEC Part 4 and docs/CONTRACTS.md, the golden-lesson checklist, the content folder layout (index.mdx, quiz.yaml, flashcards.yaml, exercises.yaml), the component contracts it may use, and the rules: run every code/shell example and paste real output (macOS zsh here; mark Linux-only), no invented flags or URLs, original prose, American English, active voice. Then run: \`codex exec -s workspace-write -C "$PWD" -o codex-last.txt "Read codex-brief.md, the golden lesson at content/stages/1-python/basics/mutability-and-aliasing/ and docs/golden-lesson.md, then write the lesson exactly as the brief says. Run scripts/lint-content.mjs and fix until it passes."\` Codex can take many minutes: run it with run_in_background and wait for it to finish (do not kill it early). Record the "tokens used" line.
2. Verify and fix yourself (do NOT rewrite from scratch; fix what is wrong): run every command and code block and compare outputs; check every reference URL with web-fetch/WebSearch (load via ToolSearch) and fix metadata; check technical accuracy line by line; check depth against the golden checklist and add what is missing; lint-content must pass; \`npx astro build\` must pass.
3. Commit only the lesson folder on your branch (message ends with "${SIGN}").
If Codex fails entirely (auth/limit), say so (codexUsed: false) and write the lesson yourself.
Return the structured result; path = the lesson folder path.`, { phase: 'Pilot drafts', schema: PILOT_SCHEMA, model: 'sonnet', isolation: 'worktree' }))

const integrateThunk = () => retry('integrate', `You are a Sonnet engineer integrating SE Academy. Work directly in ${REPO} on master. Read SPEC.md, docs/CONTRACTS.md, PROGRESS.md.
1. \`git worktree list\`; for each worktree under .claude/worktrees with uncommitted lesson or code changes on a team/* branch, commit them on that branch only if the files are complete (lint-content passes for lessons); otherwise leave them. Then \`git worktree prune\`.
2. Merge with \`git merge --no-ff\` EVERY branch named team/* EXCEPT team/pilot-* (in progress elsewhere): platform teams first (data, runners, review, pyviz, lab-ds, lab-sys, discover, home, offline, lab-algo2 if present), then team/plan-s2..s9, then all content branches including -2 and -r variants. Resolve conflicts by docs/CONTRACTS.md ownership; for duplicate lessons on two branches keep the more complete one (more sections passing lint). Never discard a complete lesson.
3. Run \`npm run syllabus\` and commit the regenerated coverage/plan.json. Apply every docs/integration-notes/*.md item (package.json scripts etc.). Do not install new packages except ones the notes say are required and that are tiny; list any you skip.
4. Make green: full \`npm run build\`, \`npx astro check\`, \`npx vitest run\`, lint-content, check-coverage, verify-code, \`npx playwright test\`. Fix root causes; never weaken tests. Also fix the parser bug where a whole item is marked awareness when only one sub-item is (scripts/lib/syllabus.mjs), re-run syllabus, keep plans valid.
5. Update PROGRESS.md and commit (messages end with "${SIGN}").
Return a concise report: branches merged, conflicts and how resolved, every check with pass/fail and evidence, open problems.`, { phase: 'Integrate', model: 'sonnet' })

const [pilots, integration] = await Promise.all([
  parallel(pilotThunks),
  integrateThunk(),
])

// ---- Blind review: anonymize 5 pilot + 5 Opus-written lessons ----
phase('Blind review')
const opusSet = [
  { branch: 'team/s0-shell', path: 'content/stages/0-environment/shell/redirection' },
  { branch: 'team/s0-shell', path: 'content/stages/0-environment/shell/searching' },
  { branch: 'team/s0-shell-2', path: 'content/stages/0-environment/shell/environment-and-config' },
  { branch: 'team/s0-shell-2', path: 'content/stages/0-environment/shell/shell-scripting' },
  { branch: 'team/s0-tools-2', path: 'content/stages/0-environment/python-environments/python-versions' },
]
const pilotSet = pilots.filter(Boolean).map((p) => ({ branch: p.branch, path: p.path }))
const all = [...opusSet.map((x) => ({ ...x, origin: 'opus' })), ...pilotSet.map((x) => ({ ...x, origin: 'codex+sonnet' }))]
const ORDER = [3, 7, 0, 9, 5, 1, 8, 4, 6, 2]
const labelled = ORDER.filter((i) => i < all.length).map((i, k) => ({ ...all[i], label: 'L' + String(k + 1).padStart(2, '0') }))
await agent(`Copy lesson folders into an anonymized review directory. For each line below run: mkdir -p ${SCRATCH}/blind/<label> && git -C ${REPO} archive <branch> <path> | tar -x -C ${SCRATCH}/blind/<label> --strip-components=4 ; then verify each ${SCRATCH}/blind/<label> contains index.mdx. Remove the directory ${SCRATCH}/blind first if it exists. Do not write anything else.
${labelled.map((l) => `${l.label} ${l.branch} ${l.path}`).join('\n')}
Return "ok" plus any failures.`, { phase: 'Blind review', model: 'sonnet', label: 'anonymize' })

const REVIEW_SCHEMA = { type: 'object', properties: {
  lessons: { type: 'array', items: { type: 'object', properties: {
    label: { type: 'string' }, accuracy: { type: 'number' }, depth: { type: 'number' }, pedagogy: { type: 'number' },
    exercisesAndQuiz: { type: 'number' }, diagrams: { type: 'number' }, references: { type: 'number' }, overall: { type: 'number' },
    errors: { type: 'array', items: { type: 'string' } }, weaknesses: { type: 'array', items: { type: 'string' } } },
    required: ['label', 'accuracy', 'depth', 'pedagogy', 'overall', 'errors', 'weaknesses'] } },
  generalObservations: { type: 'string' } }, required: ['lessons', 'generalObservations'] }
const review = await retry('blind-review', `You are the senior Opus reviewer for SE Academy. Read ${REPO}/docs/golden-lesson.md and the golden lesson ${REPO}/content/stages/1-python/basics/mutability-and-aliasing/ (the 10/10 reference). Then review EVERY lesson folder in ${SCRATCH}/blind/ (L01..L10: index.mdx plus its yaml files). Do not try to determine who wrote them and do not look at git history; judge only the content.
For each lesson score 0-10 against the golden standard on: accuracy (verify claims; run a few commands/code blocks), depth (mechanism underneath, design perspective), pedagogy (zero-to-hero clarity, analogies, misconceptions, four passes), exercisesAndQuiz, diagrams, references (real, specific, metadata), overall. List concrete errors (factual/technical) and weaknesses. Be strict and consistent.`, { phase: 'Blind review', model: 'opus', schema: REVIEW_SCHEMA })

// ---- Integration check (Opus) and fix (Sonnet) ----
phase('Integration check')
const check = await retry('integration-check', `You are the Opus checker. Independently verify the integrated SE Academy in ${REPO} (master). Integrator's report: ${JSON.stringify(integration)}.
Run every check yourself (build, astro check, vitest, lint-content, coverage, verify-code, playwright). Open the preview with the Playwright MCP (load via ToolSearch) and inspect home, a lesson, /lab, /playground (run code), /review, /graph, /settings at 1440px and 390px in light and dark. Grep dist for runtime CDN URLs. Do NOT fix anything. Return a prioritized list of concrete problems (file, symptom, evidence, suggested fix), and which checks pass.`, { phase: 'Integration check', model: 'opus' })

phase('Fix')
const fix = await retry('fix', `You are a Sonnet engineer. In ${REPO} on master, fix every problem in this Opus checker report, highest priority first, at the root cause; keep all checks green; commit (messages end with "${SIGN}"); update PROGRESS.md. Report what you fixed and what remains.
REPORT:
${check}`, { phase: 'Fix', model: 'sonnet' })

return { mapping: labelled.map((l) => ({ label: l.label, origin: l.origin, path: l.path })), pilots, review, integration, check, fix }
