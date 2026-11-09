/**
 * Pagefind glue (ADR-0012, discover ADR-001). Loads the static index that the postbuild hook
 * writes to `${base}pagefind/`, entirely from the same origin, so search works offline once
 * the files are cached. In `astro dev` the index does not exist: `loadPagefind` resolves to
 * `{ status: 'missing' }` and the UI explains it instead of failing. Client-only.
 * Owner: discover.
 */

/** The subset of the Pagefind 1.x browser API this app uses. */
interface PagefindModule {
  options(o: Record<string, unknown>): Promise<void>;
  init(): Promise<void>;
  search(q: string, o?: Record<string, unknown>): Promise<{ results: PagefindHit[]; unfilteredResultCount: number } | null>;
  debouncedSearch?(q: string, o?: Record<string, unknown>, ms?: number): Promise<{ results: PagefindHit[]; unfilteredResultCount: number } | null>;
  preload?(q: string): Promise<void>;
}

interface PagefindHit {
  id: string;
  score: number;
  data(): Promise<PagefindData>;
}

interface PagefindData {
  url: string;
  raw_url?: string;
  excerpt: string;
  meta: Record<string, string | undefined>;
  sub_results?: { title: string; url: string; excerpt: string; anchor?: { element: string; id: string; text: string } }[];
  word_count?: number;
}

export type SearchKind = 'lesson' | 'glossary' | 'page';

export interface FullTextResult {
  id: string;
  url: string;
  title: string;
  /** Pagefind excerpt: escaped text with <mark> around hits. */
  excerpt: string;
  kind: SearchKind;
  /** Stage number for lesson URLs (/learn/<n>-…/). */
  stage: number | null;
  /** Lesson display code from data-pagefind-meta="code:…". */
  code?: string;
  sub: { title: string; url: string; excerpt: string }[];
}

export type PagefindState = { status: 'ready'; api: PagefindModule } | { status: 'missing' } | { status: 'error'; message: string };

let loading: Promise<PagefindState> | null = null;

function normBase(base: string): string {
  return base.endsWith('/') ? base : `${base}/`;
}

/** Loads and initializes Pagefind once per page. Never throws. */
export function loadPagefind(base: string): Promise<PagefindState> {
  loading ??= (async (): Promise<PagefindState> => {
    const url = `${normBase(base)}pagefind/pagefind.js`;
    try {
      // HEAD first, so a missing index (dev server) is reported as such rather than as an error.
      const probe = await fetch(url, { method: 'HEAD' });
      if (!probe.ok) return { status: 'missing' };
    } catch {
      // Offline without the file cached, or file:// — fall through and let the import decide.
    }
    try {
      const api = (await import(/* @vite-ignore */ url)) as PagefindModule;
      await api.options({ baseUrl: normBase(base), excerptLength: 22 });
      await api.init();
      return { status: 'ready', api };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return /Failed to fetch|Importing a module|error loading dynamically|404/i.test(message) ? { status: 'missing' } : { status: 'error', message };
    }
  })();
  return loading;
}

export function classify(url: string, base: string): { kind: SearchKind; stage: number | null } {
  const path = url.startsWith(normBase(base)) ? `/${url.slice(normBase(base).length)}` : url;
  const lesson = /^\/learn\/(\d)-[^/]+\/[^/]+\/[^/]+\//.exec(path);
  if (lesson) return { kind: 'lesson', stage: Number(lesson[1]) };
  if (path.startsWith('/glossary/')) return { kind: 'glossary', stage: null };
  return { kind: 'page', stage: null };
}

/** Strips a trailing " | SE Academy" style suffix Pagefind may pick up from <title>. */
function cleanTitle(t: string | undefined, url: string): string {
  return (t ?? url).replace(/\s+[|·—-]\s+SE Academy$/, '').trim();
}

export async function fullTextSearch(
  api: PagefindModule,
  query: string,
  base: string,
  opts: { limit?: number; debounce?: number } = {},
): Promise<{ results: FullTextResult[]; total: number } | null> {
  const q = query.trim();
  if (!q) return { results: [], total: 0 };
  const res = opts.debounce && api.debouncedSearch ? await api.debouncedSearch(q, {}, opts.debounce) : await api.search(q);
  if (!res) return null; // superseded by a newer debounced search
  const hits = res.results.slice(0, opts.limit ?? 10);
  const data = await Promise.all(hits.map((h) => h.data()));
  const results = data.map((d, i): FullTextResult => {
    const { kind, stage } = classify(d.url, base);
    const sub = (d.sub_results ?? [])
      .filter((s) => s.url !== d.url && s.title && s.title !== d.meta.title)
      .slice(0, 3)
      .map((s) => ({ title: s.title, url: s.url, excerpt: s.excerpt }));
    return {
      id: hits[i]!.id,
      url: d.url,
      title: cleanTitle(d.meta.title, d.url),
      excerpt: d.excerpt,
      kind,
      stage,
      ...(d.meta.code ? { code: d.meta.code } : {}),
      sub,
    };
  });
  return { results, total: res.results.length };
}

/** Pagefind excerpts contain only escaped text and <mark>; keep it that way before rendering. */
export function safeExcerpt(html: string): string {
  return html.replace(/<(?!\/?mark>)[^>]*>/g, '');
}
