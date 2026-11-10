/**
 * Recently opened palette entries (per device, localStorage; a convenience, not learner data,
 * so it is not part of the Dexie backup). Every access is guarded: storage can be blocked.
 * Owner: discover.
 */
export interface RecentEntry {
  label: string;
  href: string;
  group: string;
  hint?: string;
}

const KEY = 'sea:palette-recent';
const MAX = 6;

export function readRecent(): RecentEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((e): e is RecentEntry => !!e && typeof e.label === 'string' && typeof e.href === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(entry: RecentEntry): void {
  try {
    const list = [entry, ...readRecent().filter((e) => e.href !== entry.href)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: nothing to remember */
  }
}

export function clearRecent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
