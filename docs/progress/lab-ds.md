# lab-ds progress

## 2026-11-10: Visual Laboratory, 14 explorers

Shipped (branch `team/lab-ds`):

- **Shared kit** `src/lib/lab/`: `trace.ts` (frame/op model, Recorder, input parsers, seeded RNG),
  `useTrace.ts` (step forward/back, jump, play/pause, speed, auto-play off under
  `prefers-reduced-motion`, keyboard: ←/→, Home/End, P), `ui.tsx` (LabRoot, Toolbar, Field,
  Segmented, TraceControls with scrubber, Narration live region, Canvas, Legend, CodePanel,
  Stats, Complexity, About, History), `svg.tsx` (binary/forest/circle layouts, arrows, nodes),
  `lab.css` (tokens only; marks map to semantic tokens; reduced motion disables transitions).
- **Explorers** (each: interactive operations, step controls, a sentence per step, complexity
  table, "How it works", keyboard operable, theme-aware, 360 px friendly):
  `stepper` (author-supplied traces via MDX props), `big-o`, `binary` (bases, two's complement,
  IEEE 754 float32), `dynamic-array`, `linked-list`, `stack-queue`, `hash-table`, `bst`, `heap`,
  `trie`, `union-find`, `graph` (editor + BFS/DFS/Dijkstra), `sorting` (6 algorithms),
  `binary-search` (exact, bisect_left, bisect_right).
- **Pages**: `/lab/` gallery built from the registry (category chips + search, URL-synced,
  no-JS fallback lists everything, designed no-results state); `/lab/<id>/` standalone page
  with the lessons that use it (filtered against the current plan), keyboard help, related
  explorers, prev/next.

Verified in this session:
- `npx astro check`: 0 errors, 0 warnings.
- `npx vitest run`: 106/106 (56 in `tests/unit/lab-ds`: pure logic for every structure and
  algorithm, cross-checked against independent models such as Bellman-Ford, bisect semantics and
  a naive union-find; SSR render of every explorer with default and MDX props).
- `npx astro build`: green (842 HTML pages in dist).
- Playwright with `E2E_CHANNEL=chrome`: `tests/e2e/lab-ds` 6/6 (desktop + mobile); foundation
  suite 9 passed / 1 skipped.
- Screenshots reviewed at 1440 px and 390 px in light and dark (gallery, graph, BST, big-o,
  binary, dynamic array); no horizontal page overflow at 390 px on any explorer page.

Known limits / follow-ups:
- `meta.lessons` lists lesson ids from the hand plans on `team/plan-s2` / `team/plan-s3` plus
  current provisional ids; pages show only those that exist in `coverage/plan.json`, so the
  "Used in lessons" lists fill in automatically when those plans merge.
- Wide trees (a BST with many nodes) scroll horizontally inside their canvas on phones by design.
- The remaining algorithm explorers from SPEC 7.2 (DP table filler, backtracking, recursion
  tree) are not built yet.
