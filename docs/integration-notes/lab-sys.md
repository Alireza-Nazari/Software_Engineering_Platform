# Integration notes — lab-sys

No shared file was edited. Everything lab-sys ships lives in:

- `src/components/explorers/<id>/` for the 16 explorers (each: `index.tsx` with `meta` + default
  component, `model.ts` with the pure simulation, optional `style.css`)
- `src/lib/lab-sys/` (shared UI kit `ui.tsx` + `lab-sys.css`)
- `tests/unit/lab-sys/` (model tests + registry/SSR render tests)

The `/lab` gallery and `/lab/<id>/` pages (lab-ds) pick the explorers up through the registry.

## Explorer ids (for content teams: `<Explorer id="…" />`)

| id | category | stage | useful MDX props (`initial`) |
|---|---|---|---|
| `tcp-handshake` | networking | 3 | `scenario: "normal" \| "loss"`, `relative: true`, `step: n` |
| `tls-handshake` | networking | 3 | `mode: "tls12" \| "tls13" \| "tls13-0rtt"` |
| `dns` | networking | 3 | `name: "api.example.org"`, `cache: "cold" \| "warm-tld" \| "warm-answer"` |
| `http-request` | networking | 3 | `preset: "get" \| "post" \| "inject"` |
| `process-lifecycle` | systems | 3 | — |
| `race-condition` | systems | 3 | `mode: "unsafe" \| "lock" \| "atomic"`, `increments: 1 \| 2` |
| `memory-hierarchy` | systems | 3 | `view: "ladder" \| "cache"`, `pattern: "row" \| "column" \| "random"` |
| `isolation-levels` | databases | 4 | `anomaly: "dirty-read" \| "non-repeatable" \| "phantom" \| "lost-update" \| "write-skew"`, `level: "RU" \| "RC" \| "RR" \| "SER"` |
| `query-plan` | databases | 4 | `query: "point" \| "range" \| "join" \| "topn"` |
| `mvcc` | databases | 4 | — |
| `consistent-hashing` | distributed | 8 | `nodes: 1–8`, `vnodes: 1–100` |
| `token-bucket` | distributed | 8 | `capacity: 1–30`, `rate: 0.5–20` |
| `replication-lag` | distributed | 8 | `policy: "round-robin" \| "leader" \| "sticky" \| "sync"` |
| `raft` | distributed | 8 | `seed: number` |
| `estimation-calculator` | architecture | 8 | `preset: "shortener" \| "chat" \| "photos"` |
| `architecture-layers` | architecture | 6 | `style: "layered" \| "clean" \| "hexagonal" \| "cqrs"`, `view: "flow" \| "deps"` |

Invalid or missing props fall back to defaults (tested).

## Requests for the integrator

1. **`meta.lessons` is intentionally empty.** Plans for stages 2–9 are provisional and being
   rewritten by the planning teams, so lesson ids would go stale. Once the stage 3, 4, 6 and 8
   plans are final, either fill `lessons` in each explorer's `meta`, or (better) let the graph
   derive explorer ↔ lesson links from `<Explorer id>` usages in MDX.
2. **Dev server and symlinked `node_modules`.** In a worktree whose `node_modules` is a symlink
   to the main checkout, `astro dev` returns 403 for `/@fs/.../node_modules/@astrojs/react/...`
   (Vite `server.fs.allow`). Builds are unaffected. If worktree development continues, consider
   adding `vite.server.fs.allow: [searchForWorkspaceRoot(process.cwd()), '<repo>/node_modules']`
   in `astro.config.mjs`. lab-sys worked around it with an uncommitted local config.
3. **Dev-only hydration warning in `ExplorerHost`.** When an explorer folder is created while
   `astro dev` is running, the SSR side still renders "not available yet" until the server
   restarts, which logs a hydration mismatch. Production builds are not affected.
4. No new dependencies, tokens, icons or MDX components are needed.

## Notes for lab-ds (gallery)

- Every explorer reserves a realistic `meta.height` (600–760 px) and renders its own
  explanatory lead paragraph plus a "Try this" disclosure (open by default when `standalone`).
- Explorers use the stage accent through `data-stage` on the wrapping element (the MDX
  `Explorer.astro` figure already sets it). Wrap standalone pages in an element with
  `data-stage={meta.stage}` too, otherwise the accent falls back to the link blue.
