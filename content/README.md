# Writing lessons

Read `SPEC.md` Parts 4–8 and **`docs/golden-lesson.md`** first (the standard, the full checklist
and annotated excerpts); this is the practical summary. Contracts: `docs/CONTRACTS.md` §4–5.

## 1. Find your lesson in the plan

Run `npm run syllabus`, then look the lesson up in `coverage/plan.json` (or open its
"Not yet written" page in `npm run dev`, which lists its syllabus items). The plan gives you
`id`, `code`, `stage`, `module`, `slug`, `order` and the syllabus `items` it must cover.

## 2. Create the folder

```
content/stages/<stageDir>/<module>/<slug>/
  index.mdx  quiz.yaml  flashcards.yaml  exercises.yaml  [glossary.yaml]  [assets]
```

## 3. Front matter

```yaml
---
id: s1/basics/identity-and-membership     # must match the folder
code: "1.01.11"                            # quoted; from the plan
title: "Identity (is vs ==) and membership (in)"
description: "One sentence for cards and search (inline Markdown allowed)."
stage: 1
module: basics
slug: identity-and-membership
order: 11
origin: roadmap            # roadmap | additional | advanced
awareness: false
status: draft              # draft until the linter is clean and the lesson is reviewed
version: "1.0.0"
updated: 2026-11-10
syllabusItems: [S1-M01-I022, S1-M01-I023]   # every planned item; complete lessons need all
prerequisites: [s1/basics/logical-operators] # earlier lessons only
related: []
usedLater: []              # later lessons you point to ("you will meet this again in …")
forwardRefs: []            # later lessons you mention on purpose (with a one-line definition)
estimatedMinutes: 30
difficulty: beginner       # beginner | intermediate | advanced
tags: []
objectives: ["…", "…"]
mastery: { recognize: [], explain: [], implement: [], debug: [], design: [], evaluate: [] }
references:
  - { title, author, type, url, section, version, why, free, offline, license, verified: false }
---
```

Never invent a reference. Leave `verified: false` until the link checker confirms the URL.

## 4. Body: the template

Exact H2 headings, in this order (`src/lib/content/template.ts`):

1 `## Why this matters` · (2 is automatic) · 3 `## Where it fits` · 4 `## Intuitive explanation` ·
5 `## Core explanation` · 6 `## Diagrams and flows` · 7 `## Code laboratory` · 8 `## Mental model` ·
9 `## How it works underneath` · 10 `## Misconceptions` · 11 `## In practice` ·
12 `## Design perspective` · 13 `## Exercises` (`<Exercises />`) · 14 `## Quiz` (`<Quiz />`) ·
15 `## Engineering notes` (… then `<KeyPoints />`) · 16 `## Go deeper` (`<References />`) ·
17 `## Checkpoint` (`<Checkpoint>…</Checkpoint>` then `<MasteryChecklist />`).

Awareness lessons use: `Why this matters`, `What it is`, `Example`, `When you will meet this`,
`Quiz`, `Key points`, `Go deeper`.

Use H3 for structure inside a section. Extra H2s produce a linter warning.

## 5. Code, diagrams, components

````mdx
```python run title="aliasing.py"
a = [1, 2]
b = a
b.append(3)
print(a)
```

```output
[1, 2, 3]
```

```mermaid caption="Two names, one list" alt="Names a and b both point to one list object."
flowchart LR
  a([a]) -->|refers to| L["list: 1, 2, 3"]
  b([b]) -->|refers to| L
```
````

- Expected output must come from actually running the code (`scripts/verify-code.mjs` checks it).
  Mark non-deterministic cells `nocheck`.
- Plain fences support `title="…"`, `{1,3-5}` highlights, `diff` and `showLineNumbers`.
- Components (no import needed): `Callout`, `Figure` (+ `slot="guide"` reading guide), `Mermaid`,
  `CodeBlock`, `RunnableCell`, `PyViz`, `Explorer`, `Comparison`, `DecisionTree`, `Stepper`/`Step`,
  `MemoryDiagram`, `Quiz`, `Exercises`, `Flashcards`, `KeyPoints`, `References`, `Checkpoint`,
  `MasteryChecklist`.
- Link lessons with `/learn/<stageDir>/<module>/<slug>/`. Links to later lessons must be listed
  in `forwardRefs` or `usedLater`.

## 6. Data files

See the fixture lesson `tests/fixtures/content/stages/1-python/basics/identity-and-membership/`
for complete, valid `quiz.yaml`, `flashcards.yaml` and `exercises.yaml`. Every quiz option needs
an `explanation`; coding/debugging exercises need `lang`, `solution` and `tests`
(pytest-style `test_*` functions); conceptual/design exercises need a model `answer`.

## 7. Check

```
npm run lint:content -- 1-python/basics/identity-and-membership
npm run coverage
npm run dev   # open the lesson, both themes, phone width
```
