# Integration notes — discover

Changes the integrator should apply after the parallel phase (discover did not edit these files).

1. **Pagefind noise in lesson results (foundation, `src/layouts/LessonLayout.astro`).** The
   lesson `<article data-pagefind-body>` currently indexes the lesson header metadata, the
   syllabus-item list and the notes slot: excerpts read like "1.01.15Mastery. References…" and
   sub-results include "Notes". Add `data-pagefind-ignore` to the header metadata row, the
   syllabus-items block, the mastery/notes/bookmark slots and the lesson-end panels.
2. **Pagefind filters (foundation, same file).** Add `data-pagefind-filter="stage:{N}"` and
   `data-pagefind-meta="stage:{N}"` to the lesson article. The palette and `/search/` already
   derive the stage from the URL (`src/lib/search/pagefind.ts` `classify`), so this is an
   optimisation (server-side filtering and counts), not a requirement.
3. **Service worker (offline).** Precache `/search/quick-links.json`, `/glossary/terms.json`,
   `/graph/graph.json` and everything under `/pagefind/` (the palette needs the first two on every
   page; `/graph/` and full-text search need the others offline). `loadPagefind` probes
   `pagefind/pagefind.js` with a `HEAD` request first; if the worker answers only `GET`, the probe
   falls through to the import, which is fine.
4. **Icons (foundation, `src/components/ui/icon-set.ts`).** None needed: discover pages use
   `Search`, `ExternalLink`, `CircleCheck` (already in the sprite) and islands import lucide-react.
5. **Dev server and symlinked `node_modules`.** In a worktree whose `node_modules` is a symlink to
   the main checkout, `astro dev` refuses `/@fs/…/node_modules/@astrojs/react/dist/client.js`
   (403, outside `server.fs.allow`), so no island hydrates in dev. Not a discover bug; affects every
   team using worktrees. Either add the real `node_modules` path to `vite.server.fs.allow` in
   `astro.config.mjs` or test with `npm run build && astro preview` (what discover did).
6. **Nav (foundation, `src/config/nav.ts`).** Optional: give Glossary / Knowledge Graph /
   Resources shortcuts (e.g. `g y`, `g m`, `g o`). The palette already executes any `g x`
   shortcut declared on a route or command.
7. **`CONTRACTS.md`.** Add to the discover row: `src/components/command-palette/**`,
   `scripts/build-graph.mjs`, `scripts/prebuild.d/20-discover-checks.mjs`. `QuickLink` gained
   optional fields (`id`, `code`, `stage`, `status`, `keywords`, `shortcut`, `icon`); the props
   contract `SearchTriggerProps` is unchanged.
