# Progress — lab-sys

## 2026-11-10 — all 16 assigned explorers shipped

Branch `team/lab-sys`. Explorers (all registered through the explorer registry; folder = id):

- Networking (stage 3): `tcp-handshake`, `tls-handshake`, `dns`, `http-request`
- Systems (stage 3): `process-lifecycle`, `race-condition`, `memory-hierarchy`
- Databases (stage 4): `isolation-levels`, `query-plan`, `mvcc`
- Distributed (stage 8): `consistent-hashing`, `token-bucket`, `replication-lag`, `raft`
- Architecture: `estimation-calculator` (stage 8), `architecture-layers` (stage 6)

Each explorer = pure `model.ts` (unit tested) + React view using the shared kit in
`src/lib/lab-sys/` (step controls with play/pause honoring reduced motion, segmented radios,
labeled range fields, explanation card with `aria-live`, stats, event log, responsive sequence
diagram). Every explorer has a lead paragraph, "Try this" prompts, text equivalents for its SVG
(`role="img"` + descriptive `aria-label`), keyboard-operable native controls, tokens-only colors
and no inline styles except data-driven custom properties.

Notable models:
- `isolation-levels`: a small MVCC engine (RU/RC/RR snapshot/SER with simplified SSI) that
  actually runs the five anomaly scenarios; the matrix is computed, not hard-coded, and a test
  asserts it is never weaker than the SQL standard.
- `query-plan`: cost-based planner with PostgreSQL's default cost constants; index → bitmap →
  sequential scan crossover, nested loop vs hash join, top-N via backward index scan.
- `mvcc`: PostgreSQL-style xmin/xmax visibility, snapshots, conflicts, VACUUM.
- `raft`: discrete-event leader election (seeded); tests check election safety over several
  seeds, re-election after leader crash, and no leader without a majority.

Verification run in this session:
- `npx vitest run tests/unit/lab-sys` — 76 tests passed (models + meta + SSR render of every
  explorer embedded/standalone, no emoji, no non-custom-property inline styles, named buttons,
  bad initial props).
- `npx astro check` — 0 errors, 0 warnings.
- `npx astro build` — see the final report of this session.
- Visual checks with Playwright on a local dev page at 1440 px and 360/390 px, light and dark,
  for most explorers. The shared browser was being navigated by other agents at the same time,
  so not every explorer was captured at every size.

Known limitations:
- On phones, the architecture diagram, the replication timeline and 5-lane DNS diagram scroll
  horizontally inside their own region (the page itself never scrolls); text stays readable.
- `meta.lessons` left empty until the stage plans are final (see integration notes).
