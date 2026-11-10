# Progress — runners

## Session 1 (2026-11-10)

Done and verified in this session (commands below were run):

- **Python runtime** (`src/lib/runners/python.ts`, `src/workers/python.worker.ts`): Pyodide in a
  module Web Worker, loaded lazily from the self-hosted `/runtimes/pyodide/`; streaming
  stdout/stderr; `input()` (interactive with SharedArrayBuffer, replay otherwise); timeouts and
  Stop (interrupt buffer when cross-origin isolated, else terminate + restart); output cap.
- **Shared harness** `src/lib/runners/harness.py` for browser and CPython: learner-only
  tracebacks with carets, seed, setup prelude, multi-file projects, module cleanup, pytest-style
  `test_*` runner with assertion introspection, pytest shim (raises/approx/fail/skip/parametrize).
- **SQL** (`src/lib/runners/sql.ts`): sql.js in a Blob worker, seeds `shop`, `school`,
  `company`, `bank` in `public/seeds/`, statement-by-statement results, timeout.
- **TypeScript** (`src/lib/runners/ts.ts`, `src/workers/ts.worker.ts`): Sucrase in a fresh worker
  per run, Node-like console formatting, timers awaited, timeout.
- **RunnableCell** replaced in place: Run/Stop, Edit in place with Reset, error-line marking,
  friendly error explanations (`src/lib/runners/errors.ts`), expected-vs-actual badge with line
  diff, SQL result tables, input prompt, open in playground, buttons disabled until hydrated,
  live-region summary.
- **Playground** `/playground/`: projects (folders) of multiple files saved in IndexedDB
  (`playgroundFiles`, soft delete, memory fallback), Python multi-file imports, Run tests,
  Input tab, SQL database picker (`-- seed: <id>` line), TypeScript, examples, download file /
  project `.zip` (fflate), Ctrl/Cmd+Enter, Ctrl/Cmd+S, `#open=` hand-off from cells.
- **Editor**: textarea + highlighted mirror (CodeMirror not installed; ADR runners-001).
- **scripts/verify-code.mjs**: extracts runnable Python/SQL/TS blocks (fences and
  `<RunnableCell>` literals) and their output blocks, runs them with CPython 3.14 / sqlite3 /
  Node in parallel batches with per-block time limits, diffs mismatches; also runs exercise
  tests against solutions and checks debugging starters fail.
- **Command palette**: `src/registry/commands/runners.ts` (new Python scratch file, new SQL query).

Checks run at the end of the session (in the worktree):

- `npx astro check`: 0 errors, 0 warnings (1 hint in foundation's Stepper.astro).
- `npx vitest run`: 12 files, 99 tests passed (runners: 5 files; includes Pyodide-in-Node
  harness tests and a Pyodide vs CPython 3.14.6 parity check).
- `npx astro build`: 829 pages, worker chunks emitted.
- `node scripts/verify-code.mjs --fixtures`: 4 files, 20 blocks run, 20 passed (the golden lesson
  `mutability-and-aliasing` and the fixture lesson).
- `E2E_PORT=4418 E2E_CHANNEL=chrome npx playwright test tests/e2e/runners`: 20 passed
  (desktop + mobile; repeat-each=2 passed 40/40 before the isolated-mode test was added),
  including "a Python cell runs offline from the self-hosted runtime" (all non-origin requests
  blocked and none attempted; then network fully off with the warm runtime).
- Screenshots checked at 1440 and 390 px in light and dark (cell, error state, playground).

Known limitations / not done:

- Replay-based `input()` re-runs the program; unseeded randomness differs on replay. True
  interactive input needs COOP/COEP (integration note for the offline team).
- The last <16 ms of a very fast print burst followed by a silent infinite loop may not appear
  before Stop (the worker cannot run timers while learner code runs).
- No CodeMirror features (autocomplete, folding, search).
- The fully offline (service worker) variant of the e2e test belongs with the offline team's
  service worker; this suite verifies no cross-origin request is made.
