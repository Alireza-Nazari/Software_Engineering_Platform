# lab-ds-001: Explorers replay precomputed step traces

Status: accepted (2026-11-10)

## Context
SPEC 7.2 asks for explorers where the learner can insert, remove, search and step, with an
explanation for each step, keyboard access and reduced-motion support. Fourteen explorers had to
share one interaction model and be testable without a DOM (Vitest runs in `node`).

## Decision
Every operation is a pure function `(state, input) => Op<S>` that returns the full list of frames
(state snapshot, one-sentence title, optional detail, marks, pointers, pseudo-code line). One hook
(`useTrace`) replays frames; the next operation always starts from the last frame (the
"committed" state). Marks are semantic roles (`active`, `compare`, `found`, …) mapped to design
tokens in one stylesheet.

## Consequences
- Stepping backwards is free; tests assert on final states and on every frame.
- Memory per operation is O(frames × state). Explorers cap sizes (31 BST nodes, 16 sort values,
  10 graph vertices) to keep drawings readable, which also bounds this.
- Color is never the only cue: each step's text names the elements involved, legends label marks,
  and removed elements are dashed.
