/**
 * The offline manifest written by scripts/build-sw.mjs (dist/offline-manifest.json).
 * Owner: offline.
 */
import { href } from '../../../lib/paths';
import { MANIFEST_FILE, appCacheName, keyUrl } from './constants';

export interface ManifestFile {
  /** URL relative to the site base ("" = home, "learn/1-python/basics/x/"). */
  u: string;
  /** Bytes. */
  b: number;
  /** Content hash (16 hex chars of sha256). */
  h: string;
}

export type PackageKind = 'app' | 'stage' | 'runtime';

export interface OfflinePackage {
  key: string;
  kind: PackageKind;
  title: string;
  description: string;
  precache: 'install' | 'background' | 'on-demand';
  stage?: number;
  version: string;
  bytes: number;
  pages: number;
  files: ManifestFile[];
}

export interface OfflineManifest {
  schema: number;
  version: string;
  generated: string;
  totalBytes: number;
  coreBytes: number;
  packages: OfflinePackage[];
}

/** Absolute URL of the site base, e.g. "http://localhost:4321/". */
export function scopeUrl(): string {
  return new URL(href('/'), location.href).href;
}

export function fileUrl(f: ManifestFile, scope: string = scopeUrl()): string {
  return new URL(f.u, scope).href;
}

export function isManifest(v: unknown): v is OfflineManifest {
  const m = v as OfflineManifest;
  return !!m && typeof m === 'object' && typeof m.version === 'string' && Array.isArray(m.packages);
}

/**
 * Loads the newest manifest: from the network when reachable (the service worker passes it
 * through fresh), otherwise the copy the worker stored with the installed app.
 */
export async function loadManifest(signal?: AbortSignal): Promise<OfflineManifest> {
  const url = new URL(MANIFEST_FILE, scopeUrl()).href;
  try {
    const res = await fetch(url, { cache: 'no-cache', signal });
    if (res.ok) {
      const json: unknown = await res.json();
      if (isManifest(json)) return json;
    }
  } catch (e) {
    if (signal?.aborted) throw e;
  }
  const cached = await cachedManifest(url);
  if (cached) return cached;
  throw new Error('The offline manifest is not available. Connect once to load it.');
}

async function cachedManifest(url: string): Promise<OfflineManifest | null> {
  if (typeof caches === 'undefined') return null;
  const names = (await caches.keys()).filter((n) => n.startsWith(appCacheName('')));
  for (const name of names) {
    const cache = await caches.open(name);
    const version = name.slice(appCacheName('').length);
    const res = await cache.match(keyUrl(url, version));
    if (res) {
      const json: unknown = await res.json();
      if (isManifest(json)) return json;
    }
  }
  return null;
}
