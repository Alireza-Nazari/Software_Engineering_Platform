# ADR-0008: File-based extension points for parallel teams

- Status: accepted
- Context: 16+ teams work in parallel worktrees and must never edit the same file.
- Decision: every cross-team integration is a *new file* discovered by convention:
  explorers (`src/components/explorers/<id>/index.tsx`, `import.meta.glob`), panels
  (`src/panels/<surface>/NN-<team>-<name>.astro`), commands (`src/registry/commands/<team>.ts`),
  build hooks (`scripts/{prebuild,postbuild}.d/NN-*.mjs` run by `scripts/run-hooks.mjs`), tests
  (`tests/{unit,e2e}/<team>/`). Islands with fixed prop contracts are replaced in place.
- Consequences: merges are conflict-free by construction; contracts live in `src/contracts/`; changes to shared files go through `docs/integration-notes/<team>.md`.
