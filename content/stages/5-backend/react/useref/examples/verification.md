# Verification — 2026-11-19

Scope: `s5/react/useref`. Only this lesson folder was edited. The plan specifies
25 minutes and syllabus item S5-M09-I080 (`useRef`). The final linter counts
3,010 prose words, about 120 words per planned minute, including callouts.

## Executed checks

- Ran `npm ci --prefix content/stages/5-backend/react/useref/examples`: exit 0,
  47 packages installed. The learner command has no extra flags. The test environment
  set `npm_config_cache=/tmp/se-academy-useref-npm-cache` to keep cache writes inside
  the sandbox's writable roots. Installation output is separate from the checker
  transcript because npm's progress, funding, and audit messages can vary.
- `node content/stages/5-backend/react/useref/examples/check.mjs`: passed the
  standalone TypeScript cell, quiz output snippet, five React lab transcripts,
  and the lab behavior assertions. Strict TypeScript checking passed 12 sources.
  A separate Node assertion compared its entire stdout against the published
  `In practice` output block: exact match, exit 0, no stderr.
- `repair-total`: solution passed all 3 tests; starter failed all 3 assertions.
- `focus-after-render`: solution passed all 4 tests; starter failed 3 behavior
  assertions and passed the label assertion. Both starters fail their test suites.
- `incidental-render`: the checker extracts and executes the exact TSX component
  from the new conceptual exercise. Add/Add/Refresh/Add/Refresh displays totals
  0/0/2/2/3 and revisions 0/0/1/1/2, confirming that unrelated state updates expose
  the accumulated ref writes. This source also passes strict TypeScript checking.
- The identity probe runs one mount and one update without Strict Mode, using the
  examples directory's module resolution (repository React 19.3.1 and local JSDOM
  27.2.0). It prints and compares the new `Ref identity` output block:
  `Object.is(firstRef, secondRef) === true`. It also verifies that a changed initial
  argument does not reset the ref, the DOM node is attached before layout Effects
  and Effects, and removal clears the DOM ref. Labs and exercises retain Strict Mode.
- Executed assertions for the exact module-storage table row, unflagged learner
  install command, removal of visible sandbox status, Performance and When not to
  bother paragraphs, all six exercises' increasing Bloom order, and required fields
  on the new analyze/conceptual exercise. `assign-storage` is now apply.
- `node content/stages/5-backend/react/useref/examples/check.mjs --bundle-check`:
  the browser bundle passed in JSDOM, including both new checks. This does not
  establish Chrome behavior.
- `node scripts/verify-code.mjs content/stages/5-backend/react/useref --verbose`:
  1 runnable block passed, 0 failed or skipped. React labs and TypeScript exercises
  use the companion checker because the repository verifier does not cover them.
- Compiled the MDX body with the repository's runnable-cell, Mermaid, and lesson
  template plugins. AST assertions confirmed each Mermaid diagram has a Figure
  caption/alt and a named guide slot with all four required labels. Separate
  assertions confirmed all three Stepper guides include the simplification note.
  All three diagrams parsed successfully with Mermaid.
- Removed fence captions to avoid nested Figures. Fence `alt` remains because
  `scripts/lib/content-lint.mjs` requires it and `Mermaid.astro` uses it for the
  diagram's accessible label; the outer Figure does not supply that label.
- `node scripts/lint-content.mjs`: 382 lessons, 0 errors; 18 unrelated warnings.
  `node scripts/lint-content.mjs 5-backend/react/useref --strict --json`:
  0 errors and 0 warnings, six exercises, exit 0.

Installed versions: Node 26.8.1, React and React DOM 19.3.1, JSDOM 27.2.0,
TypeScript 6.0.3, Sucrase 3.35.1, Playwright 1.65.0, Rolldown 1.2.18.

## Claims and links

The useRef and Manipulating the DOM with Refs pages were checked again on
2026-11-19. The installed React DOM 19.3.1 development source also confirms the
ordered linked Hook list, `mountRef` storing `{ current: initialValue }` in
`memoizedState`, and update `useRef` returning that slot's `memoizedState`.

The following broader reference audit was completed on 2026-11-13:
all five front-matter reference pages returned HTTP 200. Their titles, listed
sections, version labels, and license metadata were checked. The inline
`useRef#avoiding-recreating-the-ref-contents` anchor exists. All three internal
lesson links match routes in the curriculum plan.

| Claim group | Evidence checked |
| --- | --- |
| Stable ref identity, initialization, mutable contents, render restrictions, Strict Mode | [React useRef](https://react.dev/reference/react/useRef), plus lifecycle probes |
| Refs versus state, local variables, appropriate ref contents | [Referencing Values with Refs](https://react.dev/learn/referencing-values-with-refs), plus ledger and total tests |
| DOM attachment, removal, focus, commit timing, avoiding manual content changes | [Manipulating the DOM with Refs](https://react.dev/learn/manipulating-the-dom-with-refs), plus focus and lifecycle tests |
| Effect cleanup and mutable dependencies | [useEffect](https://react.dev/reference/react/useEffect), [Lifecycle of Reactive Effects](https://react.dev/learn/lifecycle-of-reactive-effects), plus reminder tests |
| Equal-state optimization and functional updates | [useState](https://react.dev/reference/react/useState) |
| Instance isolation and reset on a new mount | [Preserving and Resetting State](https://react.dev/learn/preserving-and-resetting-state), plus instance/remount tests |
| Numeric browser timer IDs, cancellation, delay limits; Node timer objects | [Window.setTimeout](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout), [Node timers](https://nodejs.org/api/timers.html#class-timeout), plus native timer checks |
| Optional chaining | [MDN optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining) |
| Form validation and accessible descriptions | [HTML form](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form), [required](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/required), [aria-describedby](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-describedby), [status role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role) |
| Documentation reuse metadata | [React documentation license](https://github.com/reactjs/react.dev/blob/main/LICENSE-DOCS.md), [MDN licensing](https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Attrib_copyright_license) |

The worker's lack of React imports/DOM access and the exercise UI's lack of
TypeScript grading were checked in `src/workers/ts.worker.ts` and
`src/lib/assessment/exercise.ts`. Ordinary object/closure claims are exercised by
the standalone cell and quiz code.

## Remaining limits

`node content/stages/5-backend/react/useref/examples/check.mjs --browser` was last
attempted on 2026-11-13. Installed Chrome aborted at launch in the sandbox; Playwright reported
permission errors and SIGABRT. The lesson retains exactly one RUN-OUTSIDE marker
for this command. Real-browser checks and the 1440 px / 390 px light/dark visual
review remain pending, so the lesson remains draft. Screen-reader announcements
were checked against the documentation, not tested with assistive technology.
