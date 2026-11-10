# Home team progress

## 2026-11-10 — dashboard, explorer, stage/module pages, cheat sheets, projects, coverage

Branch `team/home`. All work inside home-owned files (docs/CONTRACTS.md §1).

Done and verified in this session (commands run in the worktree):
- **Dashboard** (`src/pages/index.astro`, SPEC 9.1): hero with a "Continue where you left off" /
  "Start here" card, KPI strip (overall mastery-weighted progress, lessons started, proficient or
  better, reviews due, streak; curriculum facts for a new learner), dashboard panels
  (`src/panels/dashboard/10-home-next`, `30-home-weak`) for recommendations with reasons
  (SPEC 10.3) and weak topics, stage progress from mastery with capstone milestone counts, and
  an "Explore" row. Learner data is read client-side from Dexie through one memoized snapshot
  (`src/components/home/learner.ts`); analytics are pure (`model.ts`).
- **Fallback panels** `25-home-due-fallback` and `26-home-activity-fallback` render only when no
  review / data-activity panel exists in `src/panels/dashboard/` (checked at build time), so the
  dashboard is complete on its own and never shows two heatmaps after the merge.
- **Curriculum explorer** (`/curriculum/`): server-rendered tree, filters (stage, status, mastery,
  depth, difficulty, origin) + multi-term search, URL sync, empty state, expand/collapse, mastery
  badges from IndexedDB. `/curriculum/lessons.json`: compact lesson index (~80 KB) for islands.
- **Stage page**: stats, provisional notice, mastery summary, core focus, capstone card, rendered
  `stage.mdx` when present, module roadmap with a per-lesson strip (written / mastery), prev/next.
- **Module page**: lessons with description, minutes, items, difficulty, prerequisites, status and
  mastery badges; mastery summary; cheat-sheet link; prev/next module across stages.
- **Cheat sheets**: `/cheatsheets/` index, `/cheatsheets/<stage>/` and `/<stage>/<module>/`,
  generated from key points + glossary terms; two columns and print button; honest empty state.
- **Projects**: `/projects/` capstone timeline (SPEC Part 11 deliverables as milestones, since no
  `content/projects` exist yet) + mini-projects; `/projects/<slug>/` with the written guide when
  present, else a "guide not yet written" notice; milestone checklist saved to Dexie `milestones`.
- **Coverage** (`/coverage/`): ring, per-stage table, written-lesson table, linter findings,
  structural errors; states plainly that the curriculum is not complete.
- Commands: `src/registry/commands/home.ts`.

Checks: `npx astro check` 0 errors / 0 warnings; `npx vitest run` 68/68 (home: 18);
`npx astro build` green (941 pages); `E2E_PORT=4412 E2E_CHANNEL=chrome npx playwright test
tests/e2e/home` 10/10 (desktop + mobile), foundation e2e still 9 passed / 1 skipped.
Visual pass with Playwright at 1440 px and 390 px in light and dark, new and seeded learner.

Not done / open:
- No written capstone guides in `content/projects/` (content work; the pages render them when
  they land). Mini-projects: none yet.
- Mastery levels are read from the cached `progress.level` (kept fresh by the data team's
  progress service); the dashboard does not recompute mastery itself.
- `astro dev` in a worktree cannot serve the symlinked `node_modules` (Vite fs.allow); visual
  checks used `astro build` + `astro preview`.
