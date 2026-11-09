// Builds the static Pagefind index over dist/ (offline full-text search, SPEC Part 9.11).
// Owner: discover (replace in place to tune flags). Foundation default: index every page
// that carries data-pagefind-body (lesson and content pages); output in dist/pagefind/.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('dist')) {
  console.error('pagefind: dist/ does not exist; run astro build first');
  process.exit(1);
}
const bin = process.platform === 'win32' ? 'node_modules\\.bin\\pagefind.cmd' : 'node_modules/.bin/pagefind';
const res = spawnSync(bin, ['--site', 'dist', '--silent'], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(res.status ?? 1);
