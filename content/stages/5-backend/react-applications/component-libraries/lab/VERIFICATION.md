# Verification record — November 13, 2026

Environment: macOS arm64, Node 26.8.1, npm 11.19.0, TypeScript 6.0.3.
Only this lesson folder was edited. The planned duration remains 30 minutes.

## Executed checks

- `npm ci --no-audit --no-fund` succeeded: 111 packages installed. A temporary npm
  cache under `/private/tmp` kept cache writes inside the allowed filesystem.
  Earlier download and executable failures cleared on retry. npm also printed an
  install-script review notice; the lesson labels its install output as a summary.
- `npm run dev` served the HTML and JavaScript over HTTP with status 200.
  Selecting the lab's own TypeScript configuration removed warnings caused by
  discovering unrelated ancestor configurations. The server was stopped afterward.
- `npm ls react react-dom @radix-ui/react-dialog @mui/material --depth=0` matched
  the pinned versions and the transcript in the lesson.
- `node verify.mjs` passed. The TypeScript cell printed `outlined` and
  `destructive`; the quiz printed `0`. All three printed TSX blocks matched the
  files used in the compiled browser bundle. Both examples rendered their initial
  HTML with React on Node.
- Both coding solutions passed their appended tests. The forwarding starter failed
  with `Callback was lost`; the state starter failed with `Open changed plan`.
  The verifier requires those failures, so a syntax error cannot satisfy this check.
  The submission CLI was also tested with both solutions and both starters, from
  both the lesson directory and the lab directory. The other four exercises have
  written answers or a rubric, rather than executable starters and tests.
- From the repository root,
  `node_modules/.bin/tsc -p content/stages/5-backend/react-applications/component-libraries/lab/tsconfig.json`
  passed without diagnostics. The lesson compiled with `@mdx-js/mdx`.
- `node scripts/lint-content.mjs component-libraries` reported zero errors and
  zero warnings. The main prose is approximately 3,060 words, or 102 words per
  planned minute. All four planned syllabus items remain covered.

## Reference and claim review

All five front-matter reference pages were opened, and their named sections were
present. They retain `verified: true`. Their living documentation can change after
this check; the runnable lab keeps exact package versions in its lockfile.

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

## Remaining verification

`node verify.mjs --browser` reached Chromium launch, where macOS denied
`bootstrap_check_in` for Chromium's MachPortRendezvousServer. The lesson therefore
retains one RUN-OUTSIDE marker for this exact browser check. Keyboard interactions,
screen-reader behavior, screenshots, and visual review at both widths and color
schemes remain unverified. Initial server rendering is not evidence of those checks.

Mermaid parsing in plain Node also lacked the browser DOM required by DOMPurify.
The four diagrams still need browser rendering and visual review. No successful
browser output or diagram-rendering result is claimed. The lesson remains draft.
Offline redistribution permission for the linked documentation was not verified;
all references conservatively retain `offline: false`.
