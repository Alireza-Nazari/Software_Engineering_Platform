#!/usr/bin/env node
// Packages the static build as se-academy-offline.zip (SPEC Part 12 (b)):
//
//   se-academy/
//     site/                the whole dist/ (pages, search index, runtimes, sw.js, offline manifest)
//     start.sh             macOS / Linux launcher (Python 3, else Node.js)
//     start.ps1            Windows launcher (Python 3, else a PowerShell HttpListener server)
//     start.py             cross-platform launcher (Python standard library only)
//     README-OFFLINE.md    how to start, keep data, update and troubleshoot
//
// Usage: node scripts/build-offline-zip.mjs [--dist dist] [--out se-academy-offline.zip]
// Run `npm run build` first (the zip must contain sw.js and offline-manifest.json).
// Owner: offline. Launchers and README live in offline/.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TOP = 'se-academy';
export const LAUNCHERS = [
  { file: 'start.sh', exec: true },
  { file: 'start.ps1', exec: false },
  { file: 'start.py', exec: true },
  { file: 'README-OFFLINE.md', exec: false },
];
/** Already-compressed formats are stored, not deflated again. */
const STORE = /\.(png|jpe?g|webp|gif|avif|woff2?|zip|gz|br|pagefind|pf_fragment|pf_index|pf_meta)$/i;

// Unix mode bits in the high 16 bits of the external attributes (fflate ZipAttributes.attrs).
const FILE_MODE = 0o100644 << 16;
const EXEC_MODE = 0o100755 << 16;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

/** Builds the fflate input tree. Exported for tests. */
export function collect(dist, launcherDir) {
  /** @type {Record<string, [Uint8Array, import('fflate').ZipOptions]>} */
  const files = {};
  const mtime = new Date();
  for (const abs of walk(dist).sort()) {
    const rel = relative(dist, abs).split(sep).join('/');
    if (rel.endsWith('.DS_Store')) continue;
    files[`${TOP}/site/${rel}`] = [readFileSync(abs), { level: STORE.test(rel) ? 0 : 6, os: 3, attrs: FILE_MODE, mtime }];
  }
  for (const l of LAUNCHERS) {
    let body = readFileSync(join(launcherDir, l.file));
    // Shell scripts must keep LF line endings even when the repo is checked out on Windows.
    if (l.file.endsWith('.sh') || l.file.endsWith('.py')) body = Buffer.from(body.toString('utf8').replace(/\r\n/g, '\n'));
    files[`${TOP}/${l.file}`] = [body, { level: 6, os: 3, attrs: l.exec ? EXEC_MODE : FILE_MODE, mtime }];
  }
  return files;
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name, dflt) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : dflt;
  };
  const dist = join(ROOT, opt('--dist', 'dist'));
  const out = join(ROOT, opt('--out', 'se-academy-offline.zip'));
  const missing = ['index.html', 'sw.js', 'offline-manifest.json'].filter((f) => !existsSync(join(dist, f)));
  if (missing.length) {
    console.error(`build-offline-zip: ${relative(ROOT, dist)}/ lacks ${missing.join(', ')}; run npm run build first`);
    process.exit(1);
  }
  const t0 = performance.now();
  const files = collect(dist, join(ROOT, 'offline'));
  const zipped = zipSync(files);
  writeFileSync(out, zipped);
  const raw = Object.values(files).reduce((a, [b]) => a + b.byteLength, 0);
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  console.log(
    `build-offline-zip: ${relative(ROOT, out)} — ${Object.keys(files).length} files, ${mb(raw)} → ${mb(zipped.byteLength)} in ${Math.round(performance.now() - t0)} ms`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
