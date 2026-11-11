/**
 * Offline packages on the page side: status from the Cache Storage, downloads with progress,
 * hash-checked partial updates and removal. Works with the caches the service worker reads
 * (names in ./constants). One package downloads at a time; its files download in parallel.
 * Owner: offline.
 */
import {
  BYPASS_HEADER,
  OFFLINE_EVENT,
  appCacheName,
  keyUrl,
  parseKeyUrl,
  pkgCacheName,
} from './constants';
import { fileUrl, scopeUrl, type ManifestFile, type OfflineManifest, type OfflinePackage } from './manifest';

export type PackageState = 'none' | 'partial' | 'ready' | 'stale';

export interface PackageStatus {
  key: string;
  state: PackageState;
  totalFiles: number;
  /** Files present with the current hash. */
  currentFiles: number;
  /** Files present with an older hash (an update re-fetches only these and the missing ones). */
  staleFiles: number;
  /** Bytes of current files. */
  currentBytes: number;
  /** Bytes still to fetch to be up to date. */
  missingBytes: number;
}

export type DownloadPhase = 'queued' | 'downloading' | 'done' | 'error' | 'cancelled';

export interface DownloadProgress {
  key: string;
  phase: DownloadPhase;
  doneBytes: number;
  totalBytes: number;
  doneFiles: number;
  totalFiles: number;
  error?: string;
  startedAt: number;
}

const CONCURRENCY = 6;

export function cacheNameFor(pkg: OfflinePackage, manifest: Pick<OfflineManifest, 'version'>): string {
  return pkg.key === 'app' ? appCacheName(manifest.version) : pkgCacheName(pkg.key);
}

export function cachesAvailable(): boolean {
  return typeof caches !== 'undefined';
}

/** Reads which files of `pkg` are cached, and with which hash. */
export async function getPackageStatus(
  pkg: OfflinePackage,
  manifest: Pick<OfflineManifest, 'version'>,
  scope: string = scopeUrl(),
): Promise<PackageStatus> {
  const name = cacheNameFor(pkg, manifest);
  const cached = new Map<string, Set<string>>();
  if (cachesAvailable() && (await caches.has(name))) {
    const cache = await caches.open(name);
    for (const req of await cache.keys()) {
      const { url, hash } = parseKeyUrl(req.url);
      if (!cached.has(url)) cached.set(url, new Set());
      cached.get(url)!.add(hash);
    }
  }
  return summarize(pkg, cached, scope);
}

/** Pure status computation from "URL → hashes present in the cache". */
export function summarize(pkg: OfflinePackage, cached: Map<string, Set<string>>, scope: string): PackageStatus {
  let currentFiles = 0;
  let staleFiles = 0;
  let currentBytes = 0;
  let missingBytes = 0;
  for (const f of pkg.files) {
    const hashes = cached.get(fileUrl(f, scope));
    if (hashes?.has(f.h)) {
      currentFiles++;
      currentBytes += f.b;
    } else {
      if (hashes && hashes.size > 0) staleFiles++;
      missingBytes += f.b;
    }
  }
  const totalFiles = pkg.files.length;
  let state: PackageState = 'none';
  if (totalFiles > 0 && currentFiles === totalFiles) state = 'ready';
  else if (staleFiles > 0 && currentFiles + staleFiles === totalFiles) state = 'stale';
  else if (currentFiles + staleFiles > 0) state = 'partial';
  return { key: pkg.key, state, totalFiles, currentFiles, staleFiles, currentBytes, missingBytes };
}

export async function getAllStatuses(manifest: OfflineManifest, scope?: string): Promise<Map<string, PackageStatus>> {
  const out = new Map<string, PackageStatus>();
  await Promise.all(manifest.packages.map(async (p) => out.set(p.key, await getPackageStatus(p, manifest, scope))));
  return out;
}

// ------------------------------------------------------------------ hashing

export async function shortHash(buf: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

async function readBody(res: Response, onChunk: (n: number) => void): Promise<Uint8Array> {
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onChunk(buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    onChunk(value.byteLength);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.byteLength;
  }
  return out;
}

// ------------------------------------------------------------------ download one package

export interface DownloadOptions {
  signal?: AbortSignal;
  onProgress?: (p: { doneBytes: number; totalBytes: number; doneFiles: number; totalFiles: number }) => void;
  scope?: string;
  /** Verify each file against the manifest hash (default true). */
  verify?: boolean;
}

/**
 * Brings `pkg` up to date in its cache: fetches files that are missing or have another hash,
 * stores them under their hashed key, then drops the outdated copies. Throws on the first
 * file that cannot be fetched after one retry (files already stored stay, so a retry resumes).
 */
export async function downloadPackage(pkg: OfflinePackage, manifest: Pick<OfflineManifest, 'version'>, opts: DownloadOptions = {}): Promise<PackageStatus> {
  const scope = opts.scope ?? scopeUrl();
  const verify = opts.verify ?? true;
  const cache = await caches.open(cacheNameFor(pkg, manifest));
  const existing = new Map<string, string[]>();
  for (const req of await cache.keys()) {
    const { url } = parseKeyUrl(req.url);
    existing.set(url, [...(existing.get(url) ?? []), req.url]);
  }
  const todo: ManifestFile[] = pkg.files.filter((f) => !(existing.get(fileUrl(f, scope)) ?? []).includes(keyUrl(fileUrl(f, scope), f.h)));
  const totalBytes = todo.reduce((a, f) => a + f.b, 0);
  let doneBytes = 0;
  let doneFiles = 0;
  const report = () => opts.onProgress?.({ doneBytes: Math.min(doneBytes, totalBytes), totalBytes, doneFiles, totalFiles: todo.length });
  report();

  const fetchOne = async (f: ManifestFile, attempt = 0): Promise<void> => {
    const url = fileUrl(f, scope);
    let counted = 0;
    try {
      const res = await fetch(url, { cache: 'no-cache', credentials: 'same-origin', headers: { [BYPASS_HEADER]: '1' }, signal: opts.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await readBody(res, (n) => {
        counted += n;
        doneBytes += n;
        report();
      });
      if (verify && (await shortHash(body)) !== f.h) {
        throw new Error('changed on the server since this page loaded; reload and try again');
      }
      const headers = new Headers(res.headers);
      await cache.put(keyUrl(url, f.h), new Response(body as Uint8Array<ArrayBuffer>, { status: 200, statusText: 'OK', headers }));
      for (const old of existing.get(url) ?? []) if (old !== keyUrl(url, f.h)) await cache.delete(old);
      // Byte counts can differ from the manifest when a server compresses; settle on the manifest size.
      doneBytes += f.b - counted;
      doneFiles++;
      report();
    } catch (e) {
      doneBytes -= counted;
      if (opts.signal?.aborted) throw e;
      if (attempt === 0 && !(e instanceof Error && e.message.startsWith('changed'))) return fetchOne(f, 1);
      throw new Error(`${f.u || '/'}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  let next = 0;
  let failure: unknown = null;
  const worker = async () => {
    while (next < todo.length && !failure) {
      const f = todo[next++]!;
      try {
        await fetchOne(f);
      } catch (e) {
        failure ??= e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
  if (failure) throw failure;
  return getPackageStatus(pkg, manifest, scope);
}

export async function removePackage(pkg: OfflinePackage): Promise<void> {
  if (pkg.kind === 'app') throw new Error('The application package is managed by the service worker.');
  await caches.delete(pkgCacheName(pkg.key));
  void recordDownload(pkg, 'none', 0, 0);
}

// ------------------------------------------------------------------ queue shared by every island

interface QueueItem {
  pkg: OfflinePackage;
  manifest: OfflineManifest;
}

interface QueueState {
  progress: Map<string, DownloadProgress>;
  queue: QueueItem[];
  running: { key: string; ctrl: AbortController } | null;
}

declare global {
  interface Window {
    __seaDownloads?: QueueState;
  }
}

function queueState(): QueueState {
  if (typeof window === 'undefined') return { progress: new Map(), queue: [], running: null };
  window.__seaDownloads ??= { progress: new Map(), queue: [], running: null };
  return window.__seaDownloads;
}

function emit(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(OFFLINE_EVENT, { detail: { source: 'downloads' } }));
}

export function getDownloads(): ReadonlyMap<string, DownloadProgress> {
  return queueState().progress;
}

export function isBusy(): boolean {
  const s = queueState();
  return !!s.running || s.queue.length > 0;
}

/** Queues packages for download (already queued or running ones are ignored). */
export function enqueue(manifest: OfflineManifest, pkgs: OfflinePackage[]): void {
  const s = queueState();
  for (const pkg of pkgs) {
    if (pkg.kind === 'app') continue;
    if (s.running?.key === pkg.key || s.queue.some((q) => q.pkg.key === pkg.key)) continue;
    s.queue.push({ pkg, manifest });
    s.progress.set(pkg.key, { key: pkg.key, phase: 'queued', doneBytes: 0, totalBytes: 0, doneFiles: 0, totalFiles: 0, startedAt: Date.now() });
  }
  emit();
  void pump();
}

export function cancel(key: string): void {
  const s = queueState();
  const i = s.queue.findIndex((q) => q.pkg.key === key);
  if (i >= 0) {
    s.queue.splice(i, 1);
    s.progress.set(key, { ...s.progress.get(key)!, phase: 'cancelled' });
    emit();
  }
  if (s.running?.key === key) s.running.ctrl.abort();
}

export function cancelAll(): void {
  const s = queueState();
  for (const q of [...s.queue]) cancel(q.pkg.key);
  if (s.running) s.running.ctrl.abort();
}

async function pump(): Promise<void> {
  const s = queueState();
  if (s.running) return;
  const item = s.queue.shift();
  if (!item) return;
  const { pkg, manifest } = item;
  const ctrl = new AbortController();
  s.running = { key: pkg.key, ctrl };
  const started = Date.now();
  const set = (p: Partial<DownloadProgress>) => {
    s.progress.set(pkg.key, { ...(s.progress.get(pkg.key) as DownloadProgress), ...p });
    emit();
  };
  set({ phase: 'downloading', startedAt: started });
  void recordDownload(pkg, 'downloading', 0, 0);
  let lastEmit = 0;
  try {
    const status = await downloadPackage(pkg, manifest, {
      signal: ctrl.signal,
      onProgress: (p) => {
        const now = Date.now();
        const d = s.progress.get(pkg.key) as DownloadProgress;
        Object.assign(d, p);
        if (now - lastEmit > 120 || p.doneFiles === p.totalFiles) {
          lastEmit = now;
          emit();
        }
      },
    });
    set({ phase: 'done' });
    void recordDownload(pkg, status.state === 'ready' ? 'ready' : 'stale', status.currentBytes, status.currentFiles);
  } catch (e) {
    if (ctrl.signal.aborted) {
      set({ phase: 'cancelled' });
      void recordDownload(pkg, 'none', 0, 0);
    } else {
      const message = e instanceof Error ? e.message : String(e);
      set({ phase: 'error', error: message });
      void recordDownload(pkg, 'error', 0, 0, message);
    }
  } finally {
    s.running = null;
    emit();
    void pump();
  }
}

// ------------------------------------------------------------------ mirror in Dexie (best effort)

async function recordDownload(pkg: OfflinePackage, status: 'none' | 'downloading' | 'ready' | 'stale' | 'error', bytes: number, files: number, error?: string): Promise<void> {
  try {
    const { getDB } = await import('../../../lib/db');
    await getDB().downloads.put({
      key: pkg.key,
      kind: pkg.kind,
      version: pkg.version,
      status,
      bytes,
      files,
      ...(error ? { error } : {}),
      updatedAt: Date.now(),
    });
  } catch {
    // The cache is the source of truth; the Dexie mirror only feeds dashboards.
  }
}

// ------------------------------------------------------------------ storage

export interface StorageInfo {
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const s = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  const est = s?.estimate ? await s.estimate().catch(() => null) : null;
  const persisted = s?.persisted ? await s.persisted().catch(() => null) : null;
  return { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted };
}

export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`;
}
