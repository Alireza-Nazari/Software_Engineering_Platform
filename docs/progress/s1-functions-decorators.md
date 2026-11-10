# Progress: s1-functions-decorators (content team)

Scope: Stage 1 modules `functions` (1.05.01–1.05.09) and `decorators` (1.07.01–1.07.06), 15 lessons,
written in plan order to the golden-lesson standard (docs/golden-lesson.md).

## How each lesson was verified

- Every ` ```python run ` cell was executed with CPython 3.13.1 (`python3 -I`) and its `output`
  block was pasted from that run; then re-run in Pyodide (CPython 3.14.2, from node_modules/pyodide)
  and compared: identical for every committed lesson.
- Every cell was type-checked with `mypy --strict` (mypy 2.4.1); cells that deliberately contain
  the error they teach say so in the lesson text.
- Exercises with tests: `solution + tests` pass; for `debugging` exercises the `starter` fails.
- Quiz `output` questions: the option marked correct equals the real stdout.
- Tool output quoted in lessons (mypy, Ruff 0.17.4, `dis`) comes from runs on demo files.
- Reference URLs and anchors were fetched (HTTP 200, anchor id present) on 2026-11-10.
- `node scripts/lint-content.mjs 1-python/functions`: 0 errors, 0 warnings; `npx astro build` green.

## Status

| Code | Lesson | Status |
|---|---|---|
| 1.05.01 | defining-functions | complete |
| 1.05.02 | arguments | complete |
| 1.05.03 | default-values | complete |
| 1.05.04 | keyword-and-positional-only | complete |
| 1.05.05 | function-annotations | complete |
| 1.05.06 | first-class-functions | complete |
| 1.05.07 | lambda | complete |
| 1.05.08 | recursion | not started |
| 1.05.09 | memoization | not started |
| 1.07.01–06 | decorators module | not started |
