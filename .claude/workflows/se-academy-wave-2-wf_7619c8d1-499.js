export const meta = {
  name: 'se-academy-wave-2',
  description: 'Wave 2: 20 more parallel teams (Stage 0/1 continuations, Stage 2 and early Stage 3 content, extra explorers, project guides)',
  phases: [{ title: 'Wave 2 teams', detail: '20 teams, one worktree and branch each' }],
}
const REPO = '/Users/alireza/Coding/Software_Engineering'
const COMMON = `
You are part of a team building SE Academy, an offline-first, zero-to-hero software engineering academy (Astro 7 static + MDX + React islands + Tailwind v4 + Dexie + Pyodide + sql.js + Pagefind + ts-fsrs). Main repository: ${REPO}.
READ FIRST: SPEC.md (the law), docs/CONTRACTS.md, PROGRESS.md, docs/golden-lesson.md, and the golden lesson content/stages/1-python/basics/mutability-and-aliasing (the quality bar). Syllabus: syllabus/concept-map.md; records: coverage/syllabus.json; plan: coverage/plan.json built by \`node scripts/build-plan.mjs\` from coverage/plan/stage-N.yaml.
pnpm is NOT installed; dependencies are in ${REPO}/node_modules; do NOT run npm install (write needs to docs/integration-notes/<team>.md).
Good UI is a first-class requirement: design-system tokens only, perfect light/dark, 360px to wide, keyboard + WCAG 2.1 AA.
Use any MCP tool or skill that helps (ToolSearch to load): WebSearch / web-fetch to verify every reference URL and current versions; the Playwright MCP to look at your pages. Never invent APIs, URLs, versions or outputs. Never claim something works unless you ran it.
Git: commit after every lesson/meaningful step, messages ending with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>". Never rewrite history.
Setup (you are in an isolated git worktree, your cwd, not in ${REPO}):
1. \`ln -s ${REPO}/node_modules node_modules\`; \`node scripts/copy-runtimes.mjs\` if needed.
2. Branch \`team/KEY\` (KEY given below): create it; if it exists and is free, check it out and continue from its commits; if checked out elsewhere, branch team/KEY-r from it.
3. Own ONLY the files listed for your team. Other teams edit other files in parallel. Never stage coverage/plan.json (add files explicitly by path).
4. Verify: \`node scripts/lint-content.mjs\`, \`npx astro check\`, relevant vitest, \`npx astro build\` (your dist is private).
`
const CONTENT_RULES = `
Write lessons IN PLAN ORDER for your modules, each COMPLETE to the 17-section template and golden-lesson checklist: diagrams (Mermaid/SVG/Explorer/PyViz per SPEC Part 7 required-diagram table), runnable code whose expected output you produced by running it (python3 is 3.13 here; C with cc; shell commands you ran on this macOS, Linux-only ones marked), quiz 5-10 with per-option explanations, flashcards, 3-8 exercises with progressive hints and solutions/tests, misconceptions, still-confused for hard topics, design perspective, 2-5 verified references with full metadata, checkpoint, mastery checklist. Each lesson passes lint-content before the next. Never write shallow lessons to move faster; stop at a lesson boundary when context runs low, commit, and list the rest in notDone. You own ONLY content/stages/<stageDir>/<your modules>/**.`
const NEEDS_PLAN = (n) => `FIRST: your stage's hand-designed plan lives on branch team/plan-s${n}. Run \`git merge --no-edit team/plan-s${n}\` on your branch, then \`node scripts/build-plan.mjs\` so the local coverage/plan.json knows your lessons (never commit plan.json).`
const SCHEMA = { type: 'object', properties: {
  team: { type: 'string' }, branch: { type: 'string' }, buildPassed: { type: 'boolean' },
  done: { type: 'array', items: { type: 'string' } }, notDone: { type: 'array', items: { type: 'string' } },
  integrationNotes: { type: 'string' } }, required: ['team', 'branch', 'buildPassed', 'done', 'notDone', 'integrationNotes'] }

const T = [
  { key: 's0-shell-2', task: `Stage 0 module "shell": the lessons NOT yet written — environment-and-config, shell-scripting, processes-and-jobs, network-and-archive-tools, package-managers — plus the module worked example and cheat-sheet data. (Lessons 1-6 exist on branch team/s0-shell; read them there with git show to match style and avoid overlap; do not copy those files into your branch.) ${CONTENT_RULES}` },
  { key: 's0-tools-2', task: `Stage 0: the lessons NOT yet written in modules git (remotes, undo-and-recovery, tags-bisect-and-conventions, github-collaboration), python-environments (all 5) and learning-habits (all 4), plus the Stage 0 project guide under content/projects/stage-0 if it does not exist on team/s0-tools (check with git show). Earlier lessons exist on team/s0-tools; match their style; do not copy them into your branch. ${CONTENT_RULES}` },
  { key: 's1-iteration', task: `Stage 1 module "iteration" (4 lessons). ${CONTENT_RULES}` },
  { key: 's1-scope', task: `Stage 1 module "scope-and-closures" (4 lessons). ${CONTENT_RULES}` },
  { key: 's2-analysis', task: `${NEEDS_PLAN(2)} Stage 2 module "analysis" (12 lessons) plus content/stages/2-dsa/overview (stage overview with roadmap diagram). Use the Big-O plotter explorer (id per CONTRACTS / branch team/lab-ds) where it fits. ${CONTENT_RULES}` },
  { key: 's2-linear', task: `${NEEDS_PLAN(2)} Stage 2 modules "arrays-and-strings", "linked-lists", "stacks-and-queues" (18 lessons). From-scratch implementations, complexity tables, stdlib equivalents, memory-level drawings. ${CONTENT_RULES}` },
  { key: 's2-hash-trees', task: `${NEEDS_PLAN(2)} Stage 2 modules "hash-tables" and "trees" (16 lessons). ${CONTENT_RULES}` },
  { key: 's2-heaps-graphs', task: `${NEEDS_PLAN(2)} Stage 2 modules "heaps", "graphs", "specialized-structures" (18 lessons). ${CONTENT_RULES}` },
  { key: 's2-search-sort', task: `${NEEDS_PLAN(2)} Stage 2 modules "searching", "elementary-sorting", "recursion-and-divide-and-conquer", "efficient-sorting" (25 lessons). Step-by-step traces on concrete inputs, recursion trees, growth charts. ${CONTENT_RULES}` },
  { key: 's2-patterns', task: `${NEEDS_PLAN(2)} Stage 2 modules "array-patterns", "hashing-techniques", "string-algorithms" (20 lessons). ${CONTENT_RULES}` },
  { key: 's2-graph-algos', task: `${NEEDS_PLAN(2)} Stage 2 modules "tree-algorithms", "graph-traversal", "shortest-paths-and-spanning-trees" (19 lessons). ${CONTENT_RULES}` },
  { key: 's2-dp', task: `${NEEDS_PLAN(2)} Stage 2 module "dynamic-programming" (15 lessons). Table-filling traces for every problem. ${CONTENT_RULES}` },
  { key: 's2-greedy-backtrack-bits', task: `${NEEDS_PLAN(2)} Stage 2 modules "greedy-algorithms", "backtracking", "bit-manipulation" (20 lessons). ${CONTENT_RULES}` },
  { key: 's2-math-method', task: `${NEEDS_PLAN(2)} Stage 2 modules "math-for-algorithms", "problem-solving-method", "practice" (17 lessons). ${CONTENT_RULES}` },
  { key: 's3-hardware', task: `${NEEDS_PLAN(3)} Stage 3 modules "number-representation" and "hardware" (20 lessons) plus content/stages/3-systems/overview. ${CONTENT_RULES}` },
  { key: 's3-memory', task: `${NEEDS_PLAN(3)} Stage 3 modules "program-execution", "process-memory", "virtual-memory" (22 lessons). ${CONTENT_RULES}` },
  { key: 's3-c', task: `${NEEDS_PLAN(3)} Stage 3 module "c-programming" (12 lessons). Compile and run every C example with cc on this machine; show the exact compile command and output. ${CONTENT_RULES}` },
  { key: 's3-os', task: `${NEEDS_PLAN(3)} Stage 3 modules "os-foundations", "processes", "threads-and-scheduling" (23 lessons). ${CONTENT_RULES}` },
  { key: 'lab-algo2', task: `Platform team. Own ONLY src/components/explorers/{dp-table,backtracking,recursion-tree,call-stack,two-pointers,sliding-window,cache-simulator,page-table}/**. Build each explorer to the registry contract in docs/CONTRACTS.md (see existing explorers on branch team/lab-ds via git show for the established patterns and styling; do not copy their files): interactive, step controls with explanatory text per step, keyboard accessible, theme-aware, phone-friendly, with vitest tests.` },
  { key: 'projects', task: `Content team. Own ONLY content/projects/{capstone,stage-1,stage-2,stage-3,stage-4,stage-5,stage-6,stage-7,stage-8,stage-9}/** (check the format home/foundation expect in docs/CONTRACTS.md and branch team/home). Write the evolving capstone overview (SPEC Part 11: one application that grows stage by stage) and each stage's project guide with all 14 elements of SPEC Part 11: business problem, functional and non-functional requirements, technical requirements, architecture with diagrams, milestones with acceptance criteria, build guide with checkpoints and hints, tests, debugging tasks, performance, security, documentation, evaluation rubric. Skip a stage-N folder if another team already wrote it on its branch (check team/s0-tools for stage-0; team/s1-cli-http-internals may write stage-1: if that branch has it, skip stage-1).` },
]
phase('Wave 2 teams')
const res = await parallel(T.map((t) => async () => {
  const prompt = `${COMMON.replace(/KEY/g, t.key)}\nTEAM: ${t.key}\n${t.task}\nReturn the structured result with team "${t.key}".`
  for (let a = 1; a <= 5; a++) {
    const r = await agent(a === 1 ? prompt : prompt + '\nNOTE: a previous attempt died (API error/limit). Inspect branches and continue from committed work.', { label: `${t.key}${a > 1 ? ` (retry ${a - 1})` : ''}`, phase: 'Wave 2 teams', schema: SCHEMA, isolation: 'worktree' })
    if (r) return r
    log(`${t.key} died, retrying`)
  }
  return { team: t.key, branch: `team/${t.key}`, buildPassed: false, done: [], notDone: ['failed after 5 attempts'], integrationNotes: 'check branch for partial commits' }
}))
return res
