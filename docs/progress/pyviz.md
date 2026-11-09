# Progress — pyviz

## 2026-11-10 — execution visualizer (SPEC 6.1) and memory diagrams

Done (verified by running it):

- **Tracer** `src/lib/pyviz/tracer.py` (sys.settrace, Python 3.12–3.14; Pyodide 0.314 = Python
  3.14.2): per step the call stack (frames + names, free variables marked), the heap reachable
  from those names (lists, tuples, sets, dicts, instances, classes with bases/MRO, functions with
  closure cells, generators with state and suspended locals, list/tuple/str iterators with
  position, other objects as repr), return and yield values, exceptions per frame, stdout length.
  Step limit (600), `input()` disabled with a clear message, syntax errors reported with line.
- **Model** `src/lib/pyviz/model.ts`: step views with new/changed/garbage highlighting (per name,
  per object, per cell/row), "just ran" vs "next" line, plain-language summaries.
- **Layout** `src/lib/pyviz/layout.ts` + renderer `src/components/pyviz/MemorySvg.tsx`: one engine
  for live and static diagrams; wide and compact (phone) layouts; token colors only.
- **Visualizer** `src/components/pyviz/Visualizer.tsx` (island `PyViz.tsx` unchanged contract):
  module worker with hard timeout (`runtime.ts`, `pyviz.worker.ts`), main-thread fallback; step
  first/back/play/forward/last, scrubber, Left/Right/Home/End keys, diagram and text modes,
  "draw ints and strings as objects" toggle, aria-live step summary (silent while playing),
  designed idle/loading/error/truncated/uncaught-exception states, container-query layout
  (stacked in lessons, side by side when ≥ 52 rem).
- **Static** `src/components/pyviz/MemoryDiagram.astro` (same contract as the MDX component).
- **Lab explorer** `src/components/explorers/python-visualizer/` with 12 example programs.
- **Tests** `tests/unit/pyviz/` — 40 tests: the real tracer in Pyodide (binding, aliasing,
  recursion, generators, closures, exceptions, classes, iterators, cycles, step limit, input,
  every lab example), model highlighting/summaries, layout (no overlaps, compact width, wrapping),
  SVG accessibility and no hard-coded colors, server render of the island.

Checked in a browser (production build + `astro preview`, Playwright, Chromium): tracing through
the worker, stepping, keyboard, text mode; screenshots at 1440 px (dark) and 390 px (light), no
horizontal page scroll at 390 px.

Not done / open:
- SPEC 6.1 items that tracing cannot show well are not covered: threads/asyncio event loop,
  bytecode `dis` stepper, `sys.modules` import view, context-manager lifecycle beyond what the
  frames show. They need schematic steppers (future explorers).
- No Playwright e2e spec committed (the shared browser was used manually); `tests/e2e/pyviz/` is
  not in pyviz's ownership list.
- In the wide layout, an arrow from the first cell of a container to a child placed level with
  it can pass under the neighbouring cell. Cosmetic.
