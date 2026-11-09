/**
 * Appearance and reading preferences. Client-safe, tiny, synchronous.
 * Stored in localStorage (not Dexie) because they must apply before first paint; the
 * inline script in src/components/shell/ThemeScript.astro reads the same keys.
 * Dispatches `sea:prefs-change` on window after every change (Mermaid re-renders on it).
 * Owner: foundation. Contract: docs/CONTRACTS.md §Preferences.
 */
import { SITE } from '../../config/site';

export type ThemePref = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export interface ReadingPrefs {
  font: 'sans' | 'serif';
  size: 's' | 'm' | 'l' | 'xl';
  width: 'narrow' | 'normal' | 'wide';
}

export const DEFAULT_READING: ReadingPrefs = { font: 'sans', size: 'm', width: 'normal' };
export const PREFS_EVENT = 'sea:prefs-change';

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode): preference applies for this page only */
  }
}

export function getThemePref(): ThemePref {
  const v = safeGet(SITE.storage.theme);
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

export function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref !== 'system') return pref;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getResolvedTheme(): ResolvedTheme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function emit(): void {
  window.dispatchEvent(new CustomEvent(PREFS_EVENT));
}

export function applyTheme(pref: ThemePref): void {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(pref);
  root.dataset.themePref = pref;
}

export function setThemePref(pref: ThemePref): void {
  safeSet(SITE.storage.theme, pref);
  applyTheme(pref);
  emit();
}

export function getReadingPrefs(): ReadingPrefs {
  try {
    const raw = safeGet(SITE.storage.reading);
    return raw ? { ...DEFAULT_READING, ...(JSON.parse(raw) as Partial<ReadingPrefs>) } : { ...DEFAULT_READING };
  } catch {
    return { ...DEFAULT_READING };
  }
}

export function applyReadingPrefs(p: ReadingPrefs): void {
  const root = document.documentElement;
  root.dataset.readingFont = p.font;
  root.dataset.readingSize = p.size;
  root.dataset.readingWidth = p.width;
}

export function setReadingPrefs(patch: Partial<ReadingPrefs>): ReadingPrefs {
  const next = { ...getReadingPrefs(), ...patch };
  safeSet(SITE.storage.reading, JSON.stringify(next));
  applyReadingPrefs(next);
  emit();
  return next;
}

/**
 * Subscribe to preference changes. OS theme changes while on "system" are re-dispatched as
 * the same event by ThemeScript.astro, so one listener covers both.
 */
export function onPrefsChange(cb: () => void): () => void {
  window.addEventListener(PREFS_EVENT, cb);
  return () => window.removeEventListener(PREFS_EVENT, cb);
}
