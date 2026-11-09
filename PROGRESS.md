# Progress

Integrator-owned during the parallel phase; teams log in `docs/progress/<team>.md`.

## Phase 0 — Syllabus and plan (done, earlier session)
Syllabus parsed: 10 stages, 78 syllabus modules, 4,814 records (386 awareness). Plan: 707 lessons
(Stages 0–1 hand-designed, 2–9 provisional).

## Phase 1 — Platform skeleton (foundation, 2026-11-10)

Done and verified (commands run in this session):
- Toolchain: Astro 7.4 static + MDX + React 19 islands + Tailwind 4 (tokens only) + unified()
  markdown with remark plugins (runnable cells, Mermaid, lesson template) + Shiki dual themes.
- Design system: `src/styles/tokens.css` (neutrals, semantic, 10 stage accents tuned for
  contrast and color-vision distinctness — 18 token tests), `/design` page with every token and
  component, `/design/legend`. System font stacks (ADR-0006).
- App shell: top bar (search trigger, offline slot, theme menu with no-flash light/dark/system),
  collapsible sidebar driven by the plan, mobile drawer with focus trap and Escape, breadcrumbs.
- Content system: collections for lessons + quiz/flashcards/exercises/glossary YAML, stage
  overviews, exams, projects; lesson layout (header, metadata, sticky TOC with scroll spy,
  prev/next, mastery/notes/bookmark slots, lesson-end panels); "Not yet written" pages for all
  707 planned lessons.
- MDX library with final contracts (`src/contracts/`) and working minimal implementations:
  Callout, Figure, Mermaid, CodeBlock, RunnableCell (Python via Pyodide, SQL via sql.js, TS via
  Sucrase in a worker — Python run verified in the browser), PyViz (settrace stepper), Explorer
  (registry), Quiz, Exercises (Python tests run in Pyodide), Flashcards, KeyPoints, References,
  Checkpoint, MasteryChecklist, Comparison, DecisionTree, Stepper.
- Extension points: explorer registry, panel surfaces, command registry, build hooks.
- Every SPEC Part 9 route exists (stubs with designed empty states).
- Dexie schema contract (14 tables, versioned) + minimal store (6 tests with fake-indexeddb).
- Scripts: lint-content (17-section template, schemas, plan consistency, minimums, forbidden
  content, forward refs), check-coverage (coverage.json, report.md, traceability.md),
  copy-runtimes, run-hooks; pagefind postbuild hook.
- Docs: `docs/CONTRACTS.md`, `docs/architecture.md`, ADR-0001…0013, `content/README.md`.

Checks at the end of the session: `npm run build` green (829 pages + Pagefind), `astro check`
0 errors / 0 warnings, Vitest 50/50, `lint:content` and `coverage` green on the empty content set,
Playwright foundation suite 9 passed / 1 skipped (desktop + mobile, with `E2E_CHANNEL=chrome`).

Open issues:
- No self-hosted web fonts yet (no @fontsource installed) — integration note.
- Playwright bundled chromium 1254 not installed locally; CI must install it.
- Service worker, manifest, offline zip, CI workflow: offline team.
- Mermaid diagrams render client-side (ADR-0004); text is small for wide diagrams.

Next session: parallel phase — 16 teams per docs/CONTRACTS.md.
