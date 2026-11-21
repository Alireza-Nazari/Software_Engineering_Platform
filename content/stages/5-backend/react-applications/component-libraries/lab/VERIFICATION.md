# Verification record — November 21, 2026

Environment for the current Node checks: macOS arm64, Node 26.8.1, npm 11.19.0,
TypeScript 6.0.3. The lab still uses its original pinned package graph.

## Previously executed checks — November 13, 2026

- `npm ci --no-audit --no-fund` installed 111 packages.
- `npm run dev` served the HTML and JavaScript over HTTP with status 200.
- `npm ls react react-dom @radix-ui/react-dialog @mui/material --depth=0` matched
  the lesson's pinned versions. The printed checkout path is now shortened.
- Both exercise submission CLI paths were tested with solutions and starters,
  from the lesson directory and the lab directory. The forwarding starter failed
  with `Callback was lost`; the state starter failed with `Open changed plan`.

## Current code and content checks — November 21, 2026

- `node lab/verify.mjs` verifies the runnable TypeScript cell, quiz output,
  exercise solutions and intended starter failures, and all three complete TSX
  examples against their lab files. It also builds the browser bundle and renders
  the initial React HTML for both libraries. All ten checks passed.
- The lab's TypeScript configuration passed `tsc -p` without diagnostics.
- The lesson compiled with `@mdx-js/mdx`, GFM tables, and the repository's remark
  plugins. All four Mermaid definitions parsed with a jsdom document available.
  This checks syntax, not rendered layout.
- The two static DOM excerpts resolved the expected dialog name and description
  through their ARIA IDs. The introductory sketch compiled as TSX inside a
  component. All four structured diagram guides and five Stepper panels were
  checked. Front matter is byte-identical to the previous revision.
- `node scripts/lint-content.mjs component-libraries` reported zero errors and
  zero warnings.

## Recorded browser interaction run — November 21, 2026

The successful Chromium run supplied with the fix request used
`node lab/verify.mjs --browser`. After the ten code-check lines it printed:

```text
Radix example: 1440px light: naming, focus, Cancel, Confirm, Escape PASS
MUI example: 1440px light: naming, focus, Cancel, Confirm, Escape PASS
Radix example: 1440px dark: naming, focus, Cancel, Confirm, Escape PASS
MUI example: 1440px dark: naming, focus, Cancel, Confirm, Escape PASS
Radix example: 390px light: naming, focus, Cancel, Confirm, Escape PASS
MUI example: 390px light: naming, focus, Cancel, Confirm, Escape PASS
Radix example: 390px dark: naming, focus, Cancel, Confirm, Escape PASS
MUI example: 390px dark: naming, focus, Cancel, Confirm, Escape PASS
```

Each line covers the accessible name, Enter activation, initial focus on Cancel,
four Tab/Shift+Tab moves contained in the dialog, Cancel preserving `No change`,
Confirm selecting the team plan, Escape closing with focus returned to the
trigger, and no horizontal page overflow at the end. MUI keeps its default light
palette during dark browser color-scheme emulation.

The supplied open-dialog DOM and closed/open/Escape trace are reflected in the
lesson. The intermediate request panels explain React's pending update; they do
not claim extra browser observations. Installed Radix and MUI source was checked
for FocusScope, DismissableLayer, Portal, hideOthers, RemoveScroll, Modal,
FocusTrap, ModalManager, and Backdrop behavior. The DOM excerpts retain only the
reported structure and attributes, with explicit omissions.

## Testing Library and axe checks

`npm view <package> version` returned these current versions on November 21,
2026:

| Package | Version |
|---|---|
| `@testing-library/react` | 16.3.3 |
| `@testing-library/user-event` | 14.6.13 |
| `@axe-core/playwright` | 4.14.0 |
| `vitest` | 5.1.1 |
| `jsdom` | 31.0.1 |

The packages were installed in a temporary directory outside the repository.
The unchanged `RadixDemo.tsx` and `SourceButton.tsx` were copied there, with React
and React DOM 19.3.1 and Radix Dialog 1.3.1. No lab dependencies were added.
The exact test and configuration printed in the lesson ran with
`npx --no-install vitest run --reporter=verbose`:

```text
 ✓ dialog.test.tsx > named dialog keeps keyboard focus inside and restores it after Escape 92ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
```

The test needed no focus patches or weakened assertions. It queries the dialog
by role and accessible name, checks Enter, initial focus, Tab/Shift+Tab
containment, Escape, focus return, and the unchanged result. jsdom does not
establish browser layout, contrast, or screen-reader announcements.

The printed `axe-check.mjs` ran from that temporary directory against the lab
server, using this checkout's `@playwright/test` and the temporary
`@axe-core/playwright` 4.14.0 in Chromium at 1440 px, light mode. Its first draft
failed with "Please use browser.newContext()"; the lesson now creates the page
from an explicit context. Result: Radix 0 violations and 0 rules needing manual
review; MUI 0 violations and 0 rules needing manual review. The scan is limited to
`[role="dialog"]` in the open state.

## Reference and claim review

The November 13 review opened all five front-matter reference pages and found
their named sections. They retain `verified: true`. Their living documentation
can change after that check; the runnable lab keeps exact package versions in
its lockfile.

| Claim group | Evidence |
|---|---|
| Editable component source and local imports | [shadcn introduction](https://ui.shadcn.com/docs), [Radix dialog variant](https://ui.shadcn.com/docs/components/radix/dialog) |
| Unstyled primitives; controlled and default state; portal destination; dialog naming and keyboard contract | [Radix introduction](https://www.radix-ui.com/primitives/docs/overview/introduction), [Dialog](https://www.radix-ui.com/primitives/docs/components/dialog) |
| Single-child composition, prop forwarding, and refs | [Radix composition](https://www.radix-ui.com/primitives/docs/guides/composition) |
| Styled dialog parts, closing requests, and theme context | [MUI Dialog](https://mui.com/material-ui/react-dialog/), [Dialog API](https://mui.com/material-ui/api/dialog/), [Theming](https://mui.com/material-ui/customization/theming/) |
| Customization and Emotion dependencies | [MUI customization](https://mui.com/material-ui/customization/how-to-customize/), [Installation](https://mui.com/material-ui/getting-started/installation/), installed package metadata |
| React parent relationships across portals; React 19 ref handling | [createPortal](https://react.dev/reference/react-dom/createPortal), [forwardRef](https://react.dev/reference/react/forwardRef) |
| Default button behavior | [MDN button reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button) |

The quiz, flashcards, glossary, and exercise answers were reviewed against the
same claims. Library-selection advice describes tradeoffs, not measured rankings.
The previous and next lesson links match entries in the curriculum plan; those
neighboring lessons have not been drafted in this checkout.

The new test-tool explanations were checked against the
[Testing Library keyboard API](https://testing-library.com/docs/user-event/keyboard/)
and [Playwright accessibility testing guide](https://playwright.dev/docs/accessibility-testing).
MUI's stable global and state classes were checked against its
[customization guide](https://mui.com/material-ui/customization/how-to-customize/).
Front-matter references were left unchanged.

## Remaining verification

- Test announcements and operation with a screen reader.
- Review the lesson page, Stepper, four diagrams, and lab visually at both widths
  and browser color schemes. Automated interaction checks do not replace this.

The lesson remains draft. Offline redistribution permission for linked
references was not verified; their metadata retains `offline: false`.
