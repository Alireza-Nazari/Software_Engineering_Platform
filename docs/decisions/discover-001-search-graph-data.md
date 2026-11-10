# discover-001: Search, glossary and graph data flow

- Status: accepted (2026-11-10)
- Context: SPEC 9.6, 9.7, 9.10, 9.11 and 12 (offline). The palette is mounted on every page, so
  its data must not bloat page HTML; the graph has 700+ nodes; everything must work offline.

## Decision

1. **One model, two consumers.** Pure, dependency-free TypeScript models in
   `src/lib/{graph,glossary,resources,search}` are used by the Astro build (pages and JSON
   endpoints, from content collections) and by Node scripts (`scripts/build-glossary.mjs`,
   `scripts/build-graph.mjs`, via native type stripping). The site never reads script output, so
   `astro dev` and `astro check` work without running scripts first; the scripts are audits
   (prebuild hook `20-discover-checks.mjs` fails the build only on errors: prerequisite cycles,
   empty terms) and write `src/generated/discover/*.json` (gitignored) for tooling.
2. **Static JSON fetched on demand.** `/search/quick-links.json` (routes, stages, 707 lessons with
   status), `/glossary/terms.json` and `/graph/graph.json` are prerendered endpoints fetched when
   needed (palette first open or idle; graph page load). They are cacheable by the service worker.
3. **Graph layout at build time.** `d3-force` runs in Node during the build (deterministic,
   ~0.8 s); the island only draws on a canvas and navigates. Stages are clusters on a two-row
   "snake" in curriculum order; module anchors inside clusters. No simulation in the browser: no
   jank, nothing to animate under `prefers-reduced-motion`, identical maps on every visit.
   Wire format `PackedGraph` (~97 KB raw for 707 lessons) instead of full objects (~300 KB).
4. **Canvas plus accessible panel.** Nodes are not focusable one by one (700 tab stops). The
   canvas is one focusable `role="application"` with keyboard pan/zoom/fit/open; every lesson is
   reachable without a pointer through the search combobox and the detail panel's lists
   (prerequisites, unlocks, related, learning path), which move the selection.
5. **Click semantics.** First click selects (shows path and links); a second click, a
   double-click or Enter opens the lesson. SPEC 9.7 says "clicking a node opens the lesson"; a
   single-click open would make the learning-path view unreachable by pointer, so selection comes
   first and opening is one more click.
6. **Pagefind.** Loaded with a dynamic `import()` of `${base}pagefind/pagefind.js` (same origin,
   offline once cached). A `HEAD` probe distinguishes "index not built" (dev) from errors; the UI
   explains the dev case instead of failing. Results are classified by URL (lesson + stage,
   glossary, page) until lessons carry Pagefind filters (integration note 2).
7. **Notes search** reads the Dexie `notes` table through a dynamic import, so pages pay for
   Dexie only after a query is typed in the palette.

## Consequences

- Adding a glossary term, reference or `related` link needs no discover change.
- The `PackedGraph` format is internal; consumers outside discover should use `unpackGraph`.
