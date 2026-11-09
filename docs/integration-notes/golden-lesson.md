# Integration notes — golden-lesson

1. **Shared files edited (Phase 3, before the parallel teams start).** `src/contracts/mdx.ts`
   (added `MemoryDiagramProps` and its types — additive only) and `src/components/mdx/index.ts`
   (registered `MemoryDiagram`). No existing prop changed. `docs/CONTRACTS.md` §5.1 lists it.
2. **Review team (Quiz island).** The quiz does not shuffle options. Either shuffle per attempt
   (seeded, so explanations stay attached) or keep authors varying the correct position (the
   golden-lesson checklist asks for this).
3. **Runners team (`scripts/verify-code.mjs`).** `docs/golden-lesson.md` §4 describes the manual
   procedure used: run every ` ```python run ` cell with `python3 -I` and in Pyodide from Node,
   compare with the ` ```output ` block; run exercise tests against `solution` (must pass) and
   `starter` (must fail for debugging exercises).
4. **Pyviz team.** The golden lesson embeds `<PyViz>` right after a 6-step `<Stepper>` of
   `<MemoryDiagram>`s for the same program; the replacement visualizer should be able to show the
   same frames/objects/arrows view, and ideally reuse the MemoryDiagram visual language
   (frame boxes left, heap right, accent = changed this step).
5. **Foundation / design page.** Add a MemoryDiagram example to `/design`.
