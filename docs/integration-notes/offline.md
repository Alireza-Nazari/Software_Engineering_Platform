# Integration notes — offline

Changes for the integrator (files the offline team does not own).

1. **package.json scripts** (the build already runs the worker step through the
   `scripts/postbuild.d/50-offline-sw.mjs` hook, so `npm run build` needs no change):
   ```json
   "build:sw": "node scripts/build-sw.mjs",
   "build:zip": "npm run build && node scripts/build-offline-zip.mjs",
   "zip": "node scripts/build-offline-zip.mjs",
   "icons": "node offline/tools/make-icons.mjs",
   "test:e2e:offline": "playwright test tests/e2e/offline",
   "lighthouse": "lhci autorun"
   ```
   For `lighthouse`, add the devDependency `"@lhci/cli": "0.16.0"` (latest on npm on
   2026-11-10). CI currently runs it with `npx --yes @lhci/cli@0.16.0 autorun`; it was **not**
   run locally (the package is not installed and fetching it was not permitted in this session).
   Optionally add `"engines": { "node": ">=22.23.4" }` (Astro 7's minimum; CI uses Node 24).

2. **.gitignore**: add `lighthouse-report/` and `.lighthouseci/` (LHCI output).
   `se-academy-offline.zip` is already ignored.

3. **Settings page (data team)**: keep `<PanelSurface surface="settings" />` on
   `src/pages/settings/index.astro`. The offline panel (`src/panels/settings/50-offline-downloads.astro`)
   renders inside a section with `id="offline"`; the top-bar popover, the update toast and the
   command palette link to `/settings/#offline`. The command "Download everything" links to
   `/settings/?offline=download-all#offline`, which starts the queue on load.
   If the settings side navigation lists panels, use `panel.title` = "Offline".

4. **Command palette (discover)**: `src/registry/commands/offline.ts` uses lucide names
   `HardDriveDownload`, `Download`, `RefreshCw` and the group `Offline`.

5. **Runners team**: every file under `public/runtimes/<name>/` automatically becomes part of
   package `runtime:<name>` (precached in the background, downloadable in Settings). If Pyodide
   packages (micropip wheels, numpy …) are added for offline use, copy them under
   `public/runtimes/pyodide/` and they are picked up with no offline change.
   `public/runtimes/manifest.json` belongs to the `app` package.

6. **Foundation, `playwright.config.ts` / Astro 7 preview**: `astro preview` in Astro 7 starts a
   daemon and returns ("Preview server running at http://localhost:4392 (pid …)"), and when the
   requested port is busy it silently picks the next one. With several worktrees running
   previews, `reuseExistingServer` can attach to *another* checkout's build on 4321. Run the
   suites with an explicit free `E2E_PORT` locally. In CI this is not an issue (fresh runner).

7. **Foundation, CI browsers**: `.github/workflows/ci.yml` runs
   `npx playwright install --with-deps chromium` (matches foundation note 3).

8. **Home / data teams (optional)**: the download status is mirrored, best effort, into the
   Dexie `downloads` table (`DownloadRecord`: key `app` | `stage:N` | `runtime:<name>`,
   status `downloading` | `ready` | `stale` | `error` | `none`). The Cache Storage stays the
   source of truth. Islands can also listen to the window event `sea:offline-change` and read
   `window.__seaOffline.state` (online, worker status, updateReady).

9. **Dexie schema (no change needed)**: `DownloadRecord.kind` has no `search` kind; the search
   index ships inside the `app` package.

10. **Data team, backup README wording**: `offline/README-OFFLINE.md` tells learners to back up
    from "Settings → Backup". Adjust the wording there if the section ends up named differently.

11. **Security / CSP (Phase 7)**: the worker is served at `/sw.js` with scope `/` (or the
    configured `base`). A future CSP needs `worker-src 'self'` and `manifest-src 'self'`.
