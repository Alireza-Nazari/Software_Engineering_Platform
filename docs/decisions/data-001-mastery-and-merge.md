# data-001 — Mastery thresholds and backup merge semantics

Status: accepted (data team, 2026-11-10)

## Context

SPEC 10.1 defines five evidence-based mastery levels but leaves thresholds such as "meaningful
time" and "two reviews at least 7 days apart" open. SPEC 12 requires import with *merge* (newest
wins, every conflict listed) or *replace* (confirmed).

## Decision

Mastery (`src/lib/mastery`, pure, unit-tested):
- Levels are cumulative; graded evidence implies Introduced, but a level counts only if every
  lower level is met.
- Learning: ≥ 5 active minutes (or ≥ 40% of the estimate and ≥ 2 min), or any quiz attempt.
  Active time only accrues while the tab is visible and the learner interacted within 2 minutes.
- Practiced: an exercise attempted AND best quiz ≥ 60%. A lesson with neither quiz nor exercises
  cannot pass Learning by reading.
- Proficient: best quiz ≥ 80%, every exercise passed at least once, all checklist outcomes checked.
- Mastered: ≥ 2 successful card recalls (Hard/Good/Easy) whose first and last are ≥ 7 days apart,
  and the latest answer to every stage-exam question on the lesson correct.
- Decay: ≥ 3 lapses in 30 days drop one level (≥ 6 drop two), never below Learning.
- Progress weights: none/introduced 0, learning 0.2, practiced 0.5, proficient 0.8, mastered 1.
- "Mark as read" exists but never affects mastery.

Merge (`src/lib/backup/merge.ts`, pure, unit-tested):
- Mergeable tables matched by primary key; identical → skipped; only `updatedAt` differs →
  silent update to the newer; any other difference → conflict, default = newer, learner can
  override per record or in bulk. Nothing is written before confirmation.
- Log tables unioned by content hash ignoring auto ids; activity days take the max per counter
  (summing would double count when a backup is re-imported).
- Replace clears exportable tables in one transaction, requires a checkbox, offers a backup first.
- After any import, all cached mastery levels are recomputed.

## Consequences

The review team must record per-lesson exam evidence for Mastered to be reachable
(see `docs/integration-notes/data.md`).
