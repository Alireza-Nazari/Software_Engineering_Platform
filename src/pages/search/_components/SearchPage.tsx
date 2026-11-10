/**
 * Full-page offline search over the Pagefind index (lessons, glossary, code in lessons), with
 * kind and stage filters and ?q= kept in the URL. Owner: discover.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookA, FileText, LoaderCircle, Search, SearchX, TriangleAlert } from 'lucide-react';
import { fullTextSearch, loadPagefind, safeExcerpt, type FullTextResult, type PagefindState, type SearchKind } from '../../../lib/search/pagefind';

interface Props {
  base: string;
  stages: { number: number; title: string }[];
  glossaryHref: string;
  curriculumHref: string;
}

const PAGE = 20;
const KIND_LABEL: Record<SearchKind | 'all', string> = { all: 'All', lesson: 'Lessons', glossary: 'Glossary', page: 'Pages' };

export default function SearchPage({ base, stages, glossaryHref, curriculumHref }: Props) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<SearchKind | 'all'>('all');
  const [stage, setStage] = useState<number | null>(null);
  const [pf, setPf] = useState<PagefindState | { status: 'loading' }>({ status: 'loading' });
  const [res, setRes] = useState<{ q: string; results: FullTextResult[]; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p.get('q') ?? '');
    const k = p.get('kind');
    if (k === 'lesson' || k === 'glossary' || k === 'page') setKind(k);
    const s = p.get('stage');
    if (s && /^\d$/.test(s)) setStage(Number(s));
    loadPagefind(base).then(setPf);
    inputRef.current?.focus();
  }, [base]);

  // URL sync.
  useEffect(() => {
    const url = new URL(location.href);
    const set = (k: string, v: string | null) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
    set('q', q.trim() || null);
    set('kind', kind === 'all' ? null : kind);
    set('stage', stage === null ? null : String(stage));
    history.replaceState(history.state, '', url);
  }, [q, kind, stage]);

  useEffect(() => setLimit(PAGE), [q, kind, stage]);

  // Search. Filters are applied to the loaded results, so load enough of them.
  useEffect(() => {
    if (pf.status !== 'ready') return;
    const query = q.trim();
    if (!query) {
      setRes(null);
      return;
    }
    let alive = true;
    setBusy(true);
    const want = kind === 'all' && stage === null ? limit : Math.max(limit * 3, 60);
    fullTextSearch(pf.api, query, base, { limit: want, debounce: 150 })
      .then((r) => {
        if (alive && r) setRes({ q: query, ...r });
      })
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [pf, q, base, limit, kind, stage]);

  const filtered = useMemo(() => (res?.results ?? []).filter((r) => (kind === 'all' || r.kind === kind) && (stage === null || r.stage === stage)), [res, kind, stage]);
  const counts = useMemo(() => {
    const c = { all: 0, lesson: 0, glossary: 0, page: 0 } as Record<SearchKind | 'all', number>;
    for (const r of res?.results ?? []) {
      if (stage !== null && r.stage !== stage) continue;
      c.all++;
      c[r.kind]++;
    }
    return c;
  }, [res, stage]);
  const shown = filtered.slice(0, limit);
  const canLoadMore = res ? filtered.length > limit || res.total > res.results.length : false;

  const stageTitle = (n: number) => stages.find((s) => s.number === n)?.title ?? `Stage ${n}`;

  return (
    <div className="sp">
      <div className="sp-bar">
        <div className="sp-input-wrap">
          <Search size={18} strokeWidth={1.75} className="sp-input-icon" aria-hidden />
          <label htmlFor="sp-q" className="sr-only">
            Search the academy
          </label>
          <input
            id="sp-q"
            ref={inputRef}
            className="sp-input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search lessons, code examples and glossary…"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {busy && <LoaderCircle size={16} className="sp-spin" aria-hidden />}
        </div>
        <div className="sp-filters">
          <div className="segmented" role="group" aria-label="Result type">
            {(['all', 'lesson', 'glossary', 'page'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {KIND_LABEL[k]}
                {res && <span className="sp-count">{counts[k]}</span>}
              </button>
            ))}
          </div>
          <label>
            <span className="sr-only">Stage</span>
            <select className="select sp-select" value={stage ?? ''} onChange={(e) => setStage(e.target.value === '' ? null : Number(e.target.value))}>
              <option value="">All stages</option>
              {stages.map((s) => (
                <option key={s.number} value={s.number}>
                  Stage {s.number} · {s.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {res && !busy ? `${filtered.length}${canLoadMore ? '+' : ''} results for ${res.q}` : ''}
      </p>

      {pf.status === 'loading' && (
        <div className="sp-skeletons" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="sp-skel">
              <span className="skeleton sp-skel-title" />
              <span className="skeleton sp-skel-line" />
              <span className="skeleton sp-skel-line" data-short />
            </div>
          ))}
        </div>
      )}

      {pf.status === 'missing' && (
        <div className="empty-state" role="status">
          <span className="empty-state-icon" aria-hidden="true">
            <SearchX size={20} />
          </span>
          <p className="text-md font-semibold text-fg">The search index is not available here</p>
          <p className="max-w-[52ch] text-ui text-fg-muted leading-relaxed">
            {import.meta.env.DEV
              ? 'Pagefind builds the index after `astro build` (npm run build). The dev server has no index; use npm run preview to try search. The ⌘K palette still finds lesson titles, glossary terms and commands.'
              : 'The index has not been downloaded to this device yet. Open this page once while online, or use ⌘K to find lessons by title.'}
          </p>
        </div>
      )}

      {pf.status === 'error' && (
        <div className="sp-error" role="alert">
          <TriangleAlert size={16} aria-hidden /> Search could not start: {pf.message}
        </div>
      )}

      {pf.status === 'ready' && !q.trim() && (
        <div className="sp-intro">
          <p className="sp-intro-title">Search every written lesson, its code and the glossary, entirely on this device.</p>
          <ul>
            <li>Words are matched by prefix: <code>alias</code> finds aliasing and aliases.</li>
            <li>Use quotes for an exact phrase: <code>"call by sharing"</code>.</li>
            <li>
              Looking for a lesson that is not written yet? <a className="link" href={curriculumHref}>The curriculum</a> lists all of them; terms live in the{' '}
              <a className="link" href={glossaryHref}>glossary</a>.
            </li>
          </ul>
        </div>
      )}

      {pf.status === 'ready' && res && res.q === q.trim() && filtered.length === 0 && !busy && (
        <div className="empty-state" role="status">
          <span className="empty-state-icon" aria-hidden="true">
            <SearchX size={20} />
          </span>
          <p className="text-md font-semibold text-fg">No results for “{res.q}”{kind !== 'all' || stage !== null ? ' with these filters' : ''}</p>
          <p className="max-w-[52ch] text-ui text-fg-muted leading-relaxed">
            Only written lessons are indexed. Try another word, remove a filter, or browse the curriculum for planned lessons.
          </p>
          {(kind !== 'all' || stage !== null) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setKind('all');
                setStage(null);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {shown.length > 0 && (
        <ol className="sp-results">
          {shown.map((r) => (
            <li key={r.id} className="sp-result" data-stage={r.stage ?? undefined}>
              <a className="sp-result-main" href={r.url}>
                <span className="sp-result-meta">
                  {r.kind === 'glossary' ? <BookA size={13} aria-hidden /> : <FileText size={13} aria-hidden />}
                  {r.kind === 'lesson' && r.stage !== null ? (
                    <>
                      <span className="sp-stage">Stage {r.stage}</span> · {stageTitle(r.stage)}
                      {r.code && <span className="code-chip">{r.code}</span>}
                    </>
                  ) : (
                    KIND_LABEL[r.kind]
                  )}
                </span>
                <span className="sp-result-title">{r.title}</span>
                <span className="sp-excerpt" dangerouslySetInnerHTML={{ __html: safeExcerpt(r.excerpt) }} />
              </a>
              {r.sub.length > 0 && (
                <ul className="sp-subs">
                  {r.sub.map((s) => (
                    <li key={s.url}>
                      <a href={s.url}>
                        <span className="sp-sub-title">{s.title}</span>
                        <span className="sp-excerpt" dangerouslySetInnerHTML={{ __html: safeExcerpt(s.excerpt) }} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      {canLoadMore && shown.length > 0 && (
        <div className="sp-more">
          <button type="button" className="btn btn-secondary" onClick={() => setLimit((l) => l + PAGE)} disabled={busy}>
            Show more results
          </button>
        </div>
      )}
    </div>
  );
}
