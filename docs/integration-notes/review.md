# Integration notes — review

Changes the integrator should apply after the parallel phase. The review team touched no shared file.

1. **Ownership glob (docs/CONTRACTS.md §1).** The FSRS module lives in `src/lib/srs/**` (the
   team brief named it so). Add `src/lib/srs/**` to the review row next to
   `src/lib/{fsrs,review,assessment}/**` (`src/lib/review/catalog.ts` and `src/lib/assessment/**`
   are used as listed).

2. **Setting key (src/lib/db/schema.ts).** The review page stores `review.autoAddCards`
   (boolean, default `true`: add a lesson's cards to the deck when the lesson is opened). It works
   today through the `string & {}` branch of `SettingRecord.key`. Please add
   `'review.autoAddCards'` to `SettingKey` and `'review.autoAddCards': true` to `SETTING_DEFAULTS`.
   No schema version change is needed.

3. **Evidence written by review (for the data team's mastery engine, SPEC 10.1).**
   - `review`: value = rating 1–4, `meta: { cardId, state (before), intervalDays (after) }`, one per grade.
   - `lapse`: value 1 when a card in the Review state is graded Again (`meta.cardId`).
   - `quiz` (lesson quiz): written by `saveQuizAttempt` as before (value = whole-quiz score).
   - Topic quizzes: `QuizAttemptRecord.lessonId = "topic:<stage>/<module>"`, question ids
     `"<lessonId>::<questionId>"`, and one extra `quiz` evidence row PER LESSON with that lesson's
     sub-score (`meta: { via, correct, total }`).
   - Exams: `lessonId = "exam:<stage>:<entry|final>"`; for each lesson identified by a composite
     question id or by `concept: <lessonId>`, an `exam` evidence row with the sub-score.
   - "Retry missed" practice rounds are saved with `lessonId = "practice:<lessonId>"` and write
     **no** evidence. The mastery engine must ignore `practice:*` attempts when it computes
     quiz scores (they only update the "latest answer" of each question for the gap report).
   - Exercises: unchanged (`saveExerciseAttempt`). Open questions save `passed: false` on submit
     and a second attempt with `passed: true` only when the learner self-grades "I got it".
   - "Mastered" needs "successful recall across at least two reviews with an interval of at least
     7 days": `cardHealthByLesson()` in `src/lib/srs/stats.ts` already computes `retained`
     (Review state, reps ≥ 2, scheduled_days ≥ 7) per lesson — reuse it.
   - The deck fires `window` event `sea:deck-changed` after every change.

4. **Exam authoring (content/README.md, foundation).** To make exam answers count for a lesson,
   set the question's `concept` to the lesson id (`concept: s1/basics/mutability-and-aliasing`).
   Exams render at `/assessments/exam/<stageDir>/<entry|final>/` from `exam*.yaml`
   (`examFileSchema`); the design exercise uses the rubric.

5. **Offline team.** Precache `/review/deck.json` (all lesson cards with HTML, fetched by
   `/review/`). Without it the review page still works offline but shows lesson cards as plain
   text and cannot auto-add new lessons' cards.

6. **Runners team.** `Exercises.tsx` runs Python tests with `loadPython()` on the main thread
   (no timeout possible: an infinite loop freezes the tab). When the worker runtime exposes
   "run code + tests with a timeout", swap the call in `runTests()` (the RUNNER program returns
   `{ results, stdout }`).

7. **Foundation (mdx.css).** The Quiz option markup is now `<div class="quiz-option">` with the
   input followed by `<label class="quiz-option-label">` (explanations are outside the label so
   they are not part of the accessible name). The existing `.quiz-option*` rules still apply;
   the review CSS adds the rest. The golden-lesson note about option order is handled:
   attempt 1 keeps the authored order, retakes reshuffle with a seed (question id + attempt);
   "all/none of the above" options stay last.

8. **Home team.** `src/panels/dashboard/20-review-due.astro` contributes "Today's review"
   (span 1). It only shows if `src/pages/index.astro` renders `<PanelSurface surface="dashboard" layout="grid" />`.

9. **Discover team (palette).** `src/registry/commands/review.ts` sets `shortcut: 'g r'` on
   "Review due flashcards" (display only, per the contract).

10. **Dev server in worktrees.** With `node_modules` symlinked from the main checkout, `astro dev`
    returns 403 for `/@fs/.../node_modules/...` (Vite `server.fs.allow`), so islands do not hydrate
    in dev. Build + `astro preview` works. Optional fix in `astro.config.mjs`:
    `vite: { server: { fs: { allow: ['..'] } } }` or allow the real node_modules path.
