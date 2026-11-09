# Architecture

SE Academy is a static site that becomes an offline application in the browser. There is no
server in the core product; "backend" work happens at build time (Node) and "runtime" work
happens in the learner's browser (islands, workers, IndexedDB). Decisions: `docs/decisions/`.

## C4 level 1 — system context

```mermaid
flowchart LR
  learner(["Learner (browser or PWA)"]) -->|reads, practices, reviews| sea["SE Academy static app"]
  sea -->|stores progress, notes, cards| idb[("IndexedDB on the device")]
  author(["Authors and agents"]) -->|MDX + YAML lessons, plans| repo["Git repository"]
  repo -->|npm run build| sea
  tutor["AI tutor provider (optional, off by default)"]:::external
  sea -.->|only if the learner enables it| tutor
  classDef external stroke-dasharray: 5 4
```

## C4 level 2 — containers

```mermaid
flowchart TB
  subgraph build["Build time (Node, npm run build)"]
    syl["parse-syllabus + build-plan"] -->|syllabus.json, plan.json| astro["astro build (MDX, Shiki, remark plugins)"]
    lint["lint-content + check-coverage"] -->|coverage.json| astro
    astro -->|dist/| post["postbuild hooks: Pagefind, service worker, offline zip"]
  end
  subgraph browser["Runtime (browser)"]
    html["Static HTML pages + CSS (tokens)"] --> islands["React islands (quiz, runners, explorers, palette)"]
    islands -->|Dexie| idb[("IndexedDB")]
    islands -->|Web Worker| py["Pyodide / sql.js / TS runtimes (/runtimes/)"]
    sw["Service worker"] -->|precache per stage| cache[("Cache Storage")]
    html --> sw
  end
  post --> html
```

## Source layout

| Layer | Path | Notes |
|---|---|---|
| Content | `content/stages/**`, `content/projects/**` | MDX + YAML, validated by zod schemas |
| Curriculum data | `syllabus/`, `coverage/plan/*.yaml` → `coverage/*.json` | generated JSON is gitignored |
| Contracts | `src/contracts/**`, `src/lib/content/schema.ts`, `src/lib/db/schema.ts` | the cross-team API |
| Domain logic | `src/lib/**` | pure modules, unit-tested (FSRS, mastery, backup, registries) |
| Persistence | `src/lib/db/**` | Dexie, browser only |
| UI | `src/layouts`, `src/components/**`, `src/styles/**`, `src/pages/**` | Astro + React islands |
| Tooling | `scripts/**`, `tests/**` | Node ESM scripts, Vitest, Playwright |

## Rendering a lesson

```mermaid
sequenceDiagram
  participant R as Lesson route
  participant C as Content collections
  participant L as LessonLayout
  participant M as MDX wrappers
  participant I as Islands (browser)
  R->>C: getEntry(lessons, quizzes, flashcards, exercises)
  R->>R: set Astro.locals.lesson
  R->>L: render(entry) with mdxComponents
  L->>M: Quiz / Exercises / KeyPoints read Astro.locals.lesson
  M->>M: Markdown in YAML rendered to HTML (Shiki)
  M-->>I: serialized props, hydrate on visible
  I->>I: Dexie evidence, Pyodide runs
```

Planned lessons without an MDX file render `NotWritten.astro`: labeled, listing their syllabus
items, excluded from search and never counted by `check-coverage`.

## Extension points

See `docs/CONTRACTS.md` §2: explorer registry, panel surfaces, command registry, build hooks.
