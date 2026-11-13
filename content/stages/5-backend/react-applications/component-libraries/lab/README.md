# Component libraries laboratory

From this directory, run `npm ci --no-audit --no-fund` and `npm run dev`, then open
<http://127.0.0.1:4178/>. Stop with Control-C. The lockfile pins the dependency graph.
The server builds `bundle.js` locally; no remote runtime is needed after installation.

`SourceButton.tsx` is an original native button wrapper demonstrating local source
ownership. It is not generated shadcn/ui code. The lesson links to shadcn's actual
Radix-based installation instructions and explains how local wrappers are maintained.

From an SE Academy checkout, run:

```sh
node verify.mjs
```

This uses the checkout's js-yaml and sucrase dependencies to verify the runnable
TypeScript cell, quiz output, reference solutions, and failing starters. It checks
that each printed TSX example matches the executed file, bundles the browser
examples, and renders their initial HTML on Node. Starter failures must match the
intended assertion; syntax errors do not count as successful verification.

Save a coding-exercise answer as `answer.ts` in this directory. Run the command
whose exercise ID matches your answer:

```sh
node verify.mjs --exercise repair-forwarding answer.ts
node verify.mjs --exercise implement-dialog-state answer.ts
```

For browser checks, the Academy checkout must also have its Playwright browser
installed. Run:

```sh
node verify.mjs --browser
```

This checks both implementations at 1440 px and 390 px in light and dark browser
color schemes. It tests naming, keyboard activation, initial focus, Tab containment,
Cancel, Confirm, Escape, focus return, and page overflow. MUI uses its default light
palette here; browser color-scheme emulation does not change a MUI theme automatically.

Verified on November 13, 2026: dependency installation, the local HTTP server,
TypeScript checking, both exercise CLI paths, the code cell, quiz output, bundle,
and initial React renders all passed.

Browser verification is pending: macOS sandbox restrictions denied Chromium’s
MachPortRendezvousServer registration. No successful browser output has been recorded in the
lesson. The front matter remains `status: draft` pending browser and lesson-page
visual review. Verification profile files are created in `../.verify/`.
