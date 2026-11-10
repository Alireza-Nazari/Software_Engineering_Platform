/*
 * SE Academy service worker — source. scripts/build-sw.mjs prepends
 *   const SEA_BUILD = { version, manifest, install: [keys], background: [keys] };
 * and writes dist/sw.js. Plain JavaScript on purpose: no bundler step, no dependencies
 * (ADR offline-001: a small custom worker instead of Workbox, because per-stage packages
 * with progress and hash-based partial updates do not map onto Workbox precaching).
 *
 * Caches (names are a contract with src/components/offline/lib/constants.ts):
 *   sea-v1-app-<version>   the "app" package of one build (versioned, kept one build back)
 *   sea-v1-pkg-<key>       one cache per downloadable package: stage:N, runtime:<name>
 *   sea-v1-pages           pages and assets not listed in the manifest (network-first)
 *   sea-v1-meta            bookkeeping (activated versions)
 * Every packaged entry is stored under "<url>?__sea=<hash>", so a cache listing alone tells
 * which files are present and current, and an update re-fetches only changed files.
 * Owner: offline.
 */
/* global SEA_BUILD */

const PREFIX = 'sea-v1-';
const APP_CACHE = `${PREFIX}app-${SEA_BUILD.version}`;
const PAGES_CACHE = `${PREFIX}pages`;
const META_CACHE = `${PREFIX}meta`;
const HASH_PARAM = '__sea';
const PAGES_LIMIT = 120;
const NAV_TIMEOUT_MS = 6000;
const CONCURRENCY = 8;

const SCOPE = new URL(self.registration.scope);
const SCOPE_PATH = SCOPE.pathname; // ends with "/"
const MANIFEST_URL = new URL(SEA_BUILD.manifest, SCOPE).href;
const OFFLINE_PATH = `${SCOPE_PATH}offline/`;

const pkgCacheName = (key) => `${PREFIX}pkg-${key}`;
const cacheNameFor = (key) => (key === 'app' ? APP_CACHE : pkgCacheName(key));
const absUrl = (rel) => new URL(rel, SCOPE).href;
const keyUrl = (href, hash) => `${href}?${HASH_PARAM}=${hash}`;

// ------------------------------------------------------------------ manifest + index

let indexPromise = null;

async function fetchManifest() {
  const res = await fetch(MANIFEST_URL, { cache: 'no-cache', credentials: 'same-origin' });
  if (!res.ok) throw new Error(`offline manifest: HTTP ${res.status}`);
  const manifest = await res.json();
  if (manifest.version !== SEA_BUILD.version) {
    // The server already serves another build; abort and let the browser retry with the
    // matching sw.js so the worker, its cache and its manifest always agree.
    throw new Error(`offline manifest ${manifest.version} does not match worker ${SEA_BUILD.version}`);
  }
  return manifest;
}

async function readCachedManifest() {
  const cache = await caches.open(APP_CACHE);
  const res = await cache.match(keyUrl(MANIFEST_URL, SEA_BUILD.version));
  return res ? res.json() : null;
}

/** Map of absolute pathname → { key, h } for this worker's build. */
function getIndex() {
  if (!indexPromise) {
    indexPromise = readCachedManifest()
      .then((m) => {
        const index = new Map();
        if (!m) return index;
        for (const p of m.packages) for (const f of p.files) index.set(new URL(f.u, SCOPE).pathname, { key: p.key, h: f.h });
        return index;
      })
      .catch(() => {
        indexPromise = null;
        return new Map();
      });
  }
  return indexPromise;
}

// ------------------------------------------------------------------ caching helpers

/** Copies a response into a storable one (drops the `redirected` flag Chrome rejects for navigations). */
async function storable(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function pool(items, limit, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

async function broadcast(message) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const c of clients) c.postMessage(message);
}

/**
 * Makes `cacheName` hold every file of `pkg`. Files already present with the same hash are
 * kept; entries found in `donors` (older app caches) are copied instead of downloaded.
 */
async function fillPackage(pkg, cacheName, donors, onFile) {
  const cache = await caches.open(cacheName);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = pkg.files.filter((f) => !have.has(keyUrl(absUrl(f.u), f.h)));
  await pool(todo, CONCURRENCY, async (f) => {
    const href = absUrl(f.u);
    const key = keyUrl(href, f.h);
    for (const donor of donors) {
      const hit = await donor.match(key);
      if (hit) {
        await cache.put(key, hit);
        onFile?.(f);
        return;
      }
    }
    const res = await fetch(href, { cache: 'no-cache', credentials: 'same-origin' });
    if (!res.ok) throw new Error(`${f.u || '/'}: HTTP ${res.status}`);
    await cache.put(key, await storable(res));
    onFile?.(f);
  });
}

async function appDonors() {
  const names = (await caches.keys()).filter((n) => n.startsWith(`${PREFIX}app-`) && n !== APP_CACHE);
  return Promise.all(names.map((n) => caches.open(n)));
}

// ------------------------------------------------------------------ lifecycle

self.addEventListener('install', (event) => {
  const firstInstall = !self.registration.active;
  event.waitUntil(
    (async () => {
      const manifest = await fetchManifest();
      const byKey = new Map(manifest.packages.map((p) => [p.key, p]));
      const install = SEA_BUILD.install.map((k) => byKey.get(k)).filter(Boolean);
      const total = install.reduce((a, p) => a + p.bytes, 0);
      let done = 0;
      let lastSent = 0;
      const donors = await appDonors();
      for (const pkg of install) {
        await fillPackage(pkg, cacheNameFor(pkg.key), donors, (f) => {
          done += f.b;
          const now = Date.now();
          if (now - lastSent > 250 || done === total) {
            lastSent = now;
            broadcast({ type: 'SEA_SW_INSTALL_PROGRESS', version: SEA_BUILD.version, done, total });
          }
        });
      }
      const appCache = await caches.open(APP_CACHE);
      await appCache.put(
        keyUrl(MANIFEST_URL, SEA_BUILD.version),
        new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }),
      );
      // Runtimes: best effort. A failure here never blocks the install; they are also cached
      // on first use and can be downloaded from Settings > Offline.
      for (const k of SEA_BUILD.background) {
        const pkg = byKey.get(k);
        if (!pkg) continue;
        try {
          await fillPackage(pkg, pkgCacheName(k), []);
        } catch {
          /* retried on demand */
        }
      }
      if (firstInstall) await self.skipWaiting();
    })(),
  );
});

async function rememberVersion() {
  const meta = await caches.open(META_CACHE);
  const res = await meta.match('versions');
  const list = res ? await res.json() : [];
  const next = [...list.filter((v) => v !== SEA_BUILD.version), SEA_BUILD.version].slice(-2);
  await meta.put('versions', new Response(JSON.stringify(next), { headers: { 'Content-Type': 'application/json' } }));
  return next;
}

async function prunePackages(manifest) {
  const keep = new Map(manifest.packages.map((p) => [p.key, p]));
  for (const name of await caches.keys()) {
    if (!name.startsWith(`${PREFIX}pkg-`)) continue;
    const key = name.slice(`${PREFIX}pkg-`.length);
    const pkg = keep.get(key);
    if (!pkg) {
      await caches.delete(name);
      continue;
    }
    // Drop outdated copies only where the current copy is present (stale beats missing).
    const cache = await caches.open(name);
    const current = new Map(pkg.files.map((f) => [absUrl(f.u), keyUrl(absUrl(f.u), f.h)]));
    const keys = (await cache.keys()).map((r) => r.url);
    const present = new Set(keys);
    for (const k of keys) {
      const u = new URL(k);
      u.search = '';
      const want = current.get(u.href);
      if (want === k) continue;
      if (!want || present.has(want)) await cache.delete(k);
    }
  }
}

async function trimPages() {
  const cache = await caches.open(PAGES_CACHE);
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - PAGES_LIMIT))) await cache.delete(k);
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const versions = await rememberVersion();
      const keepApp = new Set(versions.map((v) => `${PREFIX}app-${v}`));
      for (const name of await caches.keys()) {
        if (name.startsWith(`${PREFIX}app-`) && !keepApp.has(name)) await caches.delete(name);
        // Caches of an older cache layout (another PREFIX) belong to a retired worker.
        if (name.startsWith('sea-') && !name.startsWith(PREFIX)) await caches.delete(name);
      }
      const manifest = await readCachedManifest();
      if (manifest) await prunePackages(manifest);
      await trimPages();
      await self.clients.claim();
      await broadcast({ type: 'SEA_SW_ACTIVATED', version: SEA_BUILD.version });
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  if (data.type === 'GET_VERSION') event.ports[0]?.postMessage({ version: SEA_BUILD.version });
});

// ------------------------------------------------------------------ fetch

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // `x-sea-bypass`: the download manager fetches fresh copies itself (it writes the caches).
  if (req.method !== 'GET' || req.headers.has('range') || req.headers.has('x-sea-bypass')) return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE_PATH)) return;
  if (url.pathname === `${SCOPE_PATH}sw.js`) return;
  event.respondWith(handle(event, url));
});

/** "/learn/1-python" → "/learn/1-python/" for navigations; other paths unchanged. */
function lookupPath(req, url) {
  let p = decodeURIComponent(url.pathname);
  if (req.mode === 'navigate' && !p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
  return p;
}

async function handle(event, url) {
  const req = event.request;
  if (url.href.split('?')[0] === MANIFEST_URL) return manifestResponse(req);

  const path = lookupPath(req, url);
  const entry = (await getIndex()).get(path);
  if (entry) return packaged(event, path, entry);
  if (req.mode === 'navigate') return navigation(event);
  return asset(event, url);
}

/** The manifest is always fresh when online (Settings compares it to the caches). */
async function manifestResponse(req) {
  try {
    return await fetch(req, { cache: 'no-cache' });
  } catch {
    const cached = await (await caches.open(APP_CACHE)).match(keyUrl(MANIFEST_URL, SEA_BUILD.version));
    return cached ?? Response.error();
  }
}

/** Files listed in the manifest: cache first, then network (and keep the copy). */
async function packaged(event, path, entry) {
  const req = event.request;
  const href = new URL(path, SCOPE).href;
  const cache = await caches.open(cacheNameFor(entry.key));
  const hit = (await cache.match(keyUrl(href, entry.h))) ?? (await cache.match(href, { ignoreSearch: true, ignoreVary: true }));
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') {
      // Lazy fill: a lesson opened online is kept for offline use (a partly downloaded stage).
      const copy = await storable(res.clone());
      event.waitUntil(cache.put(keyUrl(href, entry.h), copy).catch(() => {}));
    }
    return res;
  } catch {
    return req.mode === 'navigate' ? offlinePage() : Response.error();
  }
}

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

/** Pages outside the manifest (should be rare): network first, then the last copy, then /offline/. */
async function navigation(event) {
  const req = event.request;
  const cache = await caches.open(PAGES_CACHE);
  try {
    const res = await Promise.race([fetch(req), timeout(NAV_TIMEOUT_MS)]);
    if (res.ok && res.type === 'basic') event.waitUntil(storable(res.clone()).then((c) => cache.put(req.url, c)).catch(() => {}));
    return res;
  } catch {
    return (await cache.match(req.url, { ignoreVary: true })) ?? offlinePage();
  }
}

/** Assets outside the manifest, e.g. hashed scripts of a previous build referenced by a stale page. */
async function asset(event, url) {
  const req = event.request;
  const opts = { ignoreSearch: false, ignoreVary: true };
  const pages = await caches.open(PAGES_CACHE);
  const hit = (await pages.match(url.href, opts)) ?? (await matchOlderApp(url.href));
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic' && url.pathname.includes('/_astro/')) {
      event.waitUntil(storable(res.clone()).then((c) => pages.put(url.href, c)).catch(() => {}));
    }
    return res;
  } catch {
    return Response.error();
  }
}

async function matchOlderApp(href) {
  for (const donor of await appDonors()) {
    const hit = await donor.match(href, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
  }
  return undefined;
}

async function offlinePage() {
  const index = await getIndex();
  const entry = index.get(OFFLINE_PATH);
  const cache = await caches.open(APP_CACHE);
  const href = new URL(OFFLINE_PATH, SCOPE).href;
  const res = (entry && (await cache.match(keyUrl(href, entry.h)))) ?? (await cache.match(href, { ignoreSearch: true }));
  return res ?? new Response('<!doctype html><title>Offline</title><p>You are offline and this page is not saved yet.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
