# Verification — 2026-11-13

Environment: macOS arm64, Node 26.8.1, npm 11.19.0, React/React DOM
19.3.1, TypeScript 6.0.3, Vite 8.3.7, Playwright 1.65.0.

## Executed checks

- `npm ci` (fresh, no `node_modules`): added 26 packages, audited 27, zero
  vulnerabilities. Dev server on the default port 5173 with a cold cache printed a
  clean banner; preview on 4173; both returned HTTP 200.
- `npm run build`: TypeScript check and Vite build passed. Output: `index-*.js`,
  `ReportPanel-*.js`, `QuarterlyPanel-*.js`. The built `index-*.js` contains the
  `import()` calls, Vite's preload helper with `vite:preloadError`, and React's
  `lazy` with `_status` -1/0/1/2 (excerpts in the lesson were copied from it).
- `npm run test:browser` was run outside the sandbox (Chromium 1.65.0). All PASS:
  four viewport/scheme runs (deferred load, pending status text, shell clicks, note
  retention, reopen resets notes with one request), failed-import error boundary and
  reload recovery, stale-chunk 404 with Try again (second request, still failing),
  `vite:preloadError` event, recovery once reachable, hover preload (one shared
  request) and transition (old report stays, no fallback).
- Ad hoc: resetting only the error boundary (same lazy type) after an aborted
  request gave one request in total and the alert stayed. Not kept as a test.
- The MDX body compiled; `node scripts/lint-content.mjs suspense-and-lazy-loading`
  passed (see the revision commit).

For each coding exercise, the YAML implementation and complete tests were combined
in a temporary `.mts` file. Both variants type-checked under strict TypeScript,
then ran with Node. The tests printed in each prompt match its `tests` field.

| Exercise | Solution | Starter |
| --- | --- | --- |
| `fix-named-export` | Exit 0: `adapter tests passed` | Exit 1: `Preserve the component under default` |
| `share-loader-promise` | Exit 0: `shared-loader tests passed` | Exit 1: `Pending calls must share one load` |

The other three exercises have written model answers, not executable starters or
test suites. Their answers and the dashboard rubric were reviewed against the
lesson and sources below.

## Technical and reference review

All five front-matter URLs were opened and their cited sections checked. Their
`verified: true` values remain accurate. Browser execution is tracked separately.

- [React lazy](https://react.dev/reference/react/lazy): first-render trigger,
  loader caching, required default component, rejection, and stable declarations.
- [React Suspense](https://react.dev/reference/react/Suspense): replacement scope,
  nested boundaries, ordinary Effect requests, first-mount state, and transitions.
- [React Component](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary):
  class implementation, rendering failures, and event-handler limitations.
- [MDN import()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import):
  Promise result, exported properties, and module caching. Corrected the lesson
  to say `default` exists only when the module provides that export.
- [Vite Getting Started](https://vite.dev/guide/): development and build scripts.
  [Vite build guidance](https://vite.dev/guide/build#load-error-handling) also
  confirms the deleted-chunk deployment failure described in the deeper dive.
- Additional checks: [React state preservation](https://react.dev/learn/preserving-and-resetting-state),
  [ARIA status](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role),
  and [aria-expanded](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-expanded).
- Offline/license metadata checked against the
  [React documentation license](https://github.com/reactjs/react.dev/blob/main/LICENSE-DOCS.md),
  [MDN licensing page](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Attrib_copyright_license),
  and [Vite license](https://github.com/vitejs/vite/blob/main/LICENSE).

The plan still specifies 30 minutes. Prose excludes front matter, fenced code,
terminal transcripts, and MDX tags; approximately 2,890 words give 96 words per
minute. The lesson keeps all required sections and its existing diagram types.

## Remaining verification

Visual appearance at desktop/mobile widths (beyond the no-horizontal-scroll test),
Mermaid rendering of the new figures and Stepper pictures, and real screen-reader
announcements have not been checked by a person. The `role="status"` text changes
are asserted by the browser test, not heard.
