# pyviz-001 — Trace everything up front in a worker; one layout engine for live and static diagrams

Status: accepted (2026-11-10)

## Context
SPEC 6.1 asks for a step-through visualizer with back/forward/play, frames, heap objects and
arrows. SPEC 7.1 asks for frame/object diagrams at each step in lessons (`<MemoryDiagram>`).

## Decision
1. **Record, then replay.** The program runs once under `sys.settrace`; each step stores a full
   snapshot (stack + reachable heap) as JSON. Stepping back is free and deterministic; the UI never
   talks to Python while stepping. Cost: memory proportional to steps × heap size, bounded by a
   600-step limit and 24 items per container.
2. **Identity.** Objects get sequential ids on first sight and the tracer keeps a strong reference
   to each, so `id()` is never reused within a run (two different objects never merge into one
   box). Objects that lose their last name are shown once as "no references left".
3. **Worker with a hard timeout.** A dedicated module worker runs Pyodide; a trace that exceeds
   15 s terminates the worker (a `while True` with a bare `except:` that swallows the step-limit
   exception cannot hang the page). Main-thread fallback when module workers are unavailable.
4. **Inline primitives by default**, with a toggle that draws ints/strs as objects for binding
   lessons (CPython's small-int sharing is then visible and true).
5. **One layout engine** (`src/lib/pyviz/layout.ts`) and one SVG renderer (`MemorySvg.tsx`) for
   both the live visualizer and the build-time `<MemoryDiagram>`, so authored drawings and real
   traces look identical. Colors are `var(--token)` attributes (themes + figure download work).

## Consequences
- Programs that read `input()` must assign values instead (clear error message).
- Very long programs show their first 600 steps with a visible notice.
