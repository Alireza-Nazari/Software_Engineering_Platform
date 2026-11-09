# Progress — golden-lesson (SPEC Phase 3)

## 2026-11-10

Done (every item below was run or viewed in this session):
- Lesson `s1/basics/mutability-and-aliasing` (1.01.15), `status: complete`: index.mdx (17 sections,
  ~5,250 words), quiz.yaml (9), flashcards.yaml (10 key points + 2 cards), exercises.yaml (7),
  glossary.yaml (9 terms), 5 references (URLs and anchors checked online; O'Reilly via search
  listing because it returns 403 to scripts).
- Code: 11 runnable cells; outputs identical on CPython 3.13.1 and Pyodide (CPython 3.14.2);
  `mypy --strict` clean (mypy 2.4.1); Ruff 0.17.4 / mypy claims in the text checked on demo files.
  Exercise tests pass on solutions and fail on the buggy starters. Quiz output answers re-run.
- `docs/golden-lesson.md`: the standard, the full checklist, annotated excerpts, verification
  procedure, component recipes, known limitations. `docs/CONTRACTS.md` and `content/README.md`
  point to it.
- Shared components improved where the lesson exposed gaps (foundation-owned files):
  new `MemoryDiagram` (wide + compact layouts, non-crossing routes, theme tokens, downloadable);
  Stepper (numbering bug with hidden steps; no control jump); Callout (Markdown titles, wrap);
  Comparison (dense tables, sticky row labels); Mermaid (natural width — fixes 300 px renders);
  TOC rail (H3s collapse to active section, rail follows); Exercises/Quiz (phone overflow, list
  markers); PyViz wrapper `not-prose`; figure download picks the visible SVG.
- Screens checked with Playwright at 1440 px and 390 px, light and dark: no horizontal page
  scroll at 390 px; PyViz traced the stepper program in the browser with no console errors.
- Gates: lint-content 0/0, coverage green (Stage 1: 3/496 items, 1/194 lessons), astro check
  0 errors / 0 warnings, Vitest 50/50, build green (829 pages + Pagefind).

Open:
- PyViz is still the minimal island (no heap arrows) — pyviz team.
- No automated code verifier yet — runners team (`scripts/verify-code.mjs`).
- `/design` does not show MemoryDiagram yet.
