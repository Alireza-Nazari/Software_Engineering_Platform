# runners-002 — Worker runtimes, one shared Python harness, replayed input

Status: accepted.

## Decisions

1. **Python runs in one lazily created module worker per page** (`src/workers/python.worker.ts`),
   loading Pyodide from `${BASE_URL}runtimes/pyodide/` on the first Run only. Runs are
   serialized. Learner code never runs on the main thread, so the page never freezes.

2. **One harness, two hosts.** `src/lib/runners/harness.py` (stdlib only) is loaded into Pyodide
   by the worker (`?raw` import) and executed by real CPython in `scripts/verify-code.mjs`. It
   writes the project files to a work directory, applies `seed` (`random.seed`, int when numeric)
   and the `setup` prelude, runs the entry file as `__main__` (or collects `test_*` in test
   mode), formats tracebacks restricted to learner frames (with source lines and carets via
   `linecache`), cleans learner modules out of `sys.modules` after each run, and provides a
   pytest shim (`raises`, `approx`, `fail`, `skip`, `mark.parametrize`) when pytest is absent.
   Because both hosts share it, the expected output verified at build time is exactly what the
   browser prints; `tests/unit/runners/harness.test.ts` checks Pyodide and CPython 3.14 print
   identical bytes.

3. **Timeouts and Stop.** When the page is cross-origin isolated (`SharedArrayBuffer`), the
   client passes Pyodide an interrupt buffer: Stop and the time limit raise `KeyboardInterrupt`
   in place and the warm runtime is kept (1.5 s grace, then terminate). Otherwise (the normal
   case on static hosting), the worker is terminated and recreated lazily (Pyodide reloads from
   the HTTP cache, about a second). Limits: 10 s in lesson cells, 30 s in the playground,
   5 s / 10 s for SQL and TypeScript. Waiting for input never counts toward the limit.

4. **input().** Cross-origin isolated: the worker blocks on `Atomics.wait` and the learner types
   into an inline prompt (true interactive input). Not isolated: when stdin runs out the harness
   raises a `BaseException` subclass (not catchable by `except Exception`), the UI asks for the
   line and re-runs the program with all lines typed so far. Deterministic programs look exactly
   like an interactive session; programs with unseeded randomness or timing print different
   values on the replay (documented limitation). Typed lines are echoed in the console in a
   distinct style and never take part in the expected-output comparison.

5. **Output streaming.** Writes are posted immediately at a human pace; only bursts (over 64
   writes per 50 ms) are coalesced to one message per 16 ms / 8 KB. Output is capped at
   1,000,000 characters per run. The UI batches state updates per animation frame.

6. **SQL** runs in sql.js inside a classic Blob worker (`importScripts` of the self-hosted
   `sql-wasm.js`), statement by statement, on a fresh in-memory database seeded from
   `public/seeds/<id>.sql` (SQL text, readable and diffable). **TypeScript** is transpiled by
   Sucrase inside a fresh module worker per run; console output is formatted like Node's
   `util.inspect` (`src/lib/runners/inspect.ts`), realm-independent so verify-code can reuse it
   in a `vm` context.

7. **Comparison**: stdout and stderr interleaved as printed; trailing whitespace per line and
   trailing blank lines are ignored. Edited cells are not compared with the original expected
   output. SQL output text = `formatSqlResults` (mirrored in Python inside verify-code, including
   JavaScript number formatting of integral floats).
