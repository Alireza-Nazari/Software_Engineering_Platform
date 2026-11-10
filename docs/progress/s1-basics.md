# Progress: s1-basics

Module `basics` of Stage 1 (22 lessons; 1.01.15 is the golden lesson, written earlier) plus the
Stage 1 overview.

| Code | Lesson | Status |
|---|---|---|
| — | Stage 1 overview (`content/stages/1-python/stage.mdx`) | written (`status: draft`: depends on the project guide and exams owned by other teams) |
| 1.01.01 | repl-and-scripts | complete, verified |
| 1.01.02 | syntax-statements-expressions | complete, verified |
| 1.01.03 | comments-and-docstrings | complete, verified |
| 1.01.04 | integers | complete, verified |
| 1.01.05 | floats-and-complex | complete, verified |
| 1.01.06 | bool-none-truthiness | complete, verified |
| 1.01.07 | str-and-bytes-first-look | complete, verified |
| 1.01.08 | types-and-typing-discipline | complete, verified |
| 1.01.09 | arithmetic-and-comparison | complete, verified |
| 1.01.10 | logical-operators | complete, verified |
| 1.01.11–1.01.14, 1.01.16–1.01.22 | remaining lessons | not started |

Verification per lesson: `npm run lint:content -- <path>` 0 errors / 0 warnings; every runnable
cell's output identical on CPython 3.13.1 and Pyodide (CPython 3.14.2); exercise tests pass on
solutions and fail on starters; quiz `output` questions executed; `mypy --strict` and Ruff run on
cells, with deliberate findings (intentionally buggy demos) explained in the lesson text. Terminal
transcripts were produced on macOS 26.6 / zsh; long absolute paths in tracebacks are shortened to
`/Users/you/demo/` and labeled "path shortened". Version-dependent error messages (3.13 vs 3.14)
are kept out of runnable cells.

UI check: built site served with `astro preview`; lessons checked at 390 px (no horizontal page
overflow) and 1440 px dark. Diagrams switched to `flowchart TB` after a 390 px screenshot showed
left-to-right flowcharts were unreadable on phones.
