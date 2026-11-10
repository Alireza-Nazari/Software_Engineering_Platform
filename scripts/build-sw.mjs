#!/usr/bin/env node
// Builds the offline layer over the static build (SPEC Part 12, ADR offline-001):
//
//   dist/offline-manifest.json  every file of the build grouped into packages (the app shell
//                               and search index, one package per stage, one per runtime) with
//                               byte sizes and content hashes. Settings > Offline reads it to
//                               show sizes, status and progress; updates re-fetch only files
//                               whose hash changed.
//   dist/sw.js                  the service worker (source: src/sw/sw.js) stamped with the
//                               build version, so browsers see a new worker on every deploy.
//
// Usage:  node scripts/build-sw.mjs [--dist dist] [--quiet] [--strict]
//   --strict  fail when the core bundle (everything except runtimes) exceeds the 50 MB budget.
// Run automatically after `astro build` by scripts/postbuild.d/50-offline-sw.mjs.
// Owner: offline. Pure helpers are exported for tests (tests/unit/offline/build-sw.test.ts).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const MANIFEST_FILE = 'offline-manifest.json';
export const SW_FILE = 'sw.js';
export const MANIFEST_SCHEMA = 1;
/** Core bundle budget from SPEC Part 12 (runtimes excluded). */
export const CORE_BUDGET_BYTES = 50 * 1024 * 1024;

/** Files never listed in the manifest. */
const SKIP = [/^sw\.js$/, new RegExp(`^${MANIFEST_FILE.replace('.', '\\.')}$`), /\.map$/, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/];

/** Sections whose `<section>/<stageDir>/…` sub-pages belong to that stage's package. */
const STAGE_SECTIONS = ['learn', 'cheatsheets', 'assessments'];

/**
 * @typedef {{ number: number, dir: string, title: string }} StageInfo
 * @typedef {{ u: string, b: number, h: string }} FileEntry  u = URL relative to the site base, b = bytes, h = hash
 * @typedef {{ key: string, kind: 'app'|'stage'|'runtime', title: string, description: string,
 *   precache: 'install'|'background'|'on-demand', stage?: number, version: string, bytes: number,
 *   pages: number, files: FileEntry[] }} Package
 */

/** Short content hash (sha256, 16 hex chars): stable, collision-safe at this scale. */
export function hashBytes(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

/** Converts a dist-relative POSIX file path to the URL the browser requests (relative to base). */
export function urlFor(rel) {
  if (rel === 'index.html') return '';
  if (rel.endsWith('/index.html')) return rel.slice(0, -'index.html'.length);
  return rel;
}

export function isSkipped(rel) {
  return SKIP.some((re) => re.test(rel));
}

/**
 * Decides which package a file belongs to.
 *   runtimes/<name>/…                          → runtime:<name>
 *   learn/<stageDir>/<module>/…                → stage:<n>   (stage overview pages stay in app)
 *   cheatsheets|assessments/<stageDir>/…       → stage:<n>
 *   everything else                            → app
 * @param {string} rel POSIX path relative to dist
 * @param {Map<string, StageInfo>} stagesByDir
 */
export function classify(rel, stagesByDir) {
  const parts = rel.split('/');
  if (parts[0] === 'runtimes' && parts.length > 2) return `runtime:${parts[1]}`;
  if (STAGE_SECTIONS.includes(parts[0]) && parts.length > 2) {
    const stage = stagesByDir.get(parts[1]) ?? stageFromDir(parts[1]);
    if (stage) {
      // /learn/<dir>/index.html (the stage overview) is part of the shell so every top-level
      // route works offline after the first visit; module and lesson pages are stage content.
      const isStageOverview = parts[0] === 'learn' && parts.length === 3 && parts[2] === 'index.html';
      if (!isStageOverview) return `stage:${stage.number}`;
    }
  }
  return 'app';
}

/** Fallback when coverage/plan.json is missing: "3-systems" → stage 3. */
export function stageFromDir(dir) {
  const m = /^(\d+)-[a-z0-9-]+$/.exec(dir);
  if (!m) return undefined;
  return { number: Number(m[1]), dir, title: dir.slice(m[1].length + 1).replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) };
}

/** Package version: hash of its sorted (url, hash) pairs. */
export function packageVersion(files) {
  const h = createHash('sha256');
  for (const f of [...files].sort((a, b) => a.u.localeCompare(b.u))) h.update(`${f.u}\0${f.h}\n`);
  return h.digest('hex').slice(0, 12);
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function walk(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) walk(abs, base, out);
    else out.push(relative(base, abs).split(sep).join('/'));
  }
  return out;
}

function loadStages() {
  const planFile = join(ROOT, 'coverage', 'plan.json');
  /** @type {Map<string, StageInfo>} */
  const map = new Map();
  if (!existsSync(planFile)) return map;
  try {
    const plan = JSON.parse(readFileSync(planFile, 'utf8'));
    for (const s of plan.stages ?? []) map.set(s.dir, { number: s.number, dir: s.dir, title: s.title });
  } catch {
    // A broken plan never blocks the offline build; stage titles fall back to the folder name.
  }
  return map;
}

function runtimeVersions(dist) {
  const f = join(dist, 'runtimes', 'manifest.json');
  if (!existsSync(f)) return {};
  try {
    const m = JSON.parse(readFileSync(f, 'utf8'));
    return Object.fromEntries(Object.entries(m.runtimes ?? {}).map(([k, v]) => [k, v.version]));
  } catch {
    return {};
  }
}

const RUNTIME_TITLES = { pyodide: 'Python runtime', sqljs: 'SQL runtime' };
const RUNTIME_LABELS = { pyodide: 'Pyodide', sqljs: 'sql.js' };

/**
 * Describes a package key for people (Settings > Offline).
 * @param {string} key
 * @param {{ stages: Map<number, StageInfo>, runtimes: Record<string, string> }} ctx
 */
export function describe(key, ctx) {
  if (key === 'app') {
    return {
      kind: 'app',
      title: 'Application',
      description: 'Every page outside the lessons, styles, scripts, icons and the search index. Installed automatically on your first visit.',
      precache: 'install',
    };
  }
  if (key.startsWith('runtime:')) {
    const name = key.slice('runtime:'.length);
    const version = ctx.runtimes[name];
    const label = RUNTIME_LABELS[name] ?? name;
    return {
      kind: 'runtime',
      title: RUNTIME_TITLES[name] ?? `${name} runtime`,
      description: `${label}${version ? ` ${version}` : ''}, needed to run ${name === 'sqljs' ? 'SQL' : name === 'pyodide' ? 'Python' : 'code'} cells without a connection. Fetched in the background after install.`,
      precache: 'background',
    };
  }
  const n = Number(key.slice('stage:'.length));
  const s = ctx.stages.get(n);
  return {
    kind: 'stage',
    stage: n,
    title: `Stage ${n}${s ? ` · ${s.title}` : ''}`,
    description: 'Module and lesson pages, cheat sheets and assessments of this stage.',
    precache: 'on-demand',
  };
}

function packageOrder(key) {
  if (key === 'app') return [0, 0];
  if (key.startsWith('runtime:')) return [1, key === 'runtime:pyodide' ? 0 : 1];
  return [2, Number(key.slice(6))];
}

/**
 * Builds the manifest object for a dist directory.
 * @param {string} dist absolute path
 * @param {{ stagesByDir?: Map<string, StageInfo>, generated?: string }} [opts]
 */
export function buildManifest(dist, opts = {}) {
  const stagesByDir = opts.stagesByDir ?? loadStages();
  const stagesByNumber = new Map([...stagesByDir.values()].map((s) => [s.number, s]));
  const runtimes = runtimeVersions(dist);
  /** @type {Map<string, FileEntry[]>} */
  const groups = new Map();
  for (const rel of walk(dist).sort()) {
    if (isSkipped(rel)) continue;
    const key = classify(rel, stagesByDir);
    const buf = readFileSync(join(dist, rel));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ u: urlFor(rel), b: buf.length, h: hashBytes(buf) });
    if (key.startsWith('stage:')) {
      const n = Number(key.slice(6));
      if (!stagesByNumber.has(n)) {
        const s = stageFromDir(rel.split('/')[1]);
        if (s) stagesByNumber.set(n, s);
      }
    }
  }
  if (!groups.has('app')) groups.set('app', []);
  /** @type {Package[]} */
  const packages = [...groups.entries()]
    .sort(([a], [b]) => {
      const [ga, ia] = packageOrder(a);
      const [gb, ib] = packageOrder(b);
      return ga - gb || ia - ib;
    })
    .map(([key, files]) => ({
      key,
      ...describe(key, { stages: stagesByNumber, runtimes }),
      version: packageVersion(files),
      bytes: files.reduce((a, f) => a + f.b, 0),
      pages: files.filter((f) => f.u === '' || f.u.endsWith('/')).length,
      files,
    }));
  const version = createHash('sha256')
    .update(packages.map((p) => `${p.key}:${p.version}`).join('\n'))
    .digest('hex')
    .slice(0, 12);
  const totalBytes = packages.reduce((a, p) => a + p.bytes, 0);
  // Core = what the service worker installs up front (the app shell); on-demand stage packages and
  // background runtimes are downloaded by the learner and do not count against the install budget.
  const coreBytes = packages.filter((p) => p.precache === 'install').reduce((a, p) => a + p.bytes, 0);
  return {
    schema: MANIFEST_SCHEMA,
    version,
    generated: opts.generated ?? new Date().toISOString(),
    totalBytes,
    coreBytes,
    packages,
  };
}

/** Stamps the service-worker source with the build constants. */
export function renderServiceWorker(source, manifest) {
  const build = {
    version: manifest.version,
    manifest: MANIFEST_FILE,
    install: manifest.packages.filter((p) => p.precache === 'install').map((p) => p.key),
    background: manifest.packages.filter((p) => p.precache === 'background').map((p) => p.key),
  };
  const header = `/* SE Academy service worker · build ${manifest.version} · generated by scripts/build-sw.mjs from src/sw/sw.js. Do not edit. */\n`;
  return `${header}const SEA_BUILD = ${JSON.stringify(build)};\n${source.replace(/^\/\*[\s\S]*?\*\/\s*/, '')}`;
}

function main() {
  const args = process.argv.slice(2);
  const quiet = args.includes('--quiet');
  const strict = args.includes('--strict');
  const di = args.indexOf('--dist');
  const dist = join(ROOT, di >= 0 ? args[di + 1] : 'dist');
  if (!existsSync(dist)) {
    console.error(`build-sw: ${relative(ROOT, dist)}/ does not exist; run astro build first`);
    process.exit(1);
  }
  const t0 = performance.now();
  const manifest = buildManifest(dist);
  writeFileSync(join(dist, MANIFEST_FILE), JSON.stringify(manifest));
  const source = readFileSync(join(ROOT, 'src', 'sw', 'sw.js'), 'utf8');
  writeFileSync(join(dist, SW_FILE), renderServiceWorker(source, manifest));

  if (!quiet) {
    const rows = manifest.packages.map((p) => [p.key, String(p.files.length), formatBytes(p.bytes), p.precache]);
    const w = [0, 1, 2, 3].map((i) => Math.max(...rows.map((r) => r[i].length), 8));
    console.log(`build-sw: version ${manifest.version}, ${manifest.packages.length} packages`);
    for (const r of rows) console.log(`  ${r[0].padEnd(w[0])}  ${r[1].padStart(w[1])} files  ${r[2].padStart(w[2])}  ${r[3]}`);
    console.log(`  core (install-time packages) ${formatBytes(manifest.coreBytes)} of ${formatBytes(CORE_BUDGET_BYTES)} budget · total ${formatBytes(manifest.totalBytes)} · ${Math.round(performance.now() - t0)} ms`);
  }
  if (manifest.coreBytes > CORE_BUDGET_BYTES) {
    const msg = `build-sw: core bundle ${formatBytes(manifest.coreBytes)} exceeds the ${formatBytes(CORE_BUDGET_BYTES)} budget (SPEC Part 12)`;
    if (strict) {
      console.error(msg);
      process.exit(1);
    }
    console.warn(`${msg}; pass --strict to fail the build`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
