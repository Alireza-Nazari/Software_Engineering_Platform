---
name: no-paid-api
description: "Never use paid API keys (Anthropic/OpenAI); only the user's Claude Code and ChatGPT/Codex subscription logins"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 1f54039a-cef6-4c85-9884-0a3b70e5c23f
  modified: 2026-11-11T14:05:36.661Z
---

Never use API keys or per-token paid APIs (no ANTHROPIC_API_KEY, no OPENAI_API_KEY, no SDK calls billed by token). Run Claude work through Claude Code (subscription) and Codex through `codex exec` logged in with ChatGPT.

**Why:** the user explicitly said "do not use API" (2026-11-11). They want costs limited to their existing plans.

**How to apply:** if a plan hits its usage cap, wait for the reset (or fall back to the other subscription); never set an API key or switch Codex to API-key login to get around it. Tell workflow agents the same rule. Related: [[model-roles]].
