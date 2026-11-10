# Integration notes — data

Changes outside the data team's files that the integrator (or the named team) should apply.
Nothing here is required for the build to pass; each item improves cross-team wiring.

## 1. Store API extensions (src/lib/db/index.ts — already done, compatible)

- `touchLesson(lessonId, meta?)` — optional `meta` `{ quiz, exercises, cards, minutes }` is stored
  on the "opened" evidence so the mastery engine knows how many exercises must pass.
- `setChecklistItem(lessonId, key, checked, total?)` — optional outcome total.
- New exports: `DATA_EVENT` (`'sea:data-change'`), `emitDataChange(detail)`, `onDataChange(cb)`
  (window event + BroadcastChannel across tabs), `scheduleRecompute(lessonId)`.
- `recordEvidence` (and therefore `saveQuizAttempt` / `saveExerciseAttempt`) and
  `setChecklistItem` now **recompute the cached mastery level** (`ProgressRecord.level`) before
  resolving. Anyone reading `progress.level` (home dashboard, curriculum, graph) gets a fresh,
  evidence-based value. Listen to `sea:data-change` to refresh live.

Please add to `docs/CONTRACTS.md` §7 (foundation): the event name, `onDataChange`, and the two
optional parameters above.

## 2. Review team — evidence the mastery engine reads (SPEC 10.1)

`src/lib/progress/index.ts › buildMasteryInput` reads, per lesson:

| Evidence | Where it comes from | Needed for |
|---|---|---|
| quiz scores | `quizAttempts` rows with `source: 'lesson'` (via `saveQuizAttempt`) | Learning / Practiced / Proficient |
| exercises | `exerciseAttempts` rows (via `saveExerciseAttempt`) | Practiced / Proficient |
| card reviews | `reviews` rows **with `lessonId` set** (rating 2–4 = successful recall; rating 1 with `state: 2` = lapse) | Mastered, decay |
| stage-exam answers | **`recordEvidence(lessonId, 'exam', correct ? 1 : 0, { questionId })` per question, keyed by the lesson the question tests** | Mastered |
| lapses (optional) | `recordEvidence(lessonId, 'lapse', 1, { cardId })` | decay |

`saveQuizAttempt` for exams records evidence under `exam:<stage>:<kind>`, which the engine
ignores; exam questions must ALSO be recorded per lesson as above, otherwise no lesson can reach
Mastered. After writing reviews directly to Dexie, call `scheduleRecompute(lessonId)` (exported
from `src/lib/db`) or `recordEvidence(lessonId, 'review', rating, { cardId })`.

Learning preferences: the settings page already edits `learning.dailyGoalMinutes`,
`learning.newCardsPerDay` and `learning.maxReviewsPerDay` (Dexie `settings`). The review queue
should read them with `getSetting()`; a review panel on the settings surface should not duplicate
these three fields (add e.g. desired retention instead).

## 3. Offline team — settings slot

`/settings/` renders `<PanelSurface surface="settings" />` right after its "Offline" section.
Any file `src/panels/settings/NN-offline-*.astro` (the `<OfflineManager/>`) replaces the
placeholder empty state automatically (detected by file name). Panels get the same card frame as
the built-in sections; export `panel: PanelMeta` to appear in the side navigation (non-offline
panels) — the offline panel is reached through the existing "Offline" link.
Also cache `/knowledge/lessons.json` (prerendered lesson index used by the Knowledge Base and the
Markdown export) with the app shell.

## 4. Home team

- Dashboard panel `src/panels/dashboard/20-data-activity.astro` (span 2): goal ring, streaks,
  weekly time, 26-week heatmap.
- For "overall / stage progress", use `aggregateProgress(lessonIds, levels)` from
  `src/lib/mastery` with `getAllLevels()` from `src/lib/progress` (Introduced counts 0; progress
  never grows from page opens). "Continue where you left off": `getLastOpened()`.

## 5. Foundation

- `LessonLayout.astro`: nothing required. Optional: put `data-print="hide"` on highlight marks'
  toolbar (it is portaled to `<body>`; print CSS in `data.css` already neutralizes marks).
- The old `.notes-drawer-text` rule in `lesson.css` is now unused (drawer uses `.dn-*`).
- Icon names used by `src/registry/commands/data.ts` that may be missing from the palette's
  resolver: `Upload`, `SquarePen`, `Type`, `Target`, `Download`, `FileText`, `NotebookPen`.
