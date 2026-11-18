---
name: token-saving-same-quality
description: "Always run SE Academy content work in the token-saving mode, never at the cost of quality"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 1f54039a-cef6-4c85-9884-0a3b70e5c23f
  modified: 2026-11-14T06:56:59.798Z
---

Always use the low-token pipeline for SE Academy lessons, and never trade quality for tokens.

**Why:** the user's Claude plan limits are the bottleneck; they asked twice (2026-11-13, 2026-11-14) to keep the token-saving approach with no quality loss.

**How to apply:** use the content workflow in the repo (.claude/workflows/se-academy-content-wf_89a5a9c4-363.js) which already has: merges and lesson selection as scripts (scripts/merge-lessons.mjs, scripts/select-lessons.mjs) run by haiku; docs/review-rubric.md instead of the long docs; per-lesson filtered checks; Opus reviewing short lessons in groups of 3 with independent scores; Codex doing drafts, self-checks and fixes when it has usage (noCodex only while Codex is limited). Keep Opus review of every lesson and the below-8 revision. Avoid restarts (they waste work). Related: [[se-academy-project]], [[model-roles]], [[no-paid-api]].

2026-11-18 update: user asked to lean heavily on Codex (latest Astra = gpt-6-astra) with no quality loss. Default now = codexOnly runs + background drafter with the third rubric self-review pass; Claude never drafts or polls Codex unless Codex is out of usage (then noCodex).
