# Review rubric (compact form of docs/golden-lesson.md)

This file is the review standard for every lesson. Sections 1 and 2 are copied word for word from
`docs/golden-lesson.md`, so no criterion is lost; section 3 condenses the annotated excerpts into one
rule each. The golden lesson itself (`content/stages/1-python/basics/mutability-and-aliasing/`) stays
the 10/10 reference: open the matching part of it only when you need to compare a specific section.

## 1. The standard

A lesson is golden when **a senior engineer finds nothing wrong and at least one thing well put,
and a beginner can follow every step without outside help** (SPEC Part 17). In practice that
means five things, each visible in the golden lesson:

| Property | What it looks like in the golden lesson |
|---|---|
| **Mechanism, not definitions** | "Mutation vs rebinding" is the one idea everything hangs on. It is taught as an operation on a picture (move an arrow vs change a box), then shown in bytecode (`BINARY_OP 13 (+=)` followed by a separate `STORE_SUBSCR`), then used to explain the tuple paradox. |
| **Four passes per concept** (Part 5) | Concrete (`b.append(4)` changes `a`) → general (definitions, the two operations) → underneath (pointers, refcounts, `dis`) → design (ownership boundaries, five strategies, the review question). |
| **Everything executable is executed** | 11 runnable cells, outputs pasted from real runs on CPython 3.13.1 and re-checked on Pyodide (CPython 3.14.2) — identical; `mypy --strict` clean; 3 coding/debugging exercises whose tests pass on the solution and fail on the buggy starter. |
| **Pictures carry the structure** | 3 memory-diagram figures, a 6-step stepper with one memory diagram per step, a live PyViz trace and 2 Mermaid flows. Each figure has alt text, a caption and a reading guide (components, flow, steps, why). |
| **Honest about versions and uncertainty** | Every tool claim names the version it was checked on (CPython 3.13.1, Ruff 0.17.4, mypy 2.4.1); implementation details (small-int cache, interning) are labeled as such; bytecode is labeled "3.13, differs in 3.14". |

Length is a consequence, not a target: the golden lesson is about 5,250 words of prose (linter count, code excluded),
for a 60-minute slot. A simpler topic should be shorter; it must not be thinner.

---

## 2. The checklist

Copy this into your PR description and tick it. The linter enforces the items marked **(lint)**;
the rest are on you and on review.

### Front matter
- [ ] `id`, `code`, `stage`, `module`, `slug`, `order` equal the plan entry **(lint)**.
- [ ] `syllabusItems` lists **every** planned item, including awareness items folded into the lesson **(lint)**.
- [ ] `prerequisites` are earlier lessons only **(lint)**; every body link to a later lesson is in
      `forwardRefs` or `usedLater` **(lint)** and is introduced with a one-line definition in the text.
- [ ] `description`: one sentence that says what the learner will be able to *do*.
- [ ] `estimatedMinutes` is honest for the length you actually wrote (the plan value is a starting point).
- [ ] 3–6 `objectives`, each starting with a verb and each testable.
- [ ] `mastery`: at least one measurable outcome in **each** of recognize / explain / implement / debug / design / evaluate.
- [ ] 2–5 `references`, each with title, author, type, URL, section, version, why, free, offline,
      license (when known). Every URL opened and checked (anchor present) before `verified: true` and `verifiedAt`.
      Prefer versioned doc URLs (`docs.python.org/3.13/…`) over `/3/`, which moves.

### Body — the 17 sections (exact H2 headings, in order) **(lint)**
- [ ] **1 Why this matters** — 2–4 sentences: the real problem and the concrete failure ("a game board where one move fills a whole column"), not motivation.
- [ ] **3 Where it fits** — a small diagram plus links back (prerequisites) and forward (what builds on it).
- [ ] **4 Intuitive explanation** — an everyday analogy that maps **one-to-one** onto the mechanism (link vs attachment ↔ reference vs copy; edit the doc vs change your bookmark ↔ mutation vs rebinding), then the smallest code that shows it.
- [ ] **5 Core explanation** — formal definitions with every term defined on first use; numbered steps for processes; a table for comparisons; **the wrong way and the right way** side by side.
- [ ] **6 Diagrams and flows** — ≥ 2 diagrams for anything with structure; each in a `<Figure>` with caption, alt and a reading guide. Language mechanics need frame/object diagrams *at each step* (SPEC 7.1): use a `<Stepper>` with one `<MemoryDiagram>` per step, plus a `<PyViz>` of the same code.
- [ ] **7 Code laboratory** — minimal → intermediate → advanced → real world, each with a lead-in, comments only where they teach, verified `output`, an "Execution flow" or "Common mistake" note; plus a **debugging demonstration** (a procedure, not just a fix) and **alternative implementations**.
- [ ] **8 Mental model** — one memorable rule, and say where it is a simplification.
- [ ] **9 How it works underneath** — one level deeper than a tutorial (here: pointers, refcounts, list `ob_item`, `dis` output with its version).
- [ ] **10 Misconceptions** — 4–6 wrong beliefs, each stated as the learner would state it and corrected. Hard topics add a **Still confused?** callout that re-explains from a *different angle* (here: a two-column bookkeeping procedure instead of an analogy).
- [ ] **11 In practice** — what teams do, the tooling (with real commands in a copyable block, each explained), performance, security, concurrency, and **when not to bother**.
- [ ] **12 Design perspective** — a comparison table, a decision tree, the trade-offs named, architectural impact, and **the question a reviewer would ask**.
- [ ] **13 Exercises** (`<Exercises />`) · **14 Quiz** (`<Quiz />`) · **15 Engineering notes** (terms, syntax table, rules, interview questions, connections, then `<KeyPoints />`) · **16 Go deeper** (`<References />`) · **17 Checkpoint** (`<Checkpoint>` with 2–3 abilities, then `<MasteryChecklist />`) **(lint)**.

### Code
- [ ] Every block is complete and runnable — no `...`, no fragments **(lint for `...`)**.
- [ ] Every ` ```python run ` cell has an ` ```output ` block **pasted from a real run**, and the
      Python version is stated once near the top of the code laboratory.
- [ ] Cells are type-annotated where annotations are needed and pass `mypy --strict`
      (deliberately buggy demo code excepted, and say so in the text).
- [ ] Non-deterministic output (ids, addresses, timings, hash order of some types) is avoided or marked `nocheck`. Never print `id()` values.
- [ ] Version-specific output (bytecode, error messages that changed) is a plain ` ```text title="… output, CPython 3.13.1" ` block, not a runnable cell.

### Data files
- [ ] `exercises.yaml`: 3–8 exercises climbing Bloom's levels; at least one `debugging` (buggy `starter`), one `coding` with tests, one `design` with a model `answer` and a `rubric`. Hints progressive (general → specific). Tests pass on `solution` **and fail on `starter`** (check both).
- [ ] `quiz.yaml`: 5–10 questions, mixed types (`output`, `single`, `multiple`, `true-false`); each tagged with `concept`, and with `misconception` when it probes one; **an explanation for every option** that says why it is wrong, not just "incorrect"; **vary the position of the correct option** (the quiz does not shuffle).
- [ ] `flashcards.yaml`: 5–10 key points, each a complete sentence with its own card; cards ask for understanding ("Why does …?"), not trivia.
- [ ] `glossary.yaml` for every new term the lesson defines.

### Reading experience (open it before you mark it complete)
- [ ] `npm run dev`, open the lesson at **1440 px and 390 px, light and dark**.
- [ ] No horizontal page scroll at 390 px (tables and code scroll inside their own boxes).
- [ ] Diagrams legible at 390 px (MemoryDiagram switches to its compact layout; Mermaid: prefer `flowchart TB`, ≤ 12 nodes, short edge labels).
- [ ] Callout titles short; use backticks for code in titles (they render as code).
- [ ] Step through every Stepper; run at least one runnable cell and one PyViz.

### Gates (SPEC Part 16)
```
npm run lint:content -- <lesson path>   # 0 errors, 0 warnings
npm run coverage                        # the lesson's items count as covered
npm run check && npm test && npm run build
```

## 3. Rules distilled from the annotated golden excerpts

1. **Why this matters** names concrete failures the learner will meet, and what makes them expensive. No "powerful", no "in this lesson we will".
2. **The analogy maps one-to-one** onto the mechanism (every part corresponds to exactly one part); an analogy that needs exceptions is worse than none. End with the smallest code that shows it.
3. **One testable rule** that predicts everything, stated as a blockquote; the mental model restates it as a picture and says where the picture is a simplification.
4. **Wrong way / right way** as a table, each row exercised later in a runnable cell; unmet syntax gets a one-line definition plus a link declared in `forwardRefs`.
5. **Diagrams:** one picture per state (Stepper with the full code, current line highlighted, the state after the line with changes highlighted, one paragraph naming the operation, "predict before pressing Next"), then the same code in `<PyViz>` for language mechanics. Every `<Figure>` reading guide uses Components / How information moves / What each step means / Why it is drawn this way, plus Simplification when something is left out.
6. **Code laboratory:** the Python version is stated once; each example has a level in its heading, a lead-in sentence and one note (Execution flow, Common mistake or Alternative implementations); comments only on the line that teaches. The debugging demonstration ends with a reusable procedure. The real-world example says what the bug looks like in production and prevents recurrence.
7. **Underneath:** real tool output (for example `dis`) in a static block whose title names the version, plus a sentence on how other versions differ.
8. **Misconceptions** are titled with the wrong belief in the learner's words and corrected in 2-3 sentences. **Still confused?** re-explains from a different angle (a procedure, not the same analogy) with a worked check.
9. **In practice:** every tool rule or command was looked up in the docs and run; the lesson says so and names versions. It ends with when not to bother.
10. **Design perspective:** a comparison of options with costs, a decision tree whose leaves link to lessons, named trade-offs, architectural impact, and the design-review question.
11. **Exercises climb** remember, understand, apply (with tests), analyze, evaluate (with rubric); hints go from a question to the near-answer. **Quiz:** mixed types, misconception tags, every option explained (why tempting, why wrong), correct options in different positions.
12. **Accuracy:** no invented flags, URLs, chapters or APIs; implementation details labeled as such; versions stated.
