# Integration notes — pyviz

Changes the integrator should apply to files pyviz does not own. Nothing here is required for
the build to pass; the visualizer island works as merged.

1. **Use the pyviz MemoryDiagram (foundation, `src/components/mdx/MemoryDiagram.astro`).**
   `src/components/pyviz/MemoryDiagram.astro` implements the same `MemoryDiagramProps` contract
   and emits the same `.memdiag`, `.memdiag-wide`, `.memdiag-compact` classes, so the live
   visualizer and authored diagrams share one layout engine (`src/lib/pyviz/layout.ts`) and one
   renderer (`MemorySvg.tsx`). Replace the body of the foundation file with a re-export:

   ```astro
   ---
   /** <MemoryDiagram> — implementation lives in src/components/pyviz/MemoryDiagram.astro (pyviz). */
   import Impl from '../pyviz/MemoryDiagram.astro';
   import type { MemoryDiagramProps } from '../../contracts/mdx';
   type Props = MemoryDiagramProps;
   ---
   <Impl {...Astro.props} />
   ```

   Differences authors will see: list/tuple cells get small 0-based indices; references from a
   container to an object in the same or an earlier column (cycles, back references) loop around
   instead of overlapping; in the compact layout cell references route through a gutter left of
   the heap, nested so they never cross. Checked visually with the golden-lesson diagrams.

2. **`src/contracts/mdx.ts` → `PyVizProps` (optional, additive).** Two optional props would let
   authors pick the drawing mode per lesson:
   ```ts
   /** Draw ints/strs as heap objects (binding lessons). Default false. */
   objects?: boolean;
   /** Let the learner edit and re-run the code. Default false. */
   editable?: boolean;
   ```
   and in `src/components/mdx/PyViz.astro` pass them through:
   `objects={Astro.props.objects} editable={Astro.props.editable}`. Then forward them in
   `src/components/pyviz/PyViz.tsx` (pyviz will do that part; `Visualizer` already supports both).
   Until then learners can toggle "Draw ints and strings as objects" in the widget.

3. **Runners team.** The visualizer ships its own small module worker
   (`src/components/pyviz/pyviz.worker.ts`) because CONTRACTS describes no shared worker API yet.
   It loads Pyodide from `${runtimeBase}pyodide/` (the same self-hosted files) and terminates on a
   15 s trace timeout. If runners publish a worker API that can run arbitrary Python and return a
   string, `src/components/pyviz/runtime.ts` is the single place to switch to it (call
   `traceProgram` from `src/lib/pyviz/trace.ts` inside that worker). The fallback path imports
   `loadPython` from `src/lib/runtimes/pyodide.ts` — please keep that export.

4. **Offline team.** The visualizer adds one hashed chunk `_astro/pyviz.worker-*.js` (a module
   worker). It must be precached with the other `_astro/` assets; it fetches only
   `runtimes/pyodide/*`, already in the runtime manifest.

5. **Lab gallery (lab-ds) / docs.** New explorer `python-visualizer` (category `python`, stage 1,
   owner `pyviz`) is discovered by the registry. Embeds: `<Explorer id="python-visualizer" example="closure" />`
   (ids in `src/lib/pyviz/examples.ts`: binding, aliasing, immutable-container, call-stack, scope,
   recursion, generator, iterator, closure, decorator, classes, exceptions) or
   `<Explorer id="python-visualizer" code={`…`} />`. On `/lab/python-visualizer/` it auto-runs
   (`standalone`).

6. **`docs/golden-lesson.md` §8 / `docs/CONTRACTS.md` §5.1.** The sentence "The PyViz island is
   still the foundation minimal version" can go; the `<MemoryDiagram>` row can add
   "implementation: pyviz (shared with PyViz)".
