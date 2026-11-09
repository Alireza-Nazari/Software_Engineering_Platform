# ADR-0005: Shiki at build time with dual themes

- Status: accepted
- Decision: Shiki (via Astro) with `themes: { light: github-light-default, dark: github-dark-default }` and `defaultColor: false`; CSS picks `--shiki-light` or `--shiki-dark` from `data-theme`. A transformer (`src/lib/markdown/shiki-code-chrome.mjs`) adds header, language label or file title, Copy, line highlights, diff and line numbers.
- Consequences: zero highlighting JavaScript at runtime; theme switch is instant.
