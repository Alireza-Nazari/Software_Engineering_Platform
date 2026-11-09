// Runs every script in scripts/<phase>.d/ in filename order (e.g. 10-coverage.mjs,
// 50-build-sw.mjs). This is the extension point that lets teams add build steps without
// editing package.json (docs/CONTRACTS.md §Build hooks). Each hook is a Node ESM script run
// in its own process from the repository root; a non-zero exit fails the build.
//   node scripts/run-hooks.mjs prebuild|postbuild
// Owner: foundation.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const phase = process.argv[2];
if (!phase || !/^[a-z-]+$/.test(phase)) {
  console.error('usage: node scripts/run-hooks.mjs <phase>');
  process.exit(2);
}
const dir = join(ROOT, 'scripts', `${phase}.d`);
const hooks = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d{2}-[a-z0-9-]+\.mjs$/.test(f)).sort() : [];
for (const hook of hooks) {
  const t0 = performance.now();
  const res = spawnSync(process.execPath, [join(dir, hook)], { cwd: ROOT, stdio: 'inherit', env: process.env });
  const ms = Math.round(performance.now() - t0);
  if (res.status !== 0) {
    console.error(`[${phase}] ${hook} failed (exit ${res.status ?? res.signal}) after ${ms} ms`);
    process.exit(res.status ?? 1);
  }
  console.log(`[${phase}] ${hook} ok (${ms} ms)`);
}
