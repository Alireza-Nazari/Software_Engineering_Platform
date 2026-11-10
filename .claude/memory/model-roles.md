---
name: model-roles
description: For SE Academy workflows use Sonnet as the main worker, Opus only as consultant/checker, and offload bulk work to the Codex CLI
metadata:
  type: feedback
---
From 2026-11-10 on:
- **Workers:** set `model: 'sonnet'` on workflow worker agents.
- **Opus:** use it only for consulting (hard design calls) and for checking, review and audit stages.
- **Codex CLI:** the user has it (codex-cli 0.166.0 at /opt/homebrew/bin/codex, logged in). Offload bulk generation such as drafting lessons to it via `codex exec` so fewer Claude tokens are used; Claude agents then review and verify the output. Always use Codex's best model: `-m gpt-6-astra -c model_reasoning_effort='"xhigh"'` (tested working 2026-11-10). Launch it detached (nohup ... ; echo $? > codex.done) and wait for codex.done with a python polling loop. Sonnet agents that start Codex with run_in_background ended their turn before Codex finished.
- **Waiting:** do not start building until the user says so.

**Why:** the user wants to cut token cost on a very large build (2,234 planned lessons) while keeping quality.
**How to apply:** in workflow scripts, Sonnet agents run `codex exec` for drafts, then Opus checker agents verify accuracy, run the code and check the template. See [[se-academy-project]] and [[se-academy-build-style]].
