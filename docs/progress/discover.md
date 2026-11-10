# Progress — discover

## 2026-11-10 — search, palette, glossary, graph, resources

Done and verified in this session (worktree build + preview, Chrome via Playwright):

- **Cmd-K palette** (`src/components/search/SearchTrigger.tsx` over the generic
  `src/components/command-palette/CommandPalette.tsx`): Go to routes, stages, all 707 lessons
  (written ranked first, unwritten badged "Planned", lesson-code search like `1.01`), glossary
  terms, registry commands (`>` for command mode), Pagefind full-text with excerpts and section
  sub-results, the learner's notes (Dexie), recent picks (localStorage, guarded), "Full search"
  hand-off. Keys: Cmd/Ctrl+K, `/`, `g x` route shortcuts, arrows, Ctrl+N/P, PageUp/Down,
  Enter, Cmd/Ctrl+Enter (new tab), Esc. WAI-ARIA combobox + grouped listbox + live region.
  Graceful message when the Pagefind index is absent (dev).
- **/search/**: full-page Pagefind search with `?q=`, kind (lessons/glossary/pages) and stage
  filters with counts, sub-results, show more, loading skeleton, missing-index and no-results states.
- **/glossary/** (+ `/glossary/terms.json`): A-Z with letter jump bar, live filter (text + stage,
  URL-synced), aliases, every definition with its lesson, "Used in" backlinks (whole-word
  mentions in other written lessons), see-also chips, `:target` highlight; indexed by Pagefind
  with one heading anchor per term.
- **/graph/** (+ `/graph/graph.json`): build-time d3-force layout; canvas renderer from design
  tokens (re-themes live); stage halos and labels; prerequisite arrows and dashed related edges;
  hollow = not yet written; stage or mastery coloring (Dexie `progress.level`); stage filter;
  search combobox; zoom (wheel, pinch, buttons, keys), pan, fit; hover tooltip; select ->
  ancestors + direct neighbours highlighted, detail panel with learning path (collapsible, "hide
  lessons I have practiced"), prerequisites, unlocks (+ downstream count), related; click again /
  double-click / Enter opens; `#lesson=` deep links.
- **/resources/**: every front-matter reference deduped by URL with citing lessons, stats, filters
  (text, type, stage, free/paid, readable offline, verified), URL-synced, empty states.
- **Scripts**: `scripts/build-glossary.mjs`, `scripts/build-graph.mjs` (audits, JSON to
  `src/generated/discover/`), `scripts/prebuild.d/20-discover-checks.mjs` (fails on errors only).
- **Commands**: `src/registry/commands/discover.ts`.
- **Tests**: `tests/unit/discover/*` (28 tests: graph model/traversal/cycles/pack/layout
  determinism, camera math, glossary merge/backlinks/slugs, resources dedupe/filter, palette
  ranking, notes search, Pagefind URL classification and excerpt sanitizing);
  `tests/e2e/discover/discover.spec.ts` (6 scenarios x desktop/mobile).

Checks run at the end: `astro check` 0 errors / 0 warnings (1 foundation hint); `vitest run`
78/78; `npm run build` green (829 pages, prebuild + Pagefind hooks ok);
`E2E_PORT=4417 E2E_CHANNEL=chrome npx playwright test tests/e2e/discover tests/e2e/foundation`:
20 passed, 2 skipped (by design).

Screenshots reviewed at 1440 and 390 px, light and dark: graph, palette, glossary, resources, search.

Known limitations:
- The plan's provisional prerequisites are single chains per stage, so the graph shows 0
  cross-stage links and long learning paths until planning teams add real cross-stage
  prerequisites; the view is ready for them.
- Lesson excerpts include header metadata until foundation marks it `data-pagefind-ignore`
  (integration note 1).
- `astro dev` cannot hydrate islands in a worktree with symlinked `node_modules`
  (integration note 5); verified on the production build instead.
