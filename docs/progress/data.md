# Progress — data team

## 2026-11-10

Done (verified in this session):
- `src/lib/mastery` — pure five-level engine with explanations, decay, aggregate progress.
- `src/lib/progress` — gathers evidence, recomputes and caches levels, active time, reading
  position, "mark as read", activity stats (streaks, weekly minutes, heatmap model).
- `src/lib/backup` — JSON export, validation, merge planner with conflicts, apply/replace/reset,
  Markdown notes export.
- `src/lib/notes` — notes/bookmarks/highlights CRUD (soft delete + undo), safe Markdown renderer,
  text-quote highlight anchoring, client lesson index.
- `src/lib/db` — change events (window + BroadcastChannel), serialized mastery recompute.
- Islands: LessonTracker, LessonStatus (badge + explanation popover), LessonActions (bookmark,
  notebook drawer with notes/highlights/section bookmarks, selection highlight toolbar),
  MasteryChecklist, MasteryEvidence (lesson-end panel), ActivityPanel (dashboard panel),
  KnowledgeBase, Settings sections (appearance, learning, backup/restore with conflict UI,
  storage, reset).
- Pages: `/knowledge/`, `/knowledge/lessons.json`, `/settings/`. Commands: `registry/commands/data.ts`.
- Tests: 47 Vitest unit tests (`tests/unit/data`), 3 Playwright specs × 2 projects
  (`tests/e2e/data`, run with `E2E_CHANNEL=chrome`).
- Screenshots checked at 1440 and 390 px in light and dark for settings, import review, lesson
  drawer, popover, knowledge base and dashboard panel.

Open:
- Saved diagrams and flashcard editing in the Knowledge Base are not implemented (cards belong to
  the review team's panel on the `knowledge` surface).
- Playground/project file download lives with runners/home; the JSON backup includes playground files.
- No "sync" (SPEC lists it as optional).
