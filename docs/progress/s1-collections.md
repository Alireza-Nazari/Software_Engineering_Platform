# Progress — team s1-collections (Stage 1, module `collections`)

Branch: `team/s1-collections`. Lessons are written in plan order (`coverage/plan.json`), one commit per lesson.

## Done (status: complete, lint 0 errors / 0 warnings)

| Code | Lesson | Cells | Exercises | Quiz |
|---|---|---|---|---|
| 1.03.01 | what-is-a-collection | 8 (1 timing cell `nocheck`) | 5 | 8 |
| 1.03.02 | lists-fundamentals | 9 (1 `nocheck`) | 5 | 7 |
| 1.03.03 | list-slicing | 8 | 5 | 7 |
| 1.03.04 | list-methods | 8 | 5 | 8 |
| 1.03.05 | list-sorting | 8 | 5 | 7 |
| 1.03.06 | list-comprehensions | 8 (1 `nocheck`) | 5 | 7 |
| 1.03.07 | nested-lists-and-copying | 8 | 5 | 7 |
| 1.03.08 | tuples-and-unpacking | 9 | 5 | 8 |
| 1.03.09 | namedtuple | 6 | 5 | 7 |
| 1.03.10 | dict-fundamentals | 8 | 5 | 7 |

## How each lesson was verified (2026-11-10)

- Every ` ```python run ` cell executed with CPython 3.13.1 (`python3 -I`) and compared with its ` ```output `
  block; re-run in Pyodide (CPython 3.14.2) from Node: 0 mismatches outside `nocheck` timing cells.
  Where 3.13 and 3.14 differ (unpacking `ValueError` messages, unhashable-key `TypeError` message,
  `list.index` `ValueError` message) cells print only the exception type and the lesson shows both
  messages in a static block.
- Exercises: `solution + tests` pass, `starter + tests` fail, for every exercise with tests.
- Quiz `output` questions: the option marked correct equals the real output.
- `mypy --strict` (mypy 2.4.1) on every cell; remaining findings are on lines that are wrong on
  purpose and are discussed in the text (e.g. `comparison-overlap` in 1.03.01 and 1.03.09).
- Tool claims checked by running the tool: Ruff 0.17.4 rules `PERF401`, `C416`, `RUF015`,
  `FURB113` (preview), `B909` (preview); mypy `strict_equality`, `func-returns-value`.
- Every reference URL fetched (HTTP 200 and anchor id present) by a script.
- `npx astro build` green after lessons 1 and 6 (829 pages).

## Not done

Lessons 1.03.11 – 1.03.21 (see the structured result). Module-level files (overview/cheat sheet):
no format defined yet; see `docs/integration-notes/s1-collections.md`.
