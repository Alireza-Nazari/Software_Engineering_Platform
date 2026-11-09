# SE Academy — team contracts

This is the working agreement for the parallel phase. Read it together with `SPEC.md` (the
law). It says **which files each team owns**, the **extension points** that let teams add things
without touching each other's files, and the **final contracts** (props, data shapes, database)
everyone builds against.

Golden rule: **edit only files you own.** If you need a change in a file you do not own, write
it down in `docs/integration-notes/<your-team>.md` (what, where, why) and work around it. The
integrator applies those notes after the merge.

---

## 1. Ownership

Globs are relative to the repository root. "Replace in place" means the file already exists with
a working minimal version and a fixed contract: keep its exports and props, change everything else.

### Shared files nobody edits during the parallel phase

`package.json`, `package-lock.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`,
`PROGRESS.md`, `SPEC.md`, `src/config/**`, `src/contracts/**`, `src/components/mdx/index.ts`,
`src/styles/global.css`, `src/styles/tokens.css`, `src/lib/db/schema.ts`, `.gitignore`,
`coverage/syllabus.json`. Need a dependency, a new token, a new MDX component, a schema change or a
new route? Write an integration note.

Each team records its progress in `docs/progress/<team>.md` (not `PROGRESS.md`) and its decisions
as `docs/decisions/<team>-NNN-<title>.md` (team-prefixed so numbers never collide).

| Team | Owns (globs) |
|---|---|
| **foundation** | everything not listed below, in particular: `src/layouts/**`, `src/components/{shell,ui,mdx,lesson}/**`, `src/lib/{content,curriculum,markdown,registries,ui,prefs}/**`, `src/lib/paths.ts`, `src/scripts/**`, `src/styles/**`, `src/pages/{design/**,about/**,404.astro,icons.svg.ts}`, `src/pages/learn/[stage]/[module]/[lesson]/index.astro`, `src/registry/commands/foundation.ts`, `src/components/explorers/_sample/**`, `scripts/{lint-content,check-coverage,run-hooks,parse-syllabus,build-plan}.mjs`, `scripts/lib/**`, `scripts/prebuild.d/10-coverage.mjs`, `playwright.config.ts`, `tests/{unit,e2e}/foundation/**`, `tests/fixtures/**`, `docs/{CONTRACTS,architecture}.md`, `docs/decisions/00*.md`, `content/README.md` |
| **data** | `src/lib/db/**` **except** `schema.ts`; `src/lib/{mastery,backup,progress,notes}/**`; `src/components/data/**` (replace in place: `LessonTracker.tsx`, `LessonStatus.tsx`, `LessonActions.tsx`, `MasteryChecklist.tsx`); `src/pages/knowledge/**`; `src/pages/settings/**`; `src/panels/*/NN-data-*.astro`; `src/registry/commands/data.ts`; `tests/{unit,e2e}/data/**` |
| **review** | `src/lib/{fsrs,review,assessment}/**`; `src/components/review/**` (replace in place: `Quiz.tsx`, `Exercises.tsx`, `Flashcards.tsx`); `src/pages/review/**`; `src/pages/assessments/**`; `src/panels/*/NN-review-*.astro`; `src/registry/commands/review.ts`; `tests/{unit,e2e}/review/**` |
| **runners** | `src/components/runners/**` (replace in place: `RunnableCell.tsx`); `src/lib/runtimes/**` (keep `loadPython` working or re-export it); `src/workers/**`; `src/pages/playground/**`; `scripts/verify-code.mjs`; `scripts/copy-runtimes.mjs`; `src/registry/commands/runners.ts`; `tests/{unit,e2e}/runners/**` |
| **pyviz** | `src/components/pyviz/**` (replace in place: `PyViz.tsx`); `src/lib/pyviz/**`; explorer folders with `owner: 'pyviz'` (category `python`); `tests/unit/pyviz/**` |
| **lab-ds** | `src/pages/lab/**` (gallery and `/lab/[id]/`); `src/lib/lab/**`; explorer folders in categories `data-structures` and `algorithms`; `tests/{unit,e2e}/lab-ds/**` |
| **lab-sys** | `src/lib/lab-sys/**`; explorer folders in categories `systems`, `networking`, `databases`, `architecture`, `distributed`; `tests/unit/lab-sys/**` |
| **discover** | `src/components/search/**` (replace in place: `SearchTrigger.tsx`, keep `types.ts` props); `src/pages/search/**`; `src/pages/{glossary,graph,resources}/**`; `src/lib/{search,graph,glossary,resources}/**`; `scripts/postbuild.d/10-pagefind.mjs`; `scripts/build-glossary.mjs`; `scripts/prebuild.d/NN-discover-*.mjs`; `src/registry/commands/discover.ts`; `tests/{unit,e2e}/discover/**` |
| **home** | `src/pages/index.astro`; `src/pages/curriculum/**`; `src/pages/learn/[stage]/index.astro`; `src/pages/learn/[stage]/[module]/index.astro`; `src/pages/{cheatsheets,projects,coverage}/**`; `src/components/home/**`; `src/panels/dashboard/NN-home-*.astro`; `content/projects/**`; `src/registry/commands/home.ts`; `tests/{unit,e2e}/home/**` |
| **offline** | `src/components/offline/**` (replace in place: `OfflineIndicator.tsx`, `HeadExtras.astro`, `BodyExtras.astro`); `src/pages/offline/**`; `src/sw/**`; `public/manifest.webmanifest`; `public/pwa/**`; `scripts/build-sw.mjs`; `scripts/build-offline-zip.mjs`; `scripts/postbuild.d/50-*.mjs` and later; `offline/**` (launchers, README-OFFLINE.md); `.github/**`; `lighthouserc.*`; `src/panels/settings/NN-offline-*.astro`; `src/registry/commands/offline.ts`; `tests/{unit,e2e}/offline/**` |
| **content teams** | exactly the module folders assigned to them: `content/stages/<stageDir>/<module>/**`. Stage-level files (`content/stages/<stageDir>/stage.mdx`, `exam*.yaml`) belong only to a team whose assignment names them. |
| **planning teams** | exactly one file each: `coverage/plan/stage-N.yaml` (N = 2…9) |

Generated, never committed (gitignored): `coverage/plan.json`, `coverage/coverage.json`,
`coverage/report.md`, `coverage/traceability.md`, `public/runtimes/`, `dist/`. Regenerate with
`npm run syllabus` / `npm run coverage` (ADR-0009).

---

## 2. Extension points (add things without editing shared files)

| You want to… | Do this | Discovered by |
|---|---|---|
| add a page/route | create a new file under the `src/pages/` folder you own | Astro file routing |
| add an explorer | create `src/components/explorers/<id>/index.tsx` exporting `meta: ExplorerMeta` and a default component (`ExplorerProps`). Folder name = `meta.id`. Copy `_sample/`. | `src/lib/registries/explorers.ts` (server, meta) and `ExplorerHost.tsx` (client, lazy chunk per explorer) |
| put UI on another team's page | create `src/panels/<surface>/NN-<team>-<name>.astro` (surfaces: `dashboard`, `settings`, `lesson-end`, `knowledge`), optionally `export const panel: PanelMeta` | `src/components/shell/PanelSurface.astro` (sorted by file name) |
| add Cmd-K commands | create `src/registry/commands/<team>.ts` exporting `commands: CommandSpec[]` (ids `"<team>.<name>"`) | `src/lib/registries/commands.ts` |
| add a build step | create `scripts/prebuild.d/NN-<team>-<name>.mjs` or `scripts/postbuild.d/NN-<team>-<name>.mjs` (Node ESM, run from the repo root, non-zero exit fails the build) | `scripts/run-hooks.mjs` |
| add unit tests | `tests/unit/<team>/*.test.ts(x)` | `vitest.config.ts` |
| add e2e tests | `tests/e2e/<team>/*.spec.ts` | `playwright.config.ts` |
| style your component | Tailwind utilities (mapped to tokens, see §6) or a CSS file / `<style>` next to your component | Vite |

Build order: `npm run build` = `npm run syllabus` → `prebuild.d/*` → `astro build` → `postbuild.d/*`
(currently `10-pagefind`; offline adds `50-build-sw` etc.).

---

## 3. Routes (final)

All routes from SPEC Part 9 exist now (`src/config/nav.ts`). Stubs render a designed placeholder
via `RoutePlaceholder.astro`; the owner replaces the whole file.

| Route | Owner | | Route | Owner |
|---|---|---|---|---|
| `/` | home | | `/glossary/` | discover |
| `/curriculum/` | home | | `/graph/` | discover |
| `/learn/<stageDir>/` | home | | `/resources/` | discover |
| `/learn/<stageDir>/<module>/` | home | | `/search/` (+ `/search/quick-links.json`) | discover |
| `/learn/<stageDir>/<module>/<lesson>/` | foundation (layout); content teams (MDX) | | `/cheatsheets/` (+ `[...path]`) | home |
| `/review/` | review | | `/projects/` (+ `[slug]`) | home |
| `/assessments/` (+ `[...path]`) | review | | `/coverage/` | home |
| `/lab/` (+ `/lab/[id]/`) | lab-ds | | `/settings/` | data |
| `/playground/` | runners | | `/design/`, `/design/legend/`, `/about/`, `/404` | foundation |
| `/knowledge/` | data | | `/offline/` | offline |

URLs always end with `/` (`trailingSlash: 'always'`). Build internal links with `href()` from
`src/lib/paths.ts` (respects `base`, needed by the offline zip) or the curriculum helpers
(`stageHref`, `moduleHref`, `lessonHref`).

---

## 4. Content (for content teams)

Full authoring guide: `content/README.md`. Summary:

```
content/stages/<stageDir>/<module>/<lesson>/
  index.mdx         front matter (src/lib/content/schema.ts → lessonFrontmatterSchema) + body
  quiz.yaml         { questions: [...] }      quizFileSchema
  flashcards.yaml   { keyPoints: [...], cards: [...] }  flashcardsFileSchema
  exercises.yaml    { exercises: [...] }      exercisesFileSchema
  glossary.yaml     { terms: [...] }          glossaryFileSchema (optional)
  *.py, *.sql, *.svg, *.png                   assets (optional)
```

- The folder path must match a lesson in `coverage/plan.json` (`s<stage>/<module>/<lesson>`);
  `id`, `code`, `stage`, `module`, `slug`, `order` in front matter must equal the plan.
- Body = the H2 sections of `src/lib/content/template.ts`, in order, with those exact headings.
  Section 2 (objectives and prerequisites) is inserted automatically after "Why this matters".
- `npm run lint:content -- <path>` must be clean before you mark a lesson `status: complete`.
- Lessons without MDX render as "Not yet written". Never commit placeholder MDX.

The worked fixture `tests/fixtures/content/stages/1-python/basics/identity-and-membership/`
passes the linter with zero findings and shows every component in place.

---

## 5. Component contracts

### 5.1 MDX components (available in every lesson without imports)

Types: `src/contracts/mdx.ts`. Map: `src/components/mdx/index.ts`.

| Component | Props | Notes |
|---|---|---|
| `<Callout>` | `type: 'note'\|'tip'\|'warning'\|'misconception'\|'design'\|'deeper'\|'still-confused'`, `title?`, `collapsible?`, `open?` | deeper/still-confused collapse by default |
| `<Figure>` | `caption`, `alt?`, `src?`, `download? = true`, `id?`, `wide?`; named slot `guide` | numbered, SVG/PNG download |
| `<Mermaid>` | `code`, `alt?`, `caption?`, `title?` | also from ` ```mermaid caption="…" alt="…" ` |
| `<CodeBlock>` | `code`, `lang`, `title?`, `highlight?` (`"1,3-5"`), `diff?`, `showLineNumbers?` | fences support the same via meta |
| `<RunnableCell>` | `lang: 'python'\|'sql'\|'ts'`, `code`, `expected?`, `setup?`, `seed?`, `title?`, `nocheck?` | from ` ```python run ` + ` ```output ` |
| `<PyViz>` | `code`, `title?` | |
| `<Explorer>` | `id`, `caption?`, `...initialProps` (JSON) | unknown ids render "not available yet" |
| `<Quiz>` | `lesson?`, `questions?`, `title?` | reads `quiz.yaml` |
| `<Exercises>` | `lesson?`, `ids?`, `exercises?` | reads `exercises.yaml` |
| `<Flashcards>` | `lesson?` | reads `flashcards.yaml` |
| `<KeyPoints>` | `lesson?`, `points?` | key points of `flashcards.yaml` |
| `<References>` | `lesson?`, `items?` | front matter `references` |
| `<Checkpoint>` | `title?`; children = Markdown list | |
| `<MasteryChecklist>` | `lesson?` | front matter `mastery` |
| `<Comparison>` | `caption?`, `columns`, `rows: {label, cells}[]`, `recommend?` | cells are inline Markdown |
| `<DecisionTree>` | `title?`, `root: DecisionNode` | leaves may link a lesson id |
| `<Stepper>` / `<Step>` | `title?` / `title` | progressive enhancement |
| `<MemoryDiagram>` | `alt`, `frames: {label?, names: {name, ref?, state?}[]}[]`, `objects: {id, type, note?, value?, items?, state?}[]`, `legend?` | build-time names→objects SVG (SPEC 6.1/7.2); `items` entries are `'text'` or `{ ref, label?, state? }`; `state: 'changed'\|'new'\|'garbage'`; compact layout below 640 px. Recipes: `docs/golden-lesson.md` §5 |

### 5.2 Islands replaced in place

Types: `src/contracts/islands.ts`. The `.astro` wrappers (foundation) load lesson data at build
time, pre-render all Markdown to HTML and hydrate these React islands:

| Island | Props | Owner |
|---|---|---|
| `src/components/runners/RunnableCell.tsx` | `RunnableCellIslandProps` (children = highlighted code, `runtimeBase`) | runners |
| `src/components/pyviz/PyViz.tsx` | `PyVizIslandProps` | pyviz |
| `src/components/review/Quiz.tsx` | `QuizIslandProps` | review |
| `src/components/review/Exercises.tsx` | `ExercisesIslandProps` | review |
| `src/components/review/Flashcards.tsx` | `FlashcardsIslandProps` | review |
| `src/components/data/MasteryChecklist.tsx` | `MasteryChecklistIslandProps` | data |
| `src/components/data/LessonTracker.tsx`, `LessonStatus.tsx`, `LessonActions.tsx` | `LessonSlotProps` | data |
| `src/components/search/SearchTrigger.tsx` | `SearchTriggerProps` (`quickLinksUrl`, `base`) | discover |
| `src/components/offline/OfflineIndicator.tsx` | none | offline |
| `src/components/offline/HeadExtras.astro`, `BodyExtras.astro` | none | offline |

Lesson context: the lesson route sets `Astro.locals.lesson: LessonRenderContext`
(`src/contracts/lesson.ts`) before rendering MDX.

### 5.3 Explorer contract

`src/contracts/explorer.ts`: `ExplorerMeta { id, title, summary, category, stage, lessons?, tags?, height?, owner }`,
`ExplorerProps<Initial> { initial, standalone? }`. The default export receives the MDX props
(minus `id`, `caption`) as `initial`. Explorers must work with keyboard only, respect
`prefers-reduced-motion`, use tokens only, and render well from 320 px wide.

---

## 6. Design system

- Tokens: `src/styles/tokens.css` (CSS variables, light + dark). Shown on `/design`.
  Contrast and color-vision tests: `tests/unit/foundation/tokens.test.ts`.
- Tailwind v4 utilities are mapped to tokens only (the default palette is removed):
  `bg-surface`, `bg-surface-2`, `text-fg`, `text-fg-muted`, `text-fg-subtle`, `border-border`,
  `text-accent`, `bg-accent-soft`, `text-stage-3`, `text-success` …, `font-mono`, `rounded-lg`, `shadow-md`.
- `data-stage="N"` on any element sets `--accent` / `--accent-soft` to that stage's color.
- Shared classes (`src/styles/components.css`): `btn btn-primary|secondary|ghost|danger|accent btn-sm|lg`,
  `icon-btn`, `badge badge-*`, `stage-tile`, `kbd`, `card`, `panel`, `input select textarea label hint`,
  `segmented`, `progress`, `skeleton`, `status-dot`, `empty-state`, `toast`, `table`, `link`, `eyebrow`, `code-chip`.
- Theme: `<html data-theme="light|dark">`, set before first paint; change it with
  `setThemePref()` from `src/lib/prefs`. Listen to `sea:prefs-change` to re-theme canvases.
- Styling rules: no ad-hoc colors (only tokens), no inline `style` except **data-driven custom
  properties** (`style="--value: 42%"`), visible focus (global `:focus-visible` ring), every
  interactive element keyboard-operable, motion only through `--duration-*` tokens (zero under
  `prefers-reduced-motion`), no emoji, no decorative gradients.
- Icons: in `.astro` files use `<Icon name="…" />` (sprite at `/icons.svg`; add names in
  `src/components/ui/icon-set.ts` via an integration note); in React islands import from `lucide-react`.
- Empty, loading and error states: `EmptyState.astro`, `.skeleton`, inline `role="alert"` messages.

---

## 7. Database (Dexie)

Contract: `src/lib/db/schema.ts` (foundation). Store implementation: `src/lib/db/index.ts` (data).

- Database `se-academy`, schema version 1, 14 tables: `progress`, `evidence`, `notes`,
  `bookmarks`, `highlights`, `flashcards`, `reviews`, `quizAttempts`, `exerciseAttempts`,
  `playgroundFiles`, `settings`, `downloads`, `activity`, `milestones`.
- Record types and indexes are in the file. Every mutable record has `updatedAt` (epoch ms);
  user-authored records soft-delete with `deletedAt`. Backup format: `BackupFile`.
  `MERGEABLE_TABLES` merge newest-wins with conflicts listed, `LOG_TABLES` union,
  `LOCAL_ONLY_TABLES` are never exported.
- Migrations: append to `VERSIONS` (never edit a shipped version) — via integration note.
- Store API available now (data team may extend, not break): `getDB()`, `touchLesson(id)`,
  `getProgress(id)`, `recordEvidence(id, kind, value, meta?)`, `bumpActivity(delta)`,
  `saveQuizAttempt(a)`, `saveExerciseAttempt(a)`, `setChecklistItem(id, key, checked)`,
  `getSetting(key)`, `setSetting(key, value)`, `newId()`, `localDay()`.
- Browser only. Never import `src/lib/db` from `.astro` frontmatter; use dynamic
  `import('../../lib/db')` inside islands so pages without islands ship no Dexie.
- Preferences needed before first paint (theme, reading font/size/width, sidebar) live in
  `localStorage` via `src/lib/prefs` (keys in `src/config/site.ts`), not in Dexie.

---

## 8. Curriculum API (build time only)

`src/lib/curriculum/index.ts`: `getPlan`, `getStages`, `getStage`, `getModule`, `getLesson`,
`getAllLessons`, `getLessonsOfModule`, `getLessonsOfStage`, `getPrevNext`, `totalMinutes`,
`formatHours`, `stageHref`, `moduleHref`, `lessonHref`, `STAGE_SHORT_TITLES`.
`src/lib/curriculum/syllabus.ts`: `getSyllabusItem`, `groupSyllabusItems`.
`src/lib/content/written.ts`: `getWrittenLessons()` → Map of lesson id → `draft|complete`.
Coverage data for pages: `coverage/coverage.json` (shape `CoverageReport` in `src/contracts/coverage.ts`).
Never import these from islands (they pull in the 600 KB plan); pass props.

---

## 9. Quality gates (run before every commit)

```
npm run lint:content     # content linter (0 errors)
npm run coverage         # coverage checker (structural errors fail)
npm run check            # astro check: 0 errors, 0 warnings
npm test                 # vitest
npm run build            # full static build + hooks
E2E_CHANNEL=chrome npm run test:e2e   # with a preview of the build running or startable
```
