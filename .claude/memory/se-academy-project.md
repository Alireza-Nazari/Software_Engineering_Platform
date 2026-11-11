---
name: se-academy-project
description: "SE Academy state as of 2026-11-10 pause — what is done, run IDs with args, how to resume"
metadata:
  node_type: memory
  type: project
  originSessionId: 1f54039a-cef6-4c85-9884-0a3b70e5c23f
  modified: 2026-11-10T15:06:00.109Z
---

SE Academy (repo /Users/alireza/Coding/Software_Engineering, spec in SPEC.md). Paused 2026-11-10, RESUMED 2026-11-11 at the user's request (see session-2 note at the end; old run IDs below are superseded). Full human-readable state: docs/RESUME.md (commit 2fc5721).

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

2026-11-11 session 2: all 324 team/* branches + main pushed to github.com/Alireza-Nazari/Software_Engineering_Platform (private; local master -> remote main; zsh needs "${b}:refs/..." quoting). 3 junk branches (s5 fastapi depends/fastapi-parameters/response-models) were pushed as cleaned copies; local versions still hold .verify/.checks junk. Workflow script now lives in repo .claude/workflows/ (edited: Select includes unmerged branch lessons, draft skips finished drafts, merge avoids junk history). Old run IDs are NOT resumable (other session). New runs: A wf_d8ac567a-ec8 [0,1]; B wf_adbdb549-3cb [2]; C wf_8f1c8a88-914 [3]; D wf_074c5771-319 [4]; E wf_2683c2f4-9f8 [5]; F wf_8adba196-3d5 [6]; G wf_7028c0f0-f0f [7]; H wf_a1eb544b-ea6 [8]; I wf_3ea701af-fb9 [9]. Resume with scriptPath .claude/workflows/se-academy-content-wf_89a5a9c4-363.js + same args.

2026-11-11 later: user's Mac (16 GB RAM) ran out of memory with 9 parallel runs (~54 agents). User asked for fewer agents. Now ONE run: wf_fa651bdb-d2a, args {stages:[0..9],run:"main",max:6,batch:18} — 6 lessons in flight (user allows 5-10 agents max), each lesson fully drafted/reviewed/revised, merged into master every 18 lessons. Draft agents must not start dev servers/builds/browsers. The 9 session-2 run IDs are superseded. Do not raise concurrency without asking (RAM).
2026-11-11: user allows 8-10 agents total. One workflow caps at 6 (8 CPUs), so TWO runs: main wf_fa651bdb-d2a {stages:[0,1,2,3,4],run:"main",max:5,batch:15} and second wf_fd434e42-023 {stages:[5,6,7,8,9],run:"second",max:5,batch:15}. Never exceed 10 agents total.
2026-11-11 20:08: option 1 adopted. Background Codex drafter scripts/codex-drafter.py runs detached (nohup), 6 Codex drafts at a time, commits "Codex draft <id>" on lesson branches; claims in .git/sea-drafting/; log .git/sea-drafter.log; stop with `touch .git/sea-drafter.stop`. Claude runs (5+5 agents) now verify/review/revise drafted lessons: main wf_b2c15524-a64 {stages:[0..4],run:"main",max:5,batch:15}; second wf_fbe1c590-875 {stages:[5..9],run:"second",max:5,batch:15}. Earlier run IDs superseded. When stopping all work, ALSO stop the drafter (touch stop file, pkill -f "codex exec").
2026-11-11 20:22: user said STOP. Both Claude runs, the background drafter and all Codex jobs stopped; claims cleared; partial work saved as "WIP: partial lesson draft (paused)" commits (66 branches, no junk). master: 188/2167 lessons. To resume (only when the user says): start drafter (nohup python3 scripts/codex-drafter.py --workers 6 --queues 0,1,2,3,4 5,6,7,8,9 &) then two fresh content runs with args main {stages:[0..4],max:5,batch:15} and second {stages:[5..9],max:5,batch:15}.
