# Integration notes — home

Nothing in shared files was edited. Items for the integrator:

1. **Dashboard panel order.** Home panels: `10-home-next` (span 2), `25-home-due-fallback`
   (span 1), `26-home-activity-fallback` (span 2), `30-home-weak` (span 1). With review's
   `20-review-due` (span 1) and data's `20-data-activity` (span 2) the dashboard reads:
   row 1 recommendations + today's reviews, row 2 activity + weak topics. Home's CSS sets
   `grid-auto-flow: dense` on the dashboard grid and hides empty `.panel-slot`s
   (`.home-dashboard .panel-slot:not(:has(*))`) so the fallbacks leave no gap when the owners'
   panels are present. If review or data rename their panel files, keep the prefixes
   `NN-review-` and `NN-data-activity` (the fallbacks detect them by file name).

2. **Data-change event.** Home islands refresh on `sea:data-change` (window event and
   BroadcastChannel of that name, as implemented on `team/data`). Home's milestone checklist
   dispatches `sea:data-change` with `{ table: 'milestones' }` after a write.

3. **Command icons.** `src/registry/commands/home.ts` uses the lucide name `ListFilter`; the
   palette (discover) resolves icons by lucide name. If it only resolves a fixed set, add it there.

4. **Dev server in worktrees.** `astro dev` 403s on `/@fs/.../node_modules/...` when
   `node_modules` is a symlink outside the worktree; build + preview works. If wanted,
   `vite.server.fs.allow` could include the real node_modules path (astro.config.mjs, foundation).

5. **Playwright webServer.** `astro preview` (Astro 7) daemonizes and exits, so Playwright's
   `webServer` reports "exited early" unless a preview is already running on `E2E_PORT`
   (then `reuseExistingServer` picks it up). Foundation may want `astro preview --foreground`
   if that flag exists in the installed version, or a node static server.
