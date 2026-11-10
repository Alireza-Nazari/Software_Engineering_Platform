---
name: se-academy-project
description: "SE Academy state as of 2026-11-10 pause — what is done, run IDs with args, how to resume"
metadata:
  node_type: memory
  type: project
  originSessionId: 1f54039a-cef6-4c85-9884-0a3b70e5c23f
  modified: 2026-11-10T15:06:00.109Z
---

SE Academy (repo /Users/alireza/Coding/Software_Engineering, spec in SPEC.md). PAUSED on 2026-11-10 at the user's request; they will say when to resume (do not start on your own). Full human-readable state: docs/RESUME.md (commit 2fc5721).

State at pause:
- master: 128 lessons merged, plan 2167 lessons (awareness lessons in stages 3-9 folded, b8cb408). Integration fixes f598662; checks/tests/build passed.
- ~226 lessons drafted+verified on team/l-* branches, none Opus-reviewed or merged. 53 branches end with "WIP: partial lesson draft (paused)" — interrupted drafts, must be finished (not treated as done).
- team/pilot-* (first pilot) branches are superseded: never merge. pilot2 lessons are merged but skipped Opus review: revise in final audit.

Content workflow: script .../workflows/scripts/se-academy-content-wf_89a5a9c4-363.js. Resume each run with resumeFromRunId AND the same args (without args it selects nothing):
A wf_89a5a9c4-363 {stages:[0,1],run:A}; B wf_13d3e0d2-02d {stages:[2],run:B}; C wf_9bac2e95-4dd {stages:[3],run:C}; D wf_c3328718-21e [4] D; E wf_91688c49-05d [5] E; F wf_ecb0add8-cd3 [6] F; G wf_42812fd5-aca [7] G; H wf_0d32c8fd-a37 [8] H; I wf_84e55062-19f [9] I.
Merge step uses lock dir .git/sea-merge-lock (remove if stale). Pipeline queues all drafts before any Opus review, so nothing merges until a run ends.

Pending proposals awaiting user approval: split stages 5/7/8 into several runs (~30-35h total vs ~2 days); merge finished lessons every few hours.
Site preview: dev server is unstable while runs edit files; build a snapshot worktree in the scratchpad and `astro preview` it instead.
Related: [[model-roles]], [[se-academy-build-style]].
