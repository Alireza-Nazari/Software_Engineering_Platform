# Integration notes — team s1-collections

## 1. MemoryDiagram: render `label` on reference cells (foundation)

`MemoryItem` allows `{ ref, label }`, but `src/components/mdx/MemoryDiagram.astro` draws only the
reference dot for reference cells, so the label never appears. (Checked in the dev server at 390 px on 2026-11-10.)
Lessons in the Collections module want index labels on list slots (`0 | -3`) and key labels on
dict slots (`'ada'`). Requested change: draw `label` as small muted text above or beside the dot in
reference cells (and widen the cell from `textW(label)`). Until it lands, the collections lessons
do not use `label` on reference cells and describe indices in the text and reading guide instead.

## 2. Dev server and the symlinked node_modules (environment, informational)

In a worktree whose `node_modules` is a symlink to the main checkout, `astro dev` answers 403 for
`/@fs/.../node_modules/@astrojs/react/dist/client.js`, so islands do not hydrate in dev. Static
content renders; `astro build` is unaffected. Possible fix: `vite.server.fs.allow` including the
real node_modules path, or ignore (worktree-only issue).

## 3. Module-level files

No module overview / cheat-sheet data format exists yet in `content/stages/<stage>/<module>/`. When
the home team defines one, the Collections module's cheat sheet can be generated from the
"Syntax reference" tables in each lesson's Engineering notes.
