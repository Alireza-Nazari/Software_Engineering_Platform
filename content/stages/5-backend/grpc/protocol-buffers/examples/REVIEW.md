# Rubric review — 2026-11-21

Standard: `docs/review-rubric.md`, read from the parent checkout because this
worktree does not contain it. Existing lesson edits were preserved. Repository
gates ran in a temporary copy so their generated files stayed outside the worktree.

| Area | Content score / 10 | Evidence |
|---|---:|---|
| Accuracy | 9.5 | Executed examples; verified presence, enum, oneof, time, and FieldMask behavior. |
| Depth | 9 | Contract → generated API → field records → validation and design decisions. |
| Beginner clarity | 9 | Mapped form analogy, defined terms, state snapshots, progressive examples, debugging procedure. |
| Exercises and quiz | 9.5 | Eight exercises across all six Bloom levels; nine mixed-format quiz questions. |
| Diagrams | 9, source review | Five explained figures, four valid Mermaid diagrams, and a presence stepper. Browser layout is not signed off. |
| References | 9.5 | Five official references opened; named sections and inline anchors checked. |

These are content-review judgments, not a claim that the blocked browser checks passed.

## Checklist audit

- **Golden properties:** one mechanism separates value, presence, and meaning.
  Concrete examples lead to definitions, wire-level inspection, and design costs.
  Executable material was run; diagrams explain operations; runtime versions and
  the compiler-generated typing exception are explicit.
- **Front matter:** identity, order, all six syllabus items, prerequisites, and
  forward links match the plan. The description states an ability; five objectives
  and all six mastery levels are measurable. The 55-minute estimate includes
  hands-on work. At 4,796 prose words, density is 107 words per planned minute
  (45-minute plan) or 87 per estimated minute. Reference metadata is complete;
  rolling documentation and unavailable offline copies are labeled. No unknown
  license was invented.
- **Sections 1–5:** concrete failures; generated objectives; prerequisite and
  forward links with context; a schema/form analogy and minimal complete schema;
  definitions, comparisons, and wrong/right approaches.
- **Section 6:** every figure has a caption, alternative text, and a guide covering
  components, movement, steps, purpose, and relevant simplifications. Vertical
  Mermaid flows use at most eight nodes. The presence stepper shows all three
  post-operation states. Python frame/object diagrams and PyViz are not applicable
  to this protobuf wire-format lesson; generated protobuf modules are unavailable
  in the browser runner.
- **Section 7:** minimal, intermediate, advanced, and real-world programs have
  lead-ins, actual outputs, and execution notes. The real-world round trip now
  contains two parcels and both time types. Debugging gives a reusable procedure;
  alternatives explain constructors, CopyFrom, and local dataclasses.
- **Sections 8–10:** a memorable rule states its limits; byte inspection explains
  keys, lengths, enum values, repeated records, packing, and last-member selection;
  five misconceptions and a separate ledger explanation address common mistakes.
- **Sections 11–12:** reproducible commands, ownership, performance, security,
  concurrency, and when to avoid serialization; representation costs, a decision
  tree with linked follow-ups, architectural consequences, and a review question.
- **Sections 13–17:** Exercises, Quiz, Engineering notes with syntax and interview
  checks, KeyPoints, References, three checkpoint abilities, and MasteryChecklist
  are present. The built page contains all 17 headings in order.
- **Code:** all schemas are complete and compile; displayed programs match their
  files. Stable outputs match actual runs. Timing is explicitly variable. Strict
  mypy checks handwritten programs and the executable cell/solutions; only the
  documented generated-stub error and untyped compiler import are excluded.
- **Data:** exercise hints progress toward a solution; debugging, tested coding,
  design with a model answer/rubric, and evaluation are included. Solutions pass
  and starters fail. Every quiz option has a reason, correct positions vary, and
  misconception tags identify the belief being tested. Nine complete key points
  have understanding-focused cards. The glossary covers 46 defined terms.

## Executed checks

| Check | Result |
|---|---|
| Pinned install and generation | CPython 3.13.1; protobuf 7.36.2; grpcio-tools 1.85.1; libprotoc 35.1 |
| Seven displayed Python programs | Exact stdout matches, including the wire inspection |
| Ticket, Delivery, PickupRequest | All compiled |
| Regression suite | 15 tests passed |
| Three executable exercise solutions | All 12 tests passed on CPython 3.13.1 and Pyodide 3.14.2 |
| Exercise starters | All three rejected on both runtimes |
| Runnable cell, code-reading answer, quiz snippet | Outputs verified; cell also matched Pyodide |
| Strict mypy 2.4.1 | Handwritten examples and four standalone cell/solution snippets passed |
| Mermaid parsing and final MDX compilation | Passed with the lesson's markdown plugins |
| Lesson content lint | Zero errors, zero warnings |
| Coverage | All six lesson items counted as covered |
| Repository tests | 412 passed in 38 files |
| Production build | Passed, including postbuild hooks; subsequent prose/diagram edits also passed final MDX compilation and Mermaid parsing |

## Checks that remain blocked

- **Visual/interactive review:** Chromium exits before creating a page with
  `bootstrap_check_in ... Permission denied`. `npm run dev` was also attempted
  but exited before becoming ready. Therefore 1440px/390px light/dark
  layout, horizontal overflow, actual diagram legibility, stepper clicks, and
  running the cell through its browser UI remain unverified. Executing the cell
  in Pyodide under Node does not replace these browser checks.
- **Repository type check:** `npm run check` reports two errors at lines 34–35 of
  `src/pages/learn/[stage]/[module]/[lesson]/index.astro`, in the shared optional
  exercises/glossary loaders. That file is outside the authorized edit folder.

No network service is needed to run the lesson programs. Regenerate the message
classes before running the examples or regression suite; generated files are
build artifacts, not lesson source.
