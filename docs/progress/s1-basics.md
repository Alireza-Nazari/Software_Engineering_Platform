# Progress: s1-basics

Module `basics` of Stage 1 (22 lessons; 1.01.15 is the golden lesson, written earlier) plus the
Stage 1 overview.

| Code | Lesson | Status |
|---|---|---|
| — | Stage 1 overview (`content/stages/1-python/stage.mdx`) | written (draft: depends on project/exam from other teams) |
| 1.01.01 | repl-and-scripts | complete, verified |
| 1.01.02 | syntax-statements-expressions | complete, verified |
| 1.01.03 | comments-and-docstrings | complete, verified |
| 1.01.04 | integers | complete, verified |

Verification per lesson: `npm run lint:content -- <path>` 0/0; all runnable cells identical on
CPython 3.13.1 and Pyodide (CPython 3.14.2); exercise tests pass on solutions and fail on starters;
quiz output questions executed; mypy --strict / Ruff run on cells (deliberate findings explained in
the text). Terminal transcripts were produced on macOS 26.6 / zsh; long absolute paths in
tracebacks are shortened to `/Users/you/demo/` and labeled "path shortened".
