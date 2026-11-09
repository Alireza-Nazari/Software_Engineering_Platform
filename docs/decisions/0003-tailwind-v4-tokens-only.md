# ADR-0003: Tailwind CSS v4 restricted to design tokens

- Status: accepted
- Decision: Tailwind 4.3 through `@tailwindcss/vite`. `@theme inline` resets the default palette (`--color-*: initial`) and maps utilities to CSS variables from `src/styles/tokens.css`. Dark mode is the `data-theme` attribute (`@custom-variant dark`). Shared component classes live in `src/styles/components.css`.
- Consequences: teams cannot reach for an ad-hoc color by accident; light/dark switching is pure CSS; tokens are tested for WCAG contrast and color-vision distinctness.
