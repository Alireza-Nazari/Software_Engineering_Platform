# ADR-0012: Pagefind for full-text search; JSON quick links for navigation

- Status: accepted
- Decision: a postbuild hook runs Pagefind 1.6 over `dist/`. Written lessons carry `data-pagefind-body`; not-yet-written pages and placeholders carry `data-pagefind-ignore="all"`, so unwritten lessons are never presented as content. The Cmd-K palette loads `/search/quick-links.json` (routes, stages, all planned lesson titles) on first open instead of embedding links in every page.
- Owner after Phase 1: discover.
