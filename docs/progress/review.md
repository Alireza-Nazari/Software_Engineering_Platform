# Progress — review team

## 2026-11-10 — learning engines: FSRS, review, quiz, exercises, assessments

Done (all verified in this session; commands below):

- `src/lib/srs/` — pure FSRS module over ts-fsrs 6 (FSRS-6): scheduling, interval previews,
  retrievability, reset; daily queue with new/review limits, learn-ahead, interleaving; card
  generation from key points + extra cards, content-update reconciliation that respects learner
  edits and deletions, custom cards, filters; safe mini-Markdown for learner text; deck stats
  (true retention, streak, forecast, per-lesson card health). Dexie store: sync, grade (review log
  + `review`/`lapse` evidence + activity), undo, edit, revert, suspend, reset, delete, settings.
- `src/lib/assessment/` — quiz grading, seeded option order per attempt, composite quizzes with
  per-lesson attribution, exercise rules (reveal after attempt, self-grading), mastery gap report
  with recommendations that state their reason (SPEC 10.3).
- `src/lib/review/catalog.ts` — build-time deck, topic quizzes, exams, report metadata.
- Quiz island — per-option explanations, concept/misconception tags on misses, retry-missed
  practice rounds, reshuffled retakes, best score, per-lesson evidence for composite quizzes.
- Exercises island — Python tests in Pyodide with per-test results and captured stdout, Tab
  indentation (Esc+Tab leaves), Ctrl/Cmd+Enter, progressive hints, solutions locked until an
  attempt, self-assessment for open answers, local drafts, stored pass status.
- Flashcards island + lesson-end panel — deck status with add/remove.
- `/review/` — Today (queue, breakdown, tiles, 7-day forecast), session (reveal, 1–4 grading
  with interval previews, Space, U undo, E edit, S suspend, Esc, ? help), Cards (search, filters,
  edit dialog with preview, suspend, reset, remove/delete, new custom card), Statistics, Preferences.
- `/assessments/` (report summary, topic quizzes, stage exam grid), `/assessments/report/`,
  `/assessments/topic/<stage>/<module>/`, `/assessments/exam/<stage>/<kind>/` (no exam files yet,
  so no exam pages are generated).
- Panels: dashboard (today's review), knowledge (flashcards), settings (review preferences).
  Palette commands in `src/registry/commands/review.ts`.

Checks run: `npx astro check` 0 errors / 0 warnings; `npx vitest run` 89/89 (39 review tests);
`npx astro build` complete; `E2E_CHANNEL=chrome npx playwright test tests/e2e/review` 8/8
(desktop + mobile) and the foundation suite still green. UI checked by screenshot at 1440 and
390 px in light and dark.

Not done / next:
- Stage exam content (no `exam*.yaml` exists yet); mock interviews and architecture assessments.
- Python test runs cannot time out until the runners team's worker runtime is wired in.
- FSRS parameter optimisation from the learner's own review log.
