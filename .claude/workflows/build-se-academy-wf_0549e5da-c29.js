export const meta = {
  name: 'build-se-academy',
  description: 'Build SE Academy: foundation, golden lesson, 25 parallel teams in worktrees, integration, UI polish and audit',
  phases: [
    { title: 'Foundation', detail: 'platform skeleton, design system, contracts' },
    { title: 'Golden lesson', detail: 'the reference lesson every other lesson copies' },
    { title: 'Teams', detail: '25 parallel teams (9 platform, 16 content), one worktree each' },
    { title: 'Integrate', detail: 'merge branches, build, test, coverage' },
    { title: 'UI polish', detail: 'screenshot review at phone/desktop, light/dark' },
    { title: 'Audit', detail: 'independent end-to-end verification' },
  ],
}

const REPO = '/Users/alireza/Coding/Software_Engineering'

const COMMON = `
You are part of a team building SE Academy, an offline-first, zero-to-hero software engineering academy (Astro 7 static + MDX + React islands + Tailwind v4 + Dexie + Pyodide + sql.js + Pagefind + ts-fsrs). Main repository: ${REPO}.
READ FIRST: ${REPO}/SPEC.md (the full specification; it is the law), then docs/CONTRACTS.md and PROGRESS.md if they exist. The syllabus is syllabus/concept-map.md; the parsed records are coverage/syllabus.json; the lesson plan is coverage/plan.json (built by \`npm run syllabus\`; hand plans in coverage/plan/stage-0.yaml and stage-1.yaml).
Facts already established: Astro 7 uses the Satteri markdown processor by default; remark/rehype plugins need \`markdown: { processor: unified({...}) }\` from @astrojs/markdown-remark; content config is src/content.config.ts and zod comes from 'astro/zod'. pnpm is NOT installed: use npm. Dependencies are already installed in ${REPO}/node_modules; do NOT run npm install unless your instructions say so — if you truly need a new package, write it to docs/integration-notes/<your-team>.md and work around it.
UI quality is a first-class requirement ("Good UI"): premium, calm, precise technical product in the spirit of Linear, Vercel, Stripe docs and Raycast. Use the design-system tokens only (no ad-hoc colors), perfect light and dark modes, responsive from 360px phones to wide desktop, visible focus states, keyboard operable, WCAG 2.1 AA, empty/loading/error states designed, no decorative gradients, no emoji, motion only when it explains and respecting prefers-reduced-motion.
You may use any MCP tool or skill that helps (load deferred tools with ToolSearch): e.g. the Playwright MCP (mcp__plugin_playwright_playwright__*) to open the dev server and screenshot your UI at 1440px and 390px in both themes and fix what looks wrong; WebSearch / web-fetch to verify reference URLs and current tool versions. Never invent APIs, URLs or versions.
Honesty: never claim something works unless you ran it. Report failures plainly.
Git: commit early and often with descriptive messages ending with the line "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>". Never rewrite history, never force-push.
`

const WORKTREE_SETUP = (key) => `
You are running in an isolated git worktree (your current working directory), NOT in ${REPO}. Setup steps:
1. \`ln -s ${REPO}/node_modules node_modules\` (node_modules is gitignored) and run \`node scripts/copy-runtimes.mjs\` if your work needs the runtimes.
2. Work on branch \`team/${key}\`: if it does not exist, \`git checkout -b team/${key}\`. If it already exists (a previous attempt of yours died), check whether it is checked out elsewhere (\`git worktree list\`); if not, \`git checkout team/${key}\` and continue from its last commit; if it is, \`git checkout -b team/${key}-r team/${key}\` and continue there (report the branch you actually used).
3. Stay strictly inside the files your team owns (see docs/CONTRACTS.md and the list below). Other teams are editing other files in parallel; touching shared files creates merge conflicts. If you need a change to a shared file, write the exact change to docs/integration-notes/${key}.md instead.
4. Verify with: \`npx astro check\` (or tsc), \`npx vitest run <your tests>\`, and \`npx astro build\` in your worktree (your dist/ is private to you). Commit to your branch after each meaningful step so work survives crashes.
5. Finish by committing everything and returning the structured result.
`

const TEAM_SCHEMA = {
  type: 'object',
  properties: {
    team: { type: 'string' },
    branch: { type: 'string', description: 'the git branch holding the committed work' },
    lastCommit: { type: 'string' },
    buildPassed: { type: 'boolean' },
    done: { type: 'array', items: { type: 'string' } },
    notDone: { type: 'array', items: { type: 'string' } },
    integrationNotes: { type: 'string', description: 'anything the integrator must do: shared-file edits, deps, wiring' },
  },
  required: ['team', 'branch', 'buildPassed', 'done', 'notDone', 'integrationNotes'],
}

async function resilient(label, prompt, opts) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const p = attempt === 1 ? prompt : prompt + `\n\nNOTE: attempt ${attempt}. A previous attempt of this exact task died (API error or limit). Inspect git log / git status / branches first and CONTINUE from the committed work instead of starting over.`
    const r = await agent(p, { ...opts, label: attempt === 1 ? label : `${label} (retry ${attempt - 1})` })
    if (r) return r
    log(`${label} died; retrying (attempt ${attempt + 1})`)
  }
  log(`${label} failed 5 times; continuing without it`)
  return null
}

// ---------------- Phase 1: Foundation ----------------
phase('Foundation')
const TEAMS_OVERVIEW = `
After you, 16 teams work IN PARALLEL in separate git worktrees and are merged afterwards. Design the repository so they never need to edit the same file. Teams and the areas they will own:
- data: src/lib/db/* implementation (you define the schema), progress, mastery evidence engine, backup export/import/merge, notes drawer, bookmarks, highlights, /knowledge, /settings.
- review: FSRS scheduler, flashcards, /review queue, Quiz + Exercise components, /assessments, mastery reports.
- runners: Pyodide worker, sql.js, TS cells, RunnableCell implementation, /playground, scripts/verify-code.mjs.
- pyviz: Python execution visualizer (sys.settrace) and memory/reference diagram components.
- lab-ds: data-structure and algorithm explorers + /lab gallery page.
- lab-sys: systems, networking, database and distributed explorers.
- discover: Cmd-K search (Pagefind), command palette, glossary generator + /glossary, /graph knowledge graph, /resources.
- home: dashboard (/), /curriculum explorer, stage + module pages, cheat sheets, /projects, /coverage page.
- offline: service worker with per-stage downloads, manifest, update prompt, offline indicator, offline zip + launchers, Playwright offline e2e, GitHub Actions CI, Lighthouse config.
- 16 content teams writing MDX lessons under content/stages/... (all of Stage 0 and Stage 1).
- 8 planning teams hand-designing coverage/plan/stage-2.yaml ... stage-9.yaml (only those files).
`
const foundation = await resilient('foundation', `${COMMON}
${TEAMS_OVERVIEW}
NOTE: an earlier interrupted attempt may have left uncommitted partial work (astro.config.mjs, src/, tsconfig.json, edits to scripts/build-plan.mjs). Inspect it, keep what is good, and continue.
YOUR TASK (work directly in ${REPO}, on branch master): Phase 1 — the platform skeleton, done so well that 16 parallel teams can build on it without touching each other's files.
Deliver, building green:
1. astro.config.mjs (static output, MDX, React, Tailwind v4 via @tailwindcss/vite, unified() markdown processor with Shiki dual light/dark themes and build-time Mermaid → SVG if feasible offline — otherwise a clearly documented client-side lazy Mermaid island using the local npm package, recorded as an ADR), tsconfig strict, vitest config, playwright config.
2. Design system FIRST (SPEC Part 14): src/styles/tokens.css with CSS-variable tokens (neutral palette, 10 stage accents tested for contrast in both themes and color-blind distinguishability, semantic colors, 4-pt spacing, reading type scale 17-18px body, 65-75ch measure, radii, shadows, motion), self-hosted fonts (pick open-licensed fonts available in node_modules via @fontsource if already installed; if not, use a high-quality system font stack and note it — do not install), light/dark/system theme switching with no flash. A polished /design page showing every token and component.
3. App shell: top bar (logo, search trigger, offline indicator slot, theme toggle), collapsible curriculum sidebar driven by coverage/plan.json, breadcrumbs, mobile drawer. It must look premium.
4. Content system: src/content.config.ts collections for lessons (content/stages/<stageDir>/<module>/<slug>/index.mdx plus quiz.yaml, flashcards.yaml, exercises.yaml beside it) with the front matter schema of SPEC Part 4.1; the full lesson page layout (header with metadata, sticky TOC with scroll spy, prev/next, progress/mastery slot, notes slot); "Not yet written" pages for every plan lesson without an MDX file (clearly labeled, showing syllabus items it will cover — never counted as content).
5. MDX component library with FINAL prop contracts and working minimal implementations that teams will later replace in-place: Callout (note, tip, warning, misconception, design, deeper, still-confused), Figure (caption, reading guide, download), Mermaid, CodeBlock extras, RunnableCell (props: lang 'python'|'sql'|'ts', code, expected?, setup?, seed?), PyViz (props: code, title?), Explorer (props: id, ...initial props) that resolves from a registry, Quiz (reads quiz.yaml), Exercises, Flashcards, KeyPoints, References (structured reference metadata of SPEC Part 8), Checkpoint, MasteryChecklist, Comparison, DecisionTree, Stepper. Put contracts in TypeScript types files.
6. Extension points that avoid shared-file edits: explorer registry via import.meta.glob over src/components/explorers/*/index.ts(x) (each exports meta + component); same pattern for any other registries. Navigation config final now (all routes listed in SPEC Part 9). Stub pages for every route with a tidy empty state so each owning team replaces only its own file.
7. src/lib/db/schema.ts: the complete Dexie schema contract (progress, evidence, notes, bookmarks, highlights, flashcards, reviews, quizAttempts, exerciseAttempts, playgroundFiles, settings, downloads, activity) with versioning; a minimal working store.
8. scripts/lint-content.mjs (validates every lesson against the 17-section template of SPEC Part 4.2 and front matter, quiz/flashcards YAML shape) and scripts/check-coverage.mjs (writes coverage/coverage.json and coverage/report.md; per-stage items covered, lessons complete, diagrams/exercises/quizzes present; fails if any syllabus record is unassigned). Both must run green on an empty content set.
9. scripts/copy-runtimes.mjs implemented (copies pyodide and sql.js wasm to public/runtimes/, gitignored).
10. docs/CONTRACTS.md: exact file ownership per team (globs), extension points, component prop contracts, DB API, how to add a page, how content teams structure lessons; docs/architecture.md (C4 Mermaid), docs/decisions/ ADRs for every stack choice; PROGRESS.md.
Run \`npm run build\` (adapt the build script if parts like build-sw are not there yet — the offline team will add them; keep the build green), \`npx astro check\`, vitest, lint-content, coverage. Use the Playwright MCP to screenshot home, a stage page, a "not yet written" lesson and /design in light and dark at 1440px and 390px, and fix anything that does not look premium. Commit on master.
Return the structured result (team: "foundation", branch: "master").`, { phase: 'Foundation', schema: TEAM_SCHEMA })

// ---------------- Phase 1b: Golden lesson ----------------
phase('Golden lesson')
const golden = await resilient('golden-lesson', `${COMMON}
YOUR TASK (work directly in ${REPO}, branch master): SPEC Phase 3 — write the golden lesson s1/basics/mutability-and-aliasing ("References, mutability and aliasing") to the FULL 17-section template of SPEC Part 4.2, at textbook quality, in the content layout defined in docs/CONTRACTS.md, with quiz.yaml, flashcards.yaml, exercises.yaml, references with full metadata (verify every URL with web-fetch/WebSearch), at least two diagrams (an object-reference memory diagram and a step-by-step stepper/PyViz), runnable cells whose expected output you produced by actually running the code with python3 (Python 3.13 here; state the version), misconceptions, still-confused, design perspective, mastery checklist.
Improve shared lesson components ONLY where the golden lesson exposes a gap (you own the lesson page layout until the teams start). Then write docs/golden-lesson.md: the standard, a checklist every lesson must satisfy, and annotated excerpts. Lint-content and coverage must pass; build green. Screenshot the lesson with the Playwright MCP at 1440px and 390px in both themes and fix the reading experience until it is excellent. Commit on master.
Return the structured result (team: "golden-lesson", branch: "master").`, { phase: 'Golden lesson', schema: TEAM_SCHEMA })

// ---------------- Phase 2: 16 teams ----------------
const CONTENT_RULES = `
Content rules: follow docs/golden-lesson.md and the golden lesson content/stages/1-python/basics/mutability-and-aliasing exactly as the quality bar. Write lessons IN PLAN ORDER from coverage/plan.json for your modules; each lesson must be complete (all 17 sections, diagrams, runnable code whose expected output you produced by running it with python3 or the real shell tool, quiz 5-10 with per-option explanations, flashcards, 3-8 exercises with hints and solutions/tests, 2-5 verified references with metadata, checkpoint, mastery checklist) and pass scripts/lint-content.mjs before you start the next. Never write a shallow lesson to move faster: fewer complete lessons beats more thin ones. Commit after every lesson. Use the component contracts from docs/CONTRACTS.md (RunnableCell, PyViz, Explorer, Quiz...) even if their implementations are still minimal — other teams are upgrading them. Shell/git commands you show must be ones you actually ran here (macOS, zsh) or clearly marked as Linux-specific. You own ONLY content/stages/<your modules>/** plus module-level files (module overview/cheat-sheet data) for your modules. When time or context runs low, stop at a lesson boundary, commit, and list remaining lessons in notDone.`

const TEAMS = [
  { key: 'data', kind: 'platform', task: `Own src/lib/db/** (implement the schema contract; do not change it incompatibly), src/lib/progress/**, src/lib/mastery/** (the five evidence-based levels of SPEC Part 10.1, never inflated by opening a page), src/lib/backup/** (JSON export/import with merge and explicit conflict resolution UI, Markdown notes export), the notes drawer, bookmarks and highlights components, src/pages/knowledge/**, src/pages/settings/** (theme, font, reading width, daily goal, storage usage, export/import/reset; include a slot for the offline team's <OfflineManager/> per CONTRACTS). Vitest tests with fake-indexeddb.` },
  { key: 'review', kind: 'platform', task: `Own src/lib/srs/** (FSRS via ts-fsrs as a pure tested module), flashcard generation from flashcards.yaml/key points and custom editable cards, src/pages/review/** (daily queue, beautiful card review UI with keyboard grading), the Quiz component (per-option explanations, retries, records evidence), the Exercises component (progressive hints, reveal after attempt, records evidence), src/pages/assessments/** (topic quizzes, stage exams, mastery report identifying gaps). Tests.` },
  { key: 'runners', kind: 'platform', task: `Own src/lib/runners/** and the RunnableCell implementation: Pyodide in a Web Worker loaded lazily from /runtimes (local only), stdout/stderr streaming, input() support, timeouts (interrupt buffer where available, else terminate+restart worker), friendly tracebacks, expected-vs-actual comparison; sql.js cell with seed databases (put seeds under public/seeds/); TS/JS cell via sucrase in a worker. src/pages/playground/** (CodeMirror 6 if available in node_modules — check; otherwise a quality textarea editor and note it; multi-file, saved via the db API, run test_* functions, download .py/.zip with fflate). scripts/verify-code.mjs: extracts runnable python blocks + expected output from all lessons, runs them with real CPython, fails on mismatch. Tests, and a Playwright check that a Python cell runs offline.` },
  { key: 'pyviz', kind: 'platform', task: `Own src/components/pyviz/** and the PyViz component implementation: a step-through Python execution visualizer (like Python Tutor, original implementation) using sys.settrace inside the Pyodide worker (coordinate through the runners' public worker API described in CONTRACTS; if it is not ready, ship your own small worker under src/components/pyviz/), showing frames/call stack, local names, heap objects with reference arrows, mutation highlighting, step/back/play, line highlight, accessible text mode. Also a static MemoryDiagram SVG component for build-time object-reference drawings. Cover the visualizations of SPEC Part 6.1 that make sense (binding, mutability, calls, recursion, generators, closures, exceptions). Tests.` },
  { key: 'lab-ds', kind: 'platform', task: `Own src/components/explorers/{stepper,big-o,binary,hash-table,dynamic-array,linked-list,stack-queue,bst,heap,trie,union-find,graph,sorting,binary-search}/** and src/pages/lab/** (the Visual Laboratory gallery, filterable, built from the explorer registry). Each explorer: interactive (insert/remove/search), step controls, explanatory text per step, keyboard accessible, theme-aware, phone-width friendly, with tests.` },
  { key: 'lab-sys', kind: 'platform', task: `Own src/components/explorers/{tcp-handshake,tls-handshake,dns,http-request,process-lifecycle,race-condition,memory-hierarchy,isolation-levels,query-plan,mvcc,consistent-hashing,token-bucket,replication-lag,raft,estimation-calculator,architecture-layers}/**. Each registered via the registry contract, interactive with explanatory text, theme-aware, accessible, tested. Do NOT edit src/pages/lab (owned by lab-ds); the gallery picks yours up via the registry.` },
  { key: 'discover', kind: 'platform', task: `Own src/components/search/** (Cmd-K dialog over Pagefind, loaded locally, works offline; graceful message in dev where the index is absent), src/components/command-palette/**, scripts/build-glossary.mjs + src/pages/glossary/**, scripts/build-graph.mjs + src/pages/graph/** (interactive zoomable searchable knowledge graph with d3-force, prerequisite and related edges, mastery coloring, stage colors, click to open), src/pages/resources/** (all lesson references, filterable). Tests.` },
  { key: 'home', kind: 'platform', task: `Own src/pages/index.astro (dashboard of SPEC Part 9.1: continue where you left off, today's reviews, activity heatmap, stage progress, weak topics, recommendations — reading learner data via the db API client-side, beautiful empty state for a new learner), src/pages/curriculum/** (explorer with filters), stage and module page files, cheat-sheet pages, src/pages/projects/** (capstone and per-stage project pages from content/projects if present, else elegant structure from plan.json), src/pages/coverage/** (curriculum completeness from coverage/coverage.json). This is the first impression: make it exceptional.` },
  { key: 'offline', kind: 'platform', task: `Own scripts/build-sw.mjs (service worker: precache app shell + runtimes; per-stage content packages downloadable on demand with progress and sizes; versioned caches; update prompt), public/manifest.webmanifest + icons (generate simple, tasteful SVG/PNG icons), src/components/offline/** (online/offline indicator, update prompt, <OfflineManager/> download manager for settings), scripts/build-offline-zip.mjs with start.sh, start.ps1, start.py launchers and README-OFFLINE.md, tests/e2e/offline.spec.ts (Playwright with network disabled navigating routes, running a Python cell, taking a quiz, writing a note, exporting progress — skip parts whose features are not merged yet with a clear test.fixme), .github/workflows/ci.yml, lighthouserc.json. Wire the build script entries in package.json via docs/integration-notes/offline.md (do NOT edit package.json).` },
  { key: 's0-shell', kind: 'content', task: `Stage 0, module "shell" (all 11 lessons) plus content/stages/0-environment/overview (stage overview with a roadmap diagram). ${CONTENT_RULES}` },
  { key: 's0-tools', kind: 'content', task: `Stage 0 modules "editor", "git", "python-environments", "learning-habits" (21 lessons) plus the Stage 0 project guide under content/projects/stage-0 (business problem, requirements, milestones with acceptance criteria, build guide). ${CONTENT_RULES}` },
  { key: 's1-basics', kind: 'content', task: `Stage 1 module "basics" (22 lessons; the golden lesson mutability-and-aliasing already exists — skip it and match it) plus content/stages/1-python/overview (stage overview with roadmap diagram). ${CONTENT_RULES}` },
  { key: 's1-strings-iter-scope', kind: 'content', task: `Stage 1 modules "strings", "iteration", "scope-and-closures" (17 lessons). ${CONTENT_RULES}` },
  { key: 's1-collections', kind: 'content', task: `Stage 1 module "collections" (21 lessons: lists, tuples, dicts, sets, frozensets, collections module, heapq, bisect, itertools, functools — the depth of SPEC Part 6 applies). ${CONTENT_RULES}` },
  { key: 's1-functions-decorators', kind: 'content', task: `Stage 1 modules "functions" and "decorators" (15 lessons). ${CONTENT_RULES}` },
  { key: 's1-oop', kind: 'content', task: `Stage 1 modules "oop" and "inheritance-and-composition" (13 lessons). ${CONTENT_RULES}` },
  { key: 's1-datamodel-protocols', kind: 'content', task: `Stage 1 modules "data-model" and "protocols-and-data-classes" (16 lessons). ${CONTENT_RULES}` },
  { key: 's1-exceptions-modules', kind: 'content', task: `Stage 1 modules "exceptions" and "modules-and-packages" (13 lessons). ${CONTENT_RULES}` },
  { key: 's1-stdlib', kind: 'content', task: `Stage 1 module "standard-library" (13 lessons). ${CONTENT_RULES}` },
  { key: 's1-files-context', kind: 'content', task: `Stage 1 modules "files-and-io" and "context-managers" (11 lessons). ${CONTENT_RULES}` },
  { key: 's1-type-hints', kind: 'content', task: `Stage 1 module "type-hints" (9 lessons; run mypy/pyright examples only if available, else state the checker output you verified another way or omit). ${CONTENT_RULES}` },
  { key: 's1-concurrency', kind: 'content', task: `Stage 1 module "concurrency" (8 lessons: threads, GIL, multiprocessing, asyncio, concurrent.futures; note Pyodide cannot run threads/processes and use native-run expected output instead). ${CONTENT_RULES}` },
  { key: 's1-tooling-testing', kind: 'content', task: `Stage 1 modules "tooling" and "testing" (12 lessons). ${CONTENT_RULES}` },
  { key: 's1-debug-profile-package', kind: 'content', task: `Stage 1 modules "debugging", "profiling" and "packaging" (12 lessons). ${CONTENT_RULES}` },
  { key: 's1-cli-http-internals', kind: 'content', task: `Stage 1 modules "cli", "http-clients" and "internals" (12 lessons) plus the Stage 1 project guide under content/projects/stage-1. ${CONTENT_RULES}` },
]

phase('Teams')
log(`Launching ${TEAMS.length} teams (concurrency is capped by the machine; extra teams queue)`)
const teamResults = await parallel(TEAMS.map((t) => () =>
  resilient(`team:${t.key}`, `${COMMON}
${WORKTREE_SETUP(t.key)}
TEAM: ${t.key} (${t.kind}).
${t.task}
Return the structured result with team: "${t.key}".`, { phase: 'Teams', schema: TEAM_SCHEMA, isolation: 'worktree' })
    .then((r) => r || { team: t.key, branch: `team/${t.key}`, buildPassed: false, done: [], notDone: ['agent failed after 5 attempts'], integrationNotes: 'Check whether branch has partial commits.' })
))

// ---------------- Phase 3: Integrate ----------------
phase('Integrate')
const integration = await resilient('integrator', `${COMMON}
YOUR TASK (work directly in ${REPO} on master): integrate the parallel teams.
Team reports (JSON): ${JSON.stringify(teamResults)}
1. \`git branch -a\` and \`git worktree list\`. Merge EVERY branch named team/* (including team/plan-s* stage-plan branches from a parallel planning workflow, and any *-r retry branches). For each team branch (platform teams first: data, runners, review, pyviz, lab-ds, lab-sys, discover, home, offline; then plan-s* branches, then content teams), merge into master with \`git merge --no-ff\`. Resolve conflicts using docs/CONTRACTS.md ownership (the owning team wins; combine registries/notes). If a branch is missing but a worktree with uncommitted work exists, commit that work on its branch first.
1b. After merging plan branches run \`npm run syllabus\` and commit the regenerated coverage/plan.json.
2. Apply every docs/integration-notes/*.md item (package.json scripts, shared wiring). Install deps only if truly needed (npm).
3. Make everything green: \`npm run build\` (full pipeline incl. pagefind and service worker), \`npx astro check\`, \`npx vitest run\`, scripts/lint-content.mjs, scripts/check-coverage.mjs, scripts/verify-code.mjs, \`npx playwright test\` (install browsers only if missing). Fix real bugs at the root; never weaken a test to pass.
4. Update PROGRESS.md (what exists, what is verified, open issues, and a final "Next session: ..." line naming the exact next module), coverage/report.md. Commit.
Return the structured result (team: "integrator", branch: "master"), listing every check and whether it passed in done/notDone.`, { phase: 'Integrate', schema: TEAM_SCHEMA })

// ---------------- Phase 4: UI polish ----------------
phase('UI polish')
const polish = await resilient('ui-polish', `${COMMON}
YOUR TASK (in ${REPO} on master): you are the design lead doing the final UI pass. Start the production preview (\`npm run build && npx astro preview\` or a static server on dist/). With the Playwright MCP, screenshot at 1440px and 390px, light and dark: /, /curriculum, a stage page, a module page, the golden lesson, a "not yet written" lesson, /lab and two explorers, /playground (run code), /review, /assessments, /graph, /glossary, /knowledge, /settings, /coverage, /design, the Cmd-K dialog. Critique each like a senior product designer (hierarchy, spacing rhythm, alignment, typography, contrast, consistency, density, states, motion, mobile ergonomics) and fix every issue in code. Run an accessibility check (axe via Playwright if available in node_modules, else manual: headings, labels, focus order, contrast). Keep all checks green (build, vitest, lint-content, coverage, playwright). Commit. Return the structured result (team: "ui-polish", branch: "master") with what you fixed.`, { phase: 'UI polish', schema: TEAM_SCHEMA })

// ---------------- Phase 5: Audit ----------------
phase('Audit')
const audit = await agent(`${COMMON}
YOUR TASK (in ${REPO}, read-mostly; do not commit features): independently audit the result against SPEC.md Part 17 acceptance criteria and Part 18 forbidden list, as a skeptic. Run every check yourself (build, astro check, vitest, lint-content, coverage, verify-code, playwright incl. offline test, offline zip creation and launching start.py on a free port then curl a page). Read 3 random written lessons and the golden lesson for accuracy (run their code). Check that no runtime network request goes to a CDN (grep dist for http(s) URLs in script/link tags). Report precisely what passes, what fails, with evidence, plus counts: lessons written per stage, syllabus coverage %, explorers built.`, {
  phase: 'Audit', label: 'audit',
  schema: { type: 'object', properties: {
    checks: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, passed: { type: 'boolean' }, evidence: { type: 'string' } }, required: ['name', 'passed', 'evidence'] } },
    lessonsWritten: { type: 'string' }, coverage: { type: 'string' }, explorers: { type: 'string' },
    contentAccuracyIssues: { type: 'array', items: { type: 'string' } },
    topProblems: { type: 'array', items: { type: 'string' } },
  }, required: ['checks', 'lessonsWritten', 'coverage', 'topProblems'] },
})

return { foundation, golden, teams: teamResults, integration, polish, audit }
