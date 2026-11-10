/**
 * Names shared by the service worker (src/sw/sw.js) and the page-side offline code.
 * Keep in sync with sw.js; tests/unit/offline/constants.test.ts checks both files agree.
 * Owner: offline.
 */
export const CACHE_PREFIX = 'sea-v1-';
export const APP_CACHE_PREFIX = `${CACHE_PREFIX}app-`;
export const PKG_CACHE_PREFIX = `${CACHE_PREFIX}pkg-`;
export const PAGES_CACHE = `${CACHE_PREFIX}pages`;
/** Query parameter carrying the content hash in cache keys: "<url>?__sea=<hash>". */
export const HASH_PARAM = '__sea';
/** Request header that makes the service worker step aside (the downloader writes caches itself). */
export const BYPASS_HEADER = 'x-sea-bypass';
export const MANIFEST_FILE = 'offline-manifest.json';
export const SW_FILE = 'sw.js';

/** Window event fired whenever the offline state or a download changes. */
export const OFFLINE_EVENT = 'sea:offline-change';
/** localStorage key: the "ready to work offline" notice was shown once. */
export const READY_NOTICE_KEY = 'sea:offline-ready-shown';

export const appCacheName = (version: string): string => `${APP_CACHE_PREFIX}${version}`;
export const pkgCacheName = (key: string): string => `${PKG_CACHE_PREFIX}${key}`;
export const keyUrl = (href: string, hash: string): string => `${href}?${HASH_PARAM}=${hash}`;

/** Splits a cache key back into its plain URL and hash ("" when the key carries none). */
export function parseKeyUrl(key: string): { url: string; hash: string } {
  const u = new URL(key);
  const hash = u.searchParams.get(HASH_PARAM) ?? '';
  u.search = '';
  return { url: u.href, hash };
}
