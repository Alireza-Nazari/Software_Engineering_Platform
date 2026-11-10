// Postbuild hook: writes dist/offline-manifest.json and dist/sw.js (scripts/build-sw.mjs).
// Runs after 10-pagefind so the search index is part of the "app" package. Owner: offline.
import { spawnSync } from 'node:child_process';

const res = spawnSync(process.execPath, ['scripts/build-sw.mjs'], { stdio: 'inherit' });
process.exit(res.status ?? 1);
