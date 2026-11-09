// Prebuild: regenerate coverage/coverage.json (read by /coverage and stage pages at build time).
// Fails the build on structural coverage errors (unassigned syllabus records, orphan lessons,
// complete lessons failing the linter). Owner: foundation.
import { spawnSync } from 'node:child_process';
const res = spawnSync(process.execPath, ['scripts/check-coverage.mjs', '--quiet'], { stdio: 'inherit' });
process.exit(res.status ?? 1);
