# Progress: s1-strings-iter-scope (content team)

Modules: Stage 1 `strings` (9 lessons), `iteration` (4), `scope-and-closures` (4). Branch
`team/s1-strings-iter-scope`.

## Complete (status: complete, lint 0 errors / 0 warnings)

| Code | Lesson | Notes |
|---|---|---|
| 1.02.01 | string-literals | 11 runnable cells, stepper + 2 memory-diagram figures, PyViz |
| 1.02.02 | strings-as-immutable-sequences | fencepost figure, 2 steppers, PyViz |
| 1.02.03 | string-methods | method-family figure, cleaning-pipeline stepper, PyViz |
| 1.02.04 | f-strings-and-formatting | field-anatomy figure, evaluation stepper, PyViz |
| 1.02.05 | str-vs-repr | dispatch figure, container stepper, PyViz |
| 1.02.06 | unicode-and-utf8 | three-layer figure, UTF-8 encoding stepper, NFC/NFD figure |
| 1.02.07 | encode-and-decode | Unicode-sandwich figure, decoder stepper |
| 1.02.08 | regex-fundamentals | scan-path figure, greedy-backtracking stepper, ReDoS flow |
| 1.02.09 | regex-groups-flags | group-numbering figure, findall-with-groups stepper |

The strings module (9/9) is complete. Final gates on the branch (2026-11-10): `lint-content`
10 lessons, 0 errors, 0 warnings; `astro check` 0 errors, 0 warnings; `vitest` 50/50;
`astro build` green; `npm run coverage` counts Stage 1 at 39 items, 10 lessons complete.

## How every lesson was verified (2026-11-10)

- Every ` ```python run ` cell: stdout compared with its ` ```output ` block on CPython 3.13.1
  (`python3 -I`) and on Pyodide (npm package 314.0.7, CPython 3.14.2) from Node; 0 differences.
- Every cell and every exercise solution: `mypy --strict` (mypy 2.4.1) clean; deliberate bugs carry
  a `type: ignore[...]` that the text explains.
- Exercises with tests: solution passes all tests, starter fails at least one.
- Quiz `output` questions: the code prints exactly the option marked correct.
- References and body links: HTTP 200 and anchor present (curl), 2026-11-10.
- Ruff/mypy claims in "In practice" were run against demo files (Ruff 0.17.4, mypy 2.4.1);
  shell commands (`file`, `xxd`) were run on macOS 26.6.2 (zsh).
- `npx astro build` green after each lesson; each lesson page renders 17 sections.

## Not done yet (plan order)

iteration: iterables-and-iterators,
generators, yield-from-and-send, lazy-evaluation; scope-and-closures: legb-scope,
global-and-nonlocal, closures, late-binding.

## Authoring hazard found

The authoring tool used in this session decodes `\uXXXX` sequences in file content into the
real characters (and may normalize text). Lessons that teach escapes were post-processed with a
script that re-escapes non-ASCII characters inside runnable cells and restores literal
`\u` sequences, then every cell was re-verified. Future authors: grep for invisible characters
(U+200B, U+FEFF) and for real characters where an escape was intended before committing.
