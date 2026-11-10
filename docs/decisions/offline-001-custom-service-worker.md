# ADR offline-001: A small custom service worker with hashed, per-package caches

- Status: accepted (offline team, 2026-11-10)
- Context: SPEC Part 12 requires a precached application with versioned caches and an update
  prompt, plus per-stage content packages that Settings can download, refresh and remove with
  progress bars, where "updates re-fetch only changed files". SPEC Part 13 allows Workbox "or a
  small custom one if per-stage downloads require it; record which in an ADR".
- Decision: a dependency-free worker (`src/sw/sw.js`, ~300 lines) stamped by
  `scripts/build-sw.mjs`, which also writes `dist/offline-manifest.json`.
  - **Packages.** Every file of `dist/` belongs to exactly one package: `app` (every page outside
    `/learn/<stage>/<module>/…`, stage overview pages, `_astro/`, icons, the Pagefind index),
    `runtime:pyodide`, `runtime:sqljs`, and `stage:N` (module and lesson pages, and
    `cheatsheets|assessments/<stageDir>/…`). Sizes today: app 7.6 MB, Pyodide 12.9 MB,
    sql.js 1.4 MB, stages 1.2–8.4 MB; core without runtimes 37.2 MB of the 50 MB budget.
  - **Cache keys carry the content hash**: `<url>?__sea=<sha256[0:16]>`. A cache listing alone
    tells which files are present and current, so status needs no extra index and an update
    fetches only files whose hash changed. Lookups use the exact key, then fall back to any
    copy of the URL (a stale page beats no page).
  - **Caches**: `sea-v1-app-<version>` (one per build, the previous one kept for pages that
    still reference its hashed assets), `sea-v1-pkg-<key>` (shared across builds, pruned on
    activate only where the current copy exists), `sea-v1-pages` (network-first fallback for
    anything outside the manifest, capped at 120), `sea-v1-meta`.
  - **Install** copies unchanged app files from the previous app cache and downloads the rest
    (atomic: a failure aborts the install). Runtimes are fetched in the same install as best
    effort, so Python and SQL cells work offline after the first visit; SPEC "lazy-loaded on
    first use" still holds for the page, which loads them into memory only when a cell runs.
    The worker refuses a manifest whose version differs from its own (a racing deploy), so
    worker, cache and manifest always agree.
  - **Fetch**: files listed in the manifest are cache-first from their package cache; a miss
    goes to the network and the response is stored (a lesson opened online stays available, so
    a stage can be "partly saved"); navigations that fail fall back to `/offline/`.
  - **Downloads run in the page**, not the worker: `src/components/offline/lib/packages.ts`
    fetches with the `x-sea-bypass` header (the worker steps aside), streams for byte-level
    progress, verifies each file's hash against the manifest, writes the same caches and
    deletes the outdated copy. One package at a time, six files in parallel, one retry per
    file; an interrupted download resumes where it stopped.
  - **Updates**: a new `sw.js` (its build stamp changes with any content change) installs in the
    background; the page shows "Update available"; Reload sends `SKIP_WAITING` and reloads on
    `controllerchange`. After an update, stages that were complete are refreshed in the
    background (only changed files). The first install activates immediately and claims the
    page, then shows "Ready to work offline" once.
- Consequences: no Workbox dependency or generated precache list; the worker is readable and
  tested end to end (`tests/e2e/offline/`). The trade-off is owning edge cases Workbox would
  cover (range requests are passed through to the network; opaque cross-origin responses are
  never cached because the academy makes none).
