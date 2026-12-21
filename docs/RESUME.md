> **Outdated.** This describes 2026-11-10. For the current state, read [`HANDOFF.md`](../HANDOFF.md).

# Paused state (2026-11-10)

Work on lesson content is paused. Nothing is running.

## On master
- 128 lessons written and merged; plan is 2,167 lessons (awareness lessons in stages 3-9 folded, commit b8cb408).
- Platform integration fixes committed (f598662). Checks, 412 unit tests and the build pass.

## On branches (not merged)
- `team/l-<lesson id with / as ->`: one branch per lesson in progress.
  - About 226 lessons are fully drafted by Codex and verified by Sonnet, but not yet Opus-reviewed or merged.
  - 53 branches end with a commit "WIP: partial lesson draft (paused)": these drafts were interrupted and must be finished before review.
- `team/pilot-*` (first pilot): superseded; do not merge, delete during cleanup.

## Pipeline
Codex gpt-6-astra (xhigh) drafts per `docs/codex-brief.md` -> Sonnet verifies and rewrites for beginners -> Opus reviews every lesson -> Sonnet revises below 8 -> merge into master (merge lock `.git/sea-merge-lock`).

## Open decisions
- Split stages 5, 7 and 8 into several runs (about 30-35 h total instead of about 2 days).
- Merge finished lessons every few hours instead of only at the end of each run.
- The five pilot2 lessons skipped the Opus review loop: revise them in the final audit.

## Still to do after content
UI polish pass, CodeMirror editor, stage exams and mock interviews, Lighthouse, offline zip on Windows and Linux, final audit.
