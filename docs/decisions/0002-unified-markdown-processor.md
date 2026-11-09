# ADR-0002: unified() markdown processor and custom remark plugins

- Status: accepted
- Context: Astro 7 defaults to the Sätteri processor, which does not run remark/rehype plugins. We need plugins for runnable cells, Mermaid fences and the lesson template.
- Decision: `markdown.processor: unified({ remarkPlugins, rehypePlugins })` from `@astrojs/markdown-remark` 7.3. Plugins (src/lib/markdown/): `remark-runnable-cells` (```python run + ```output → `<RunnableCell>`), `remark-mermaid` (```mermaid → `<Mermaid>`), `remark-lesson-template` (inserts `<Objectives />` after "Why this matters"), `rehype-external-links`. A Shiki transformer adds code chrome. Data-file Markdown (quiz, exercises) is rendered with `createMarkdownProcessor` using the same Shiki config (src/lib/markdown/render.ts).
- Consequences: MDX gets the plugins through `extendMarkdownConfig`; verified by the fixture lesson build and unit tests (tests/unit/foundation/markdown.test.ts).
