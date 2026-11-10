import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as C from '../../../src/components/offline/lib/constants';
import type { OfflinePackage } from '../../../src/components/offline/lib/manifest';
import { downloadPackage, getPackageStatus, shortHash, summarize } from '../../../src/components/offline/lib/packages';

const SCOPE = 'http://localhost:4321/';

/** Minimal in-memory CacheStorage (URL-keyed, as used by the offline code). */
class FakeCache {
  store = new Map<string, Response>();
  async keys() {
    return [...this.store.keys()].map((u) => new Request(u));
  }
  async put(req: RequestInfo, res: Response) {
    this.store.set(typeof req === 'string' ? req : req.url, res);
  }
  async match(req: RequestInfo) {
    return this.store.get(typeof req === 'string' ? req : req.url)?.clone();
  }
  async delete(req: RequestInfo) {
    return this.store.delete(typeof req === 'string' ? req : req.url);
  }
}
class FakeCaches {
  map = new Map<string, FakeCache>();
  async open(n: string) {
    if (!this.map.has(n)) this.map.set(n, new FakeCache());
    return this.map.get(n)!;
  }
  async has(n: string) {
    return this.map.has(n);
  }
  async delete(n: string) {
    return this.map.delete(n);
  }
  async keys() {
    return [...this.map.keys()];
  }
}

async function file(u: string, body: string) {
  const b = new TextEncoder().encode(body);
  return { u, b: b.byteLength, h: await shortHash(b), body };
}

describe('constants agree with the service worker source', () => {
  const src = readFileSync('src/sw/sw.js', 'utf8');
  it('uses the same cache prefix, hash parameter and bypass header', () => {
    expect(src).toContain(`const PREFIX = '${C.CACHE_PREFIX}'`);
    expect(src).toContain(`const HASH_PARAM = '${C.HASH_PARAM}'`);
    expect(src).toContain(`'${C.BYPASS_HEADER}'`);
    expect(src).toContain('`${PREFIX}app-${SEA_BUILD.version}`');
    expect(src).toContain('`${PREFIX}pkg-${key}`');
  });
  it('round-trips hashed cache keys', () => {
    const k = C.keyUrl('http://x/learn/a/', 'abc');
    expect(k).toBe('http://x/learn/a/?__sea=abc');
    expect(C.parseKeyUrl(k)).toEqual({ url: 'http://x/learn/a/', hash: 'abc' });
    expect(C.parseKeyUrl('http://x/')).toEqual({ url: 'http://x/', hash: '' });
  });
});

describe('summarize', () => {
  const pkg = {
    key: 'stage:1',
    kind: 'stage',
    files: [
      { u: 'a/', b: 10, h: 'h1' },
      { u: 'b/', b: 20, h: 'h2' },
    ],
  } as unknown as OfflinePackage;
  const s = (entries: [string, string[]][]) => summarize(pkg, new Map(entries.map(([u, h]) => [SCOPE + u, new Set(h)])), SCOPE);

  it('reports none, partial, stale and ready', () => {
    expect(s([]).state).toBe('none');
    expect(s([['a/', ['h1']]])).toMatchObject({ state: 'partial', currentFiles: 1, missingBytes: 20 });
    expect(s([['a/', ['h1']], ['b/', ['old']]])).toMatchObject({ state: 'stale', staleFiles: 1, missingBytes: 20 });
    expect(s([['a/', ['h1']], ['b/', ['old', 'h2']]])).toMatchObject({ state: 'ready', currentBytes: 30, missingBytes: 0 });
  });
});

describe('downloadPackage', () => {
  let fake: FakeCaches;
  let served: Map<string, string>;
  let requests: string[];

  beforeEach(() => {
    fake = new FakeCaches();
    served = new Map();
    requests = [];
    vi.stubGlobal('caches', fake);
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      requests.push(url);
      expect(new Headers(init?.headers).get(C.BYPASS_HEADER)).toBe('1');
      const body = served.get(url);
      return body === undefined ? new Response('missing', { status: 404 }) : new Response(body, { headers: { 'Content-Type': 'text/html' } });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('downloads every file, then only changed files on update', async () => {
    const a = await file('a/', 'alpha');
    const b = await file('b/', 'beta');
    served.set(SCOPE + 'a/', a.body).set(SCOPE + 'b/', b.body);
    const pkg = { key: 'stage:1', kind: 'stage', files: [a, b] } as unknown as OfflinePackage;
    const progress: number[] = [];
    const st = await downloadPackage(pkg, { version: 'v1' }, { scope: SCOPE, onProgress: (p) => progress.push(p.doneFiles) });
    expect(st.state).toBe('ready');
    expect(requests).toHaveLength(2);
    expect(progress.at(-1)).toBe(2);
    const cache = fake.map.get(C.pkgCacheName('stage:1'))!;
    expect(await (await cache.match(C.keyUrl(SCOPE + 'a/', a.h)))!.text()).toBe('alpha');

    // New build: b changed.
    const b2 = await file('b/', 'beta v2');
    served.set(SCOPE + 'b/', b2.body);
    const pkg2 = { ...pkg, files: [a, b2] } as OfflinePackage;
    expect((await getPackageStatus(pkg2, { version: 'v2' }, SCOPE)).state).toBe('stale');
    requests = [];
    const st2 = await downloadPackage(pkg2, { version: 'v2' }, { scope: SCOPE });
    expect(requests).toEqual([SCOPE + 'b/']);
    expect(st2.state).toBe('ready');
    // The outdated copy is gone.
    expect([...cache.store.keys()].sort()).toEqual([C.keyUrl(SCOPE + 'a/', a.h), C.keyUrl(SCOPE + 'b/', b2.h)].sort());
  });

  it('rejects a file whose content does not match the manifest hash, keeping saved files', async () => {
    const a = await file('a/', 'alpha');
    const b = await file('b/', 'beta');
    served.set(SCOPE + 'a/', a.body).set(SCOPE + 'b/', 'tampered');
    const pkg = { key: 'stage:2', kind: 'stage', files: [a, b] } as unknown as OfflinePackage;
    await expect(downloadPackage(pkg, { version: 'v1' }, { scope: SCOPE })).rejects.toThrow(/changed on the server/);
    expect((await getPackageStatus(pkg, { version: 'v1' }, SCOPE)).state).toBe('partial');
  });

  it('reports HTTP failures after one retry', async () => {
    const a = await file('a/', 'alpha');
    const pkg = { key: 'stage:3', kind: 'stage', files: [a] } as unknown as OfflinePackage;
    await expect(downloadPackage(pkg, { version: 'v1' }, { scope: SCOPE })).rejects.toThrow('a/: HTTP 404');
    expect(requests).toHaveLength(2);
  });
});
