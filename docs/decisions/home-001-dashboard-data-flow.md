# home-001 — Dashboard data flow: static shell, memoized snapshot, compact lesson index

Status: accepted (2026-11-10)

## Context
The dashboard, explorer and stage/module pages must show learner data (IndexedDB, browser only)
on statically built pages, without shipping the 600 KB plan to the browser and without each
island opening the database separately.

## Decision
- Pages are server-rendered with everything that does not depend on the learner (new-learner
  state, curriculum facts, stage rows). Islands only add learner data.
- `src/components/home/learner.ts` exposes `loadSnapshot()` (one memoized read of progress,
  attempts, cards, recent activity, milestones and two settings) and `loadLessonIndex()` (fetch
  of `/curriculum/lessons.json`, ~80 KB, only when the learner has data or recommendations need
  it). Dexie is imported dynamically.
- All analytics (mastery-weighted progress, due counts, weak topics, recommendations with
  reasons, activity summary) are pure functions in `model.ts`, unit-tested.
- Mastery-weighted progress uses level weights none 0, introduced 0.05, learning 0.25,
  practiced 0.5, proficient 0.8, mastered 1 (SPEC 10.1: progress from mastery, not page views).
- Explorer filtering is a vanilla progressive-enhancement script over the server-rendered tree
  (no React for 707 rows).

## Consequences
New learners see a complete page with no layout shift and no JSON fetch. Returning learners
get one IndexedDB read and one cached JSON fetch per page. Levels come from the cached
`progress.level` written by the data team's progress service.
