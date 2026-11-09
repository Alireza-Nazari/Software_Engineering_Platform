# ADR-0001: Astro static output with MDX content and React islands

- Status: accepted (2026-11-10)
- Context: The product is content-first (about 700 lessons), must work fully offline from a static folder, and needs rich interactivity in places (runners, quizzes, explorers). SPEC Part 13 names Astro.
- Decision: Astro 7.4 with `output: 'static'`, `trailingSlash: 'always'`, `build.format: 'directory'`; MDX via `@astrojs/mdx` 8; React 19 islands via `@astrojs/react` 7. Pages ship zero JavaScript unless they contain an island. Islands hydrate `client:visible` (content widgets) or `client:idle` (shell widgets).
- Consequences: every route is a plain HTML file usable from the offline zip; interactivity is opt-in per component; build time stays low (about 4 s for 830 pages). Islands must receive serializable props, so build-time data (plan, Markdown) is pre-rendered by `.astro` wrappers.
