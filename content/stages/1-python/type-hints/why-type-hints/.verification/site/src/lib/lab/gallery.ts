/**
 * Pure helpers for the /lab gallery: grouping, text matching and filter state in the URL.
 * Used at build time by src/pages/lab/index.astro and in the browser by its filter script.
 * Owner: lab-ds.
 */
import { EXPLORER_CATEGORIES, type ExplorerCategory, type ExplorerMeta } from '../../contracts/explorer';

export interface FilterState {
  q: string;
  category: ExplorerCategory | 'all';
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}

/** Text the search box matches against: title, summary, tags and category. */
export function haystack(m: Pick<ExplorerMeta, 'title' | 'summary' | 'tags' | 'category' | 'id'>): string {
  return normalize([m.title, m.summary, m.id.replace(/-/g, ' '), m.category.replace(/-/g, ' '), ...(m.tags ?? [])].join(' '));
}

/** Every whitespace-separated query word must appear (prefix match on words). */
export function matchesQuery(hay: string, q: string): boolean {
  const words = normalize(q).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const tokens = hay.split(' ');
  return words.every((w) => tokens.some((t) => t.startsWith(w)) || hay.includes(w));
}

export function matches(m: ExplorerMeta, f: FilterState): boolean {
  return (f.category === 'all' || m.category === f.category) && matchesQuery(haystack(m), f.q);
}

/** Categories in canonical order with their explorers (empty categories omitted). */
export function groupByCategory(metas: ExplorerMeta[]): { category: ExplorerCategory; items: ExplorerMeta[] }[] {
  return EXPLORER_CATEGORIES.map((category) => ({
    category,
    items: metas.filter((m) => m.category === category).sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title)),
  })).filter((g) => g.items.length > 0);
}

export function parseFilter(search: string): FilterState {
  const p = new URLSearchParams(search);
  const c = p.get('category') ?? 'all';
  return {
    q: p.get('q') ?? '',
    category: (EXPLORER_CATEGORIES as readonly string[]).includes(c) ? (c as ExplorerCategory) : 'all',
  };
}

export function serializeFilter(f: FilterState): string {
  const p = new URLSearchParams();
  if (f.category !== 'all') p.set('category', f.category);
  if (f.q.trim()) p.set('q', f.q.trim());
  const s = p.toString();
  return s ? `?${s}` : '';
}
