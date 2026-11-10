# Integration notes — runners

Changes to files the runners team does not own, for the integrator to apply after the merge.

## 1. `package.json` (shared)

Add the code verifier to the scripts and to the `verify` chain:

```json
"verify:code": "node scripts/verify-code.mjs",
"verify": "npm run lint:content && npm run coverage && npm run verify:code && npm run check && npm test && npm run build"
```

No new dependency is required. Wanted later (see `docs/decisions/runners-001-editor.md`):
`codemirror`, `@codemirror/lang-python`, `@codemirror/lang-sql`, `@codemirror/lang-javascript`
(to replace the textarea editor behind the same props), and `@types/sql.js` (then delete the
`sql.js` block in `tests/unit/runners/env.d.ts`).

## 2. CI (`.github/**`, owner: offline)

`scripts/verify-code.mjs` needs CPython, ideally the same minor version as Pyodide's interpreter
(Pyodide 314.0.7 = Python 3.14.2). In GitHub Actions: `actions/setup-python` with
`python-version: '3.14'` before `npm run verify:code`. The script finds `$PYTHON`, then
`uv python find 3.14`, then `python3.14`, then `python3`, and warns on a minor-version mismatch.
`tests/unit/runners/harness.test.ts` runs a Pyodide-vs-CPython parity check that is skipped when
no CPython 3.14 is found.

## 3. `.gitignore` (shared)

- `node_modules` without the trailing slash: worktrees that symlink `node_modules` otherwise
  stage the symlink (it happened once on this branch and was removed in the next commit).
- `__pycache__/` (verify-code runs Python with `-B`, but a manual `python` import of
  `src/lib/runners/harness.py` creates one).

## 4. Offline / service worker (owner: offline)

- Precache `seeds/**` (`*.sql` and `seeds/python/*.py`, about 15 KB) together with `runtimes/**`,
  and the worker chunks `_astro/python.worker-*.js` and `_astro/ts.worker-*.js` (emitted by
  Vite; they are requested only when a cell runs).
- Optional but valuable: serve pages with `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp` (the service worker can add them to its
  responses, the "coi-serviceworker" pattern; everything is same-origin, so nothing breaks).
  With cross-origin isolation the runners switch automatically to truly interactive `input()`
  and in-place `KeyboardInterrupt` for Stop/timeouts instead of replay and worker restart.
  Covered by the e2e test "cross-origin isolated mode" in `tests/e2e/runners/runners.spec.ts`.

## 5. Content contract (owner: foundation: `src/contracts/mdx.ts`, remark plugin, `content/README.md`)

- New fence meta understood by `scripts/verify-code.mjs`: `stdin="Ada\n36"` — lines fed to
  `input()` when verifying (`\n` separates lines). Proposed additive prop
  `RunnableCellProps.stdin?: string` and passing it through `remark-runnable-cells.mjs`, so the
  browser cell could pre-fill the same lines (today the browser cell asks the learner).
- Document for authors in `content/README.md`:
  - ```` ```sql run setup="shop" ```` runs against `public/seeds/shop.sql`; seeds: `shop`,
    `school`, `company`, `bank` (catalog: `src/lib/runners/seeds.ts`). The ```` ```output ````
    of a SQL cell is the text table produced by `formatSqlResults` (columns padded, ` | `
    separators, `-+-` rule, `NULL`, one blank line between result sets), and verify-code checks
    it with Python's sqlite3.
  - ```` ```python run setup="sample_data" ```` runs `public/seeds/python/sample_data.py` first
    (its names are available directly; it is also importable).
  - ```` ```ts run ```` blocks are verified with Node + Sucrase; output follows Node's
    `console.log` formatting for common values.
  - Tracebacks in expected output show only learner frames, with the cell's `title` as file
    name (default `main.py`), exactly as `npm run verify:code` prints them.
  - Unseeded `set` printing of strings varies between runs (hash randomization): use `nocheck`
    or sort.
- `docs/CONTRACTS.md` §1: add `public/seeds/**` and `src/lib/runners/**` to the runners row.

## 6. Review team (`src/components/review/Exercises.tsx`)

The worker runtime can replace the main-thread exercise runner (no frozen page on infinite
loops, 10 s limit, pytest-style messages with values, parametrize):

```ts
import { getPythonRuntime } from '../../lib/runners/python';
const r = await getPythonRuntime(runtimeBase).run({
  files: [{ name: 'solution.py', content: learnerCode }],
  entry: 'solution.py', mode: 'test', tests: ex.tests, timeoutMs: 10_000,
});
// r.status: 'ok' | 'error' (code did not import) | 'timeout' | 'unavailable'
// r.tests: { name, passed, skipped?, message?, output?, duration_ms? }[]
```

`scripts/verify-code.mjs` already runs every Python exercise's `tests` against its `solution`
(and warns when a debugging exercise's buggy `starter` passes every test).

## 7. Dev server in worktrees (owner: foundation, `astro.config.mjs`)

`astro dev` in a git worktree whose `node_modules` is a symlink to the main checkout answers
403 for `/@fs/.../node_modules/...` (Vite `server.fs.allow`), so no island hydrates in dev.
Production builds and `astro preview` are unaffected. Adding
`vite.server.fs.allow: [searchForWorkspaceRoot(process.cwd()), '..']`-style config, or simply
running dev from the main checkout, avoids it.
