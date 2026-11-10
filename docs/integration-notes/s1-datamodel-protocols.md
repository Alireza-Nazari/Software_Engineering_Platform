# Integration notes: s1-datamodel-protocols

## MasteryChecklist: long inline code overflows at 390 px (owner: data)

`src/components/data/MasteryChecklist.tsx`: a mastery item containing a long unbreakable inline
code token (for example `` `@functools.total_ordering` ``) widens the whole checklist past the
column at 390 px (page `scrollWidth` 396). Suggested fix: on the item text span add
`min-width: 0; overflow-wrap: anywhere;` (the label is a flex row, so the span needs
`min-width: 0` to shrink). Content workaround used meanwhile: avoid long code tokens in `mastery`.

## Pyodide: deep recursion is a fatal error, not a RecursionError (owner: runners)

Found while verifying 1.10.08 (`attribute-access`): a cell whose `__setattr__` re-enters itself
through `setattr()` (C-level recursion through `slot_tp_setattro`) crashes Pyodide 0.29 / CPython
3.14.2 under Node with `RangeError: Maximum call stack size exceeded` and
`pyodide_fatal_error: true` at the default recursion limit (1000), instead of raising
`RecursionError`. After a fatal error the interpreter is unusable until reloaded.
Suggested fix in the Python worker: run learner code (cells and exercise tests) after
`sys.setrecursionlimit(250)` (or similar), and catch `pyodide_fatal_error` to show a "runtime
crashed, restart" state that reloads the worker. Content workaround used meanwhile: the
recursion demo cells and the exercise tests that can recurse call `sys.setrecursionlimit(200)`
first (verified: they then raise `RecursionError` normally in Pyodide).
