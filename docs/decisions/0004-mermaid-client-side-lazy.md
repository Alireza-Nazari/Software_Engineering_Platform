# ADR-0004: Mermaid rendered client-side, lazily, from the local package

- Status: accepted
- Context: Build-time Mermaid → SVG needs a headless browser (Mermaid requires a DOM with layout). That would make every build and every CI run depend on a Chromium download and add minutes per hundred diagrams. SPEC Part 13 allows either approach.
- Decision: `<Mermaid>` (and ```mermaid fences) render in the browser from the bundled `mermaid` 12.3 package: loaded with a dynamic `import()` only when a diagram is within 400 px of the viewport, themed from design tokens (hex values only), re-rendered on `sea:prefs-change`, rendered before printing. Without JavaScript the diagram source is shown.
- Consequences: no network access ever (the package is bundled into `/_astro/` chunks and precached by the service worker); first diagram costs one lazy chunk load; diagrams are not in the static HTML, so captions and alt text carry the meaning for search and screen readers (the linter requires `alt`). Revisit if a pure-JS layout renderer becomes available.
