---
name: se-academy-build-style
description: User wants SE Academy built with many parallel agents and work resumed automatically after API limits
metadata:
  type: feedback
---
User asked to build SE Academy with as many parallel agents as possible ("use 16 agents", then "use more agents") and to continue automatically after API errors or rate-limit resets, and to use any MCP/skill that improves the result.

**Why:** they want maximum throughput on a very large build (about 700 lessons plus the platform) and do not want to babysit failures.
**How to apply:**
- Use Workflow fan-outs, with worktree isolation and one branch per team.
- Make retries resilient.
- Resume runs after limits without asking.
- Spec lives in SPEC.md / MASTER-PROMPT.md; see [[se-academy-project]].
