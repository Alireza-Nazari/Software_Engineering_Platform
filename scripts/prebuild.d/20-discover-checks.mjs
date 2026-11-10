// Prebuild: validate the glossary and the knowledge graph (prerequisite cycles, empty terms).
// Warnings are reported by `node scripts/build-glossary.mjs` / `build-graph.mjs`; here only
// errors fail the build. Owner: discover.
import { spawnSync } from 'node:child_process';

let status = 0;
for (const script of ['scripts/build-glossary.mjs', 'scripts/build-graph.mjs']) {
  const res = spawnSync(process.execPath, [script, '--quiet', ...(script.includes('graph') ? ['--no-layout'] : [])], { stdio: 'inherit' });
  if (res.status !== 0) status = res.status ?? 1;
}
process.exit(status);
