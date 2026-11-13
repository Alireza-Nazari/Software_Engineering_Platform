# Verification — 2026-11-13

Environment: macOS arm64, Node 26.8.1, npm 11.19.0, React/React DOM
19.3.1, TypeScript 6.0.3, Vite 8.3.7, Playwright 1.65.0.
The lesson remains a draft because browser verification is incomplete.

## Executed checks

- `npm install`: succeeded after an initial registry timeout. The final run reported
  “up to date, audited 27 packages in 3s” and zero vulnerabilities. Added the
  resulting package lock. These installation/audit numbers are observations, not
  guarantees for another installation.
- `npm run dev`: started on port 5174; an HTTP request returned the example HTML.
- `npm run build`: passed TypeScript checking and built a separate report chunk.
  All three TSX fences exactly match their corresponding source files. The build
  also includes the HTML entry and `src/main.tsx`.
- `npm run preview`: started on port 4173; an HTTP request returned the built HTML.
- `npx playwright install chromium`: exited 0 with no output when using the cached
  Chromium in a writable cache (`PLAYWRIGHT_BROWSERS_PATH=/tmp/suspense-browsers`).
  The default browser cache was not writable in this sandbox.
- `npm run test:browser`: its type-check/build stages passed. Chromium launch
  failed before any browser assertions ran; see the limitation below.
- The lesson's runnable TypeScript cell passed the repository code verifier with
  its existing three-line output. The quiz program printed `saved` then `load`,
  matching its correct answer.
- The MDX body compiled successfully with the installed MDX compiler.
- `node scripts/lint-content.mjs suspense-and-lazy-loading`: one lesson,
  zero errors and zero warnings.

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

Chromium aborts during macOS Mach-port registration with `Permission denied`.
This is a sandbox launch restriction, not an application failure. The single
remaining `RUN-OUTSIDE` marker reruns the browser test. Deferred requests, pending
fallbacks, interactive shell controls, input preservation/reset, failed imports,
and reload recovery have not been verified in a browser during this pass.

The lesson's visual appearance at desktop/mobile widths, light/dark themes,
Mermaid rendering, and Stepper interactions also remain unverified. A Node-only
Mermaid parse could check the sequence diagram, but flowchart parsing needed a
browser DOM sanitizer. The course development command was attempted in a scratch
copy to keep generated files outside the working repository; it timed out before
startup. It is not retained as a `RUN-OUTSIDE` command because that result does not
establish a sandbox prohibition on the server command.
