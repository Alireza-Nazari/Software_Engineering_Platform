/**
 * URL helper that respects Astro's `base` (import.meta.env.BASE_URL), so the site works
 * at a sub-path and inside the offline zip. Always build internal links with href().
 * Safe for islands (no heavy imports). Owner: foundation.
 */
const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

export function href(path: string): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith('#') || path.startsWith('mailto:')) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}`;
}

/** Strips the base from a pathname and guarantees a trailing slash: "/learn/1-python/". */
export function normalizePath(pathname: string): string {
  let p = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname;
  if (!p.startsWith('/')) p = `/${p}`;
  if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
  return p;
}
