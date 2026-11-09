# Integration notes — foundation

Changes the integrator should apply after the parallel phase:

1. **Fonts (ADR-0006).** Add `@fontsource-variable/inter`, `@fontsource/source-serif-4` and
   `@fontsource-variable/jetbrains-mono` (all OFL) and prepend them to `--font-ui`,
   `--font-serif`, `--font-code` in `src/styles/tokens.css`; import them in `BaseLayout.astro`.
2. **@types/node.** Add `@types/node` as a devDependency, add `"node"` to `compilerOptions.types`
   and delete `src/types/node-shim.d.ts`.
3. **Playwright browsers.** `@playwright/test` 1.65 expects chromium build 1254, which is not in
   the local cache. Locally the suite runs with `E2E_CHANNEL=chrome` (installed Google Chrome).
   CI must run `npx playwright install --with-deps chromium`.
4. **Vite warning `INEFFECTIVE_DYNAMIC_IMPORT`** for explorers is emitted by the server build
   only (the registry reads `meta` eagerly at build time). Client chunks are still split per
   explorer (verified: `dist/_astro/_sample.*.js`). If it becomes noisy, move `meta` into a
   sibling `meta.ts` per explorer and glob that instead.
