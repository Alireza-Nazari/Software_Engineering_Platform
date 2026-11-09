// Copies the in-browser runtimes from node_modules into public/runtimes/ (gitignored) so
// they are served from our own origin and precached for offline use (SPEC Part 12/13).
//   public/runtimes/pyodide/  pyodide.mjs, pyodide.js, pyodide.asm.mjs, pyodide.asm.wasm,
//                             python_stdlib.zip, pyodide-lock.json
//   public/runtimes/sqljs/    sql-wasm.js, sql-wasm.wasm (+ browser build)
//   public/runtimes/manifest.json  versions, files, sizes and sha256 (used by the offline team)
// Idempotent: a file is copied only when missing or different in size/mtime.
// Owner: foundation (runners may extend the file list; record it in docs/CONTRACTS.md).
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'runtimes');
const quiet = process.argv.includes('--quiet');

const RUNTIMES = [
  {
    name: 'pyodide',
    pkg: 'pyodide',
    from: '',
    files: ['pyodide.mjs', 'pyodide.js', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'],
  },
  {
    name: 'sqljs',
    pkg: 'sql.js',
    from: 'dist',
    files: ['sql-wasm.js', 'sql-wasm.wasm', 'sql-wasm-browser.js', 'sql-wasm-browser.wasm'],
  },
];

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

const manifest = { generated: new Date().toISOString(), runtimes: {} };
let copied = 0;
let failed = false;
for (const rt of RUNTIMES) {
  const pkgDir = join(ROOT, 'node_modules', rt.pkg);
  if (!existsSync(pkgDir)) {
    console.warn(`copy-runtimes: ${rt.pkg} is not installed; skipping (runnable cells will report the runtime as unavailable).`);
    failed = true;
    continue;
  }
  const version = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version;
  const dest = join(OUT, rt.name);
  mkdirSync(dest, { recursive: true });
  const entry = { version, files: [] };
  for (const f of rt.files) {
    const src = join(pkgDir, rt.from, f);
    if (!existsSync(src)) {
      console.warn(`copy-runtimes: missing ${rt.pkg}/${rt.from ? rt.from + '/' : ''}${f}`);
      failed = true;
      continue;
    }
    const out = join(dest, f);
    const s = statSync(src);
    const same = existsSync(out) && statSync(out).size === s.size && statSync(out).mtimeMs >= s.mtimeMs;
    if (!same) {
      copyFileSync(src, out);
      copied++;
    }
    entry.files.push({ path: `runtimes/${rt.name}/${f}`, bytes: s.size, sha256: sha256(out) });
  }
  manifest.runtimes[rt.name] = entry;
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));

if (!quiet) {
  for (const [name, rt] of Object.entries(manifest.runtimes)) {
    const mb = rt.files.reduce((a, f) => a + f.bytes, 0) / 1024 / 1024;
    console.log(`copy-runtimes: ${name} ${rt.version} — ${rt.files.length} files, ${mb.toFixed(1)} MB`);
  }
  console.log(`copy-runtimes: ${copied} file(s) updated in public/runtimes/`);
}
// Never break `npm install` on a partial install; the runners surface the problem at run time.
if (failed) process.exitCode = 0;
