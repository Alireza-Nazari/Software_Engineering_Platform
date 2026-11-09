# The golden lesson — the standard every lesson is compared to

**Lesson:** [`s1/basics/mutability-and-aliasing`](../content/stages/1-python/basics/mutability-and-aliasing/index.mdx)
"References, mutability and aliasing" (1.01.15) · route `/learn/1-python/basics/mutability-and-aliasing/`
**Written:** 2026-11-10 (SPEC Phase 3) · **Status:** `complete`, lint 0 errors / 0 warnings.

SPEC Part 16 says: before writing content, read this file. It has three parts:

1. [The standard](#1-the-standard) — what "golden quality" means, in one page.
2. [The checklist](#2-the-checklist) — every item a lesson must satisfy before `status: complete`.
3. [Annotated excerpts](#3-annotated-excerpts) — the golden lesson's choices, with the reason for each.

Then: [how the code was verified](#4-how-to-verify-code-until-verify-codemjs-exists),
[component recipes](#5-component-recipes) and [known limitations](#6-known-limitations).

---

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

---

## 3. Annotated excerpts

Each excerpt is quoted from the golden lesson, followed by **why** it is written that way.

### 3.1 "Why this matters" names failures, not virtues

> Python never copies an object when you assign it, pass it to a function or put it in a
> container. … The resulting **aliasing bugs** are some of the most expensive bugs in Python code:
> a game board where one move fills a whole column, a "constant" configuration dict that drifts
> between requests, a cache that returns data another caller has since edited. Each one passes a
> quick test and fails later.

*Why:* three concrete failures the learner will meet later in the lesson (the grid, the config,
the snapshot), and the property that makes them expensive (they pass quick tests). No "powerful",
no "in this lesson we will".

### 3.2 The analogy maps one-to-one, then the code

> Python's assignment behaves like sending a link, never like attaching a PDF. … Now there are two
> very different things you can do with a link: 1. **Edit the document it opens.** That is a
> **mutation**. … 2. **Replace the link in your own inbox …** That is **rebinding**.

*Why:* every part of the analogy corresponds to exactly one part of the mechanism (link =
reference, document = object, edit = mutation, replace link = rebinding, read-only PDF =
immutable). An analogy that needs exceptions is worse than none. The section ends with four lines
of code and the sentence "The surprise … follows directly from two facts you already know" —
the learner is told that nothing new is being memorized.

### 3.3 One rule that predicts everything, stated as a blockquote

> An alias can surprise you only when the shared object is mutable **and** someone mutates it.

*Why:* Core explanation is formal (definitions table, two numbered operations, the `+=`
algorithm in three steps) but it converges on one testable rule. The mental-model section later
restates it as a picture ("names are arrows; objects are boxes") and says where that picture is a
simplification.

### 3.4 Wrong way / right way as a table

| Goal | Wrong | Right |
|---|---|---|
| A 3 × 3 grid | `[[0] * 3] * 3` | `[[0] * 3 for _ in range(3)]` |

*Why:* SPEC 4.2 asks for "the idiom, the common wrong way, and the right way" for Python items.
A table makes six cases scannable, and each row is exercised later in a runnable cell. Syntax
the learner has not met yet (comprehensions, `{**d}`, `def`) gets a one-line definition plus a
link, and the linked lessons are declared in `forwardRefs`.

### 3.5 Diagrams: one picture per state, plus the real interpreter

```mdx
<Stepper title="Mutation vs rebinding, one line at a time">
<Step title="b = a: a second name, no new object">

```python {2}
a = [1, 2]
b = a
…
```

<MemoryDiagram
  alt="Names a and b both refer to list object 1, which holds [1, 2]."
  frames={[{ names: [{ name: 'a', ref: 'L1' }, { name: 'b', ref: 'L1', state: 'new' }] }]}
  objects={[{ id: 'L1', type: 'list', note: 'object #1', items: ['1', '2'] }]}
/>

Assignment copies the **reference**, not the list. …
</Step>
```

*Why:* SPEC 7.1 requires frame/object diagrams *at each step* for language mechanics. Each step
shows the whole program with the current line highlighted (`{2}`), the state *after* that line
with what changed highlighted (`state: 'new' | 'changed'`), and one paragraph that names the
operation (rebinding or mutation). The learner is asked to **predict before pressing Next**.
The same program then runs in `<PyViz>`, so the hand-drawn states can be checked against the real
interpreter.

Every `<Figure>` reading guide uses the same four headings — **Components**, **How information
moves**, **What each step means**, **Why it is drawn/designed this way** — and adds a
**Simplification** paragraph when the picture leaves something out (list cells drawn as values).

### 3.6 Code laboratory: verified, typed, and explained

> All outputs below were produced by running the code with **CPython 3.13.1**, and checked again
> with the in-browser runtime (Pyodide, CPython 3.14.2), which printed identical results.

*Why:* the version statement makes the outputs auditable. Each of the 10 numbered examples has a
level in its heading (Minimal / Intermediate / Advanced / Real world / Debugging / Awareness), a
lead-in sentence, and one note (**Execution flow**, **Common mistake** or **Alternative
implementations**). Comments in code only mark the line that teaches (`# BUG: an alias, not a
copy`).

The **debugging demonstration** ends with a reusable procedure, not just a fix:

> 1. Find two references that show the "wrong" shared value. 2. Confirm the alias with `a is b`.
> 3. Walk backward to the line that **created** the second reference … 4. Fix it there.

The **real-world** example (corrupted defaults) says what the bug looks like in production ("some
requests time out after 30 seconds and we never configured that") before fixing it, and the fix
prevents recurrence (`MappingProxyType`) rather than only patching the symptom.

### 3.7 Underneath: real output, labeled with its version

````mdx
```text title="dis output, CPython 3.13.1"
              BINARY_OP               13 (+=)
              …
              STORE_SUBSCR
```
````

*Why:* the tuple paradox is explained by two instructions; showing them is more convincing than
any prose. Bytecode differs between versions, so it is a static block with the version in its
title, followed by a sentence saying 3.14 differs.

### 3.8 Misconceptions in the learner's words; "Still confused?" from a new angle

Misconception titles are the wrong belief as a learner would say it ("Assignment copies the
value", "`x += y` is just shorthand for `x = x + y`"); the body corrects it in 2–3 sentences.
The **Still confused?** callout does not repeat the analogy; it gives a mechanical procedure (a
two-column ledger with two rules) and a worked check: "If your ledger says the same, you
understand aliasing."

### 3.9 In practice: verified tooling, and when not to bother

> Ruff's `B006` (mutable-argument-default …), `RUF012` (mutable-class-default) … and `RUF024`
> flags a mutable value passed to `dict.fromkeys` (it reports cell 7 of the code laboratory).
> … (Checked with Ruff 0.17.4 and mypy 2.4.1 …)

*Why:* every rule code was looked up in the tool's documentation **and** run against a demo file;
the lesson says so. The section ends with "When not to worry" (copy at ownership boundaries, not
everywhere): every tool or technique lesson says when *not* to use it (SPEC Part 5).

### 3.10 Design perspective: options, costs, a decision, a question

A `<Comparison>` of five strategies (share, shallow copy, deep copy, read-only view, immutable
type) against cost, who can change it afterwards, and thread-safety/hashability; a
`<DecisionTree>` whose leaves link to the lesson that teaches the chosen tool; named trade-offs;
architectural impact; and a `design` callout with **the design-review question**:

> "Who owns this mutable object, and who else can change it after this line?"

### 3.11 Exercises and quiz: climbing, testable, and explained

Exercises (7): remember (classify five statements) → understand (trace three names) → apply
(fix the grid; fix the defaults; write a non-mutating update — all with tests) → analyze (explain
the tuple paradox) → evaluate (own your inputs: compare three options with costs, rubric). Hints
go from a question ("Draw a box for each list object") to the near-answer.

Quiz (9): five `output` questions (each probing one misconception, tagged `misconception:`), two
`single`, one `multiple`, one `true-false`; every option has an explanation that says *why it is
tempting* and why it is wrong. Correct options are in different positions.

---

## 4. How to verify code (until `verify-code.mjs` exists)

`scripts/verify-code.mjs` belongs to the runners team. Until it lands, verify by hand the way the
golden lesson was verified (scripts are short; keep them in your scratch directory, not the repo):

1. **Cells vs expected output.** Extract each ` ```python run ` fence and the ` ```output `
   that follows; run the code with `python3 -I`; compare `stdout.trimEnd()` with the expected
   text. Do the same in Pyodide from Node:
   `import { loadPyodide } from './node_modules/pyodide/pyodide.mjs'`, redirect `sys.stdout` to
   `io.StringIO`, `exec(compile(src, "cell", "exec"), {"__name__": "__main__"})`.
   The golden lesson: 11 cells, 0 differences on both runtimes.
2. **Exercises.** For each exercise with `tests`, run `solution + tests` and `starter + tests`
   with a tiny runner that calls every `test_*` function. The solution must pass all tests; a
   buggy starter must fail at least one (otherwise the tests do not test the bug).
3. **Types and lint.** Write each cell to a file and run `mypy --strict` and `ruff check` (both
   installable in a throwaway venv: `python3 -m venv venv && venv/bin/pip install mypy ruff`).
   Intentional bugs that a linter reports are fine — say so in the lesson (the golden lesson turns
   Ruff's RUF024 finding into a teaching point).
4. **Quiz `output` questions.** Run each `code` snippet and check that the option marked
   `correct` is exactly what it prints.

---

## 5. Component recipes

| Need | Use | Notes |
|---|---|---|
| Names → objects picture | `<MemoryDiagram alt frames objects />` inside `<Figure>` | `items: ['1', { ref: 'L' }]` draws a slot holding a reference; `state: 'changed' \| 'new' \| 'garbage'` highlights; `note` adds a muted label after the type. Diagrams with nested references get a compact single-column layout below 640 px automatically. Draw immutable scalars inline in cells unless the arrow is the point. |
| State after each line | `<Stepper>` + one `<Step>` per line, each with the full code (current line highlighted with `{n}`), a `<MemoryDiagram>` and one paragraph | Steps reserve the tallest step's height, so controls do not jump. |
| Trace real execution | `<PyViz code={`…`} title="…" />` right after the stepper, same code | Runs in Pyodide in the browser. |
| Flow / process / course map | ` ```mermaid caption="…" alt="…" ` | Prefer `flowchart TB`, short edge labels, ≤ 12 nodes. Mermaid renders at natural width now, capped at the column. |
| Code in a callout title | `title="\`is\` is a faster \`==\`"` | Titles are inline Markdown. Do not repeat the callout kind in the title ("Still confused? …"). |
| Comparison of 4+ options | `<Comparison>` with options as **rows** and 2–4 properties as columns | 5 option columns do not fit the reading measure; put code examples in the row label. |

---

## 6. Known limitations

- The PyViz island is still the foundation minimal version (locals table per step, no heap
  arrows). The pyviz team replaces it in place; the golden lesson's `<PyViz>` call needs no change.
- No automated code verifier in the build yet (runners team); outputs were verified by the
  procedure in §4 on 2026-11-10.
- The Fluent Python reference URL returns HTTP 403 to scripted requests (O'Reilly blocks bots);
  it was verified through a search-engine listing of the same URL and the chapter title.
- Quiz options are not shuffled by the quiz island; authors vary the correct position by hand.
