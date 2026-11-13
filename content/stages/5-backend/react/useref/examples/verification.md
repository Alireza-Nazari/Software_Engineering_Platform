# Verification — 2026-11-13

Scope: `s5/react/useref`. Only this lesson folder was edited. The plan specifies
25 minutes and syllabus item S5-M09-I080 (`useRef`). The final linter counts
2,528 prose words, about 101 words per planned minute, including callouts.

## Executed checks

- Ran the exact shell block in `index.mdx`, including the silent `npm ci` command.
  Its complete stdout matches the published output; stderr is empty and exit status is 0.
  The local lockfile pins JSDOM and its dependencies. The temporary npm cache avoids
  the sandbox's restriction on writing the user's default cache.
- `node content/stages/5-backend/react/useref/examples/check.mjs`: passed the
  standalone TypeScript cell, quiz output snippet, five React lab transcripts,
  and the lab behavior assertions. Strict TypeScript checking passed 11 sources.
- `repair-total`: solution passed all 3 tests; starter failed all 3 assertions.
- `focus-after-render`: solution passed all 4 tests; starter failed 3 behavior
  assertions and passed the label assertion. Both starters fail their test suites.
- Ran both exercise prompts' `--exercise ID --file PATH` commands with temporary
  files containing each solution and starter. Solutions exited 0; starters exited 1
  on the expected assertions. Temporary files were removed.
- The three exercises without executable tests were reviewed against their model
  answers. The ledger trace, remount reset, and reminder-instance behavior also have
  executable coverage in the checker.
- `node content/stages/5-backend/react/useref/examples/check.mjs --bundle-check`:
  the browser bundle passed in JSDOM. This does not establish Chrome behavior.
- Separately ran the reminder with native JSDOM timers, without the checker's fake
  clock: repeated Schedule followed by Cancel matched its transcript; completion
  displayed Ready; unmount prevented the pending callback from running.
- `node scripts/verify-code.mjs content/stages/5-backend/react/useref --verbose`:
  1 runnable block passed, 0 failed or skipped. React labs and TypeScript exercises
  use the companion checker because the repository verifier does not cover them.
- Compiled the MDX body and parsed all three Mermaid fences successfully.
- `node scripts/lint-content.mjs`: 382 lessons, 0 errors; 18 unrelated warnings.
  The lesson-specific run reports 0 errors and 0 warnings.

Installed versions: Node 26.8.1, React and React DOM 19.3.1, JSDOM 27.2.0,
TypeScript 6.0.3, Sucrase 3.35.1, Playwright 1.65.0, Rolldown 1.2.18.

## Claims and links

All five front-matter reference pages returned HTTP 200. Their titles, listed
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

`node content/stages/5-backend/react/useref/examples/check.mjs --browser` was
attempted. Installed Chrome aborted at launch in the sandbox; Playwright reported
permission errors and SIGABRT. The lesson retains exactly one RUN-OUTSIDE marker
for this command. Real-browser checks and the 1440 px / 390 px light/dark visual
review remain pending, so the lesson remains draft. Screen-reader announcements
were checked against the documentation, not tested with assistive technology.
