/**
 * URL helpers for runtime assets. `runtimeBase` is `${BASE_URL}runtimes/` (see
 * RunnableCellIslandProps); seed databases and setup modules live next to it in `${BASE_URL}seeds/`.
 * Owner: runners.
 */

/** `/academy/runtimes/` → `/academy/seeds/`. */
export function seedsBaseFrom(runtimeBase: string): string {
  const base = runtimeBase.endsWith('/') ? runtimeBase : `${runtimeBase}/`;
  return base.replace(/runtimes\/$/, '') + 'seeds/';
}

/** `/academy/runtimes/` → `/academy/` (the site base). */
export function siteBaseFrom(runtimeBase: string): string {
  const base = runtimeBase.endsWith('/') ? runtimeBase : `${runtimeBase}/`;
  return base.replace(/runtimes\/$/, '');
}
