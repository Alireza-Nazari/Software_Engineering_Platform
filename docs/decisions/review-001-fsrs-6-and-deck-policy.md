# review-001 — FSRS-6 via ts-fsrs 6, and how cards enter the deck

Status: accepted (2026-11-10)

## Context

SPEC 10.2 asks for FSRS (preferred) as a pure, tested module with a daily queue, new-card
limits, review history, and cards generated from key points, editable, suspendable, plus custom
cards. The installed `ts-fsrs` is 6.0.0, whose `DefaultScheduler()` defaults to FSRS-7 (which
adds a `stabilityFast` field). The database contract (`FsrsState` in `src/lib/db/schema.ts`)
mirrors the FSRS-6 card fields.

## Decision

- Use `DefaultScheduler({ version: 'FSRS-6' })` so every scheduler field maps 1:1 onto
  `FsrsState` without a schema change. Learning steps 1m/10m, relearning 10m, max interval
  100 years, fuzz on (deterministic: seeded by card id + reps, so tests and undo are stable).
  Desired retention is a learner preference (70–97 %, default 90 %).
- `src/lib/srs/scheduler.ts` is the only module that touches ts-fsrs; it converts at the
  boundary (epoch ms ⇄ Date, snake_case ⇄ camelCase) and takes `now` as an argument.
- Queue rules (`src/lib/srs/queue.ts`): learning cards due at their exact time, review cards due
  for the whole local day, new cards limited per day by counting today's first reviews, most
  overdue first, one new card after every four reviews, 20-minute learn-ahead at the end.
- Cards join the deck when the learner **opens** a lesson (setting `review.autoAddCards`, on by
  default), or explicitly with "Add to review". Removing a lesson's cards soft-deletes them and
  they are never re-added automatically. Content updates refresh unedited cards; edited cards keep
  the learner's text (and can be reverted).
- Lesson card HTML is published at build time in `/review/deck.json`; learner-written text is
  rendered with a tiny escaped Markdown subset (`src/lib/srs/markdown.ts`), never as raw HTML.

## Consequences

- Moving to FSRS-7 later needs a schema version that adds `stabilityFast` and a migration that
  derives it (ts-fsrs documents the FSRS-6 → 7 migration).
- Opening a lesson is enough to enroll its cards; the new-card limit keeps the daily load bounded.
