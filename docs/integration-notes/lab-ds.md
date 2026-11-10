# lab-ds integration notes

No shared file was edited. Nothing needs installing.

1. **The `binary` explorer is category `systems`, owner `lab-ds`.** The lab-ds assignment lists
   the `binary` folder explicitly (number converter: bases, two's complement, IEEE 754), but
   CONTRACTS.md gives the `systems` category to lab-sys. If lab-sys also built a converter, keep
   one of them. Folder names differ, so there is no build conflict, only duplication. Suggested
   change to the lab-ds row in CONTRACTS.md §1: "explorer folders in categories `data-structures`
   and `algorithms`, plus `binary`".
2. **Reusable kit for other lab teams.** `src/lib/lab/{trace.ts,useTrace.ts,ui.tsx,svg.tsx,lab.css}`
   is generic (step controls, narration, legend, complexity table, tree layouts). lab-sys and
   pyviz can import it. Worth one line in CONTRACTS.md §2 ("add an explorer").
3. **Embedding in lessons** (content teams): `<Explorer id="stepper" code={"…"} steps={[…]} />`
   replays an author-written trace (`AuthorStep` in `src/lib/lab/stepper.ts`). The other
   explorers accept the initial props in each `index.tsx` `Initial` interface, for example
   `<Explorer id="hash-table" strategy="probing" keys={[10, 24, 5]} />` or
   `<Explorer id="sorting" algo="merge" values={[5, 2, 9, 1]} />`.
4. **Lesson links.** `meta.lessons` uses ids from the hand plans on `team/plan-s2` and
   `team/plan-s3`. `/lab/<id>/` filters them against `coverage/plan.json`, so nothing needs doing
   after the plans merge. The discover team's knowledge graph can read `meta.lessons` as it is.
