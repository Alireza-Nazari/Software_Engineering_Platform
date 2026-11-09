/**
 * Knowledge Base (SPEC Part 9.6): every note, bookmark and highlight across the academy, with
 * search, stage filter, a two-pane Markdown note editor, free-standing notes and Markdown
 * export. Mounted by src/pages/knowledge/index.astro. Owner: data.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkMinus, Download, ExternalLink, Highlighter, NotebookPen, Plus, Search, Trash2, Undo2 } from 'lucide-react';
import type { BookmarkRecord, HighlightRecord, NoteRecord } from '../../lib/db/schema';
import type { LessonLite } from '../../lib/notes/lessons';
import { excerpt } from '../../lib/notes/markdown';
import { NoteEditor } from './NoteEditor';
import { announce, relativeTime, useStoreQuery } from './hooks';
import './data.css';
import './data-pages.css';

type Tab = 'notes' | 'bookmarks' | 'highlights';
const TABS: { id: Tab; label: string }[] = [
  { id: 'notes', label: 'Notes' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'highlights', label: 'Highlights' },
];

interface Data {
  notes: NoteRecord[];
  bookmarks: BookmarkRecord[];
  highlights: HighlightRecord[];
}

export interface KnowledgeBaseProps {
  stages: { number: number; title: string }[];
  cheatsheetsHref: string;
  curriculumHref: string;
}

function readHash(): { tab: Tab; note: string | null } {
  if (typeof location === 'undefined') return { tab: 'notes', note: null };
  const h = location.hash.replace('#', '');
  const params = new URLSearchParams(location.search);
  const tab = (TABS.some((t) => t.id === h) ? h : 'notes') as Tab;
  return { tab, note: params.get('note') };
}

export default function KnowledgeBase({ stages, cheatsheetsHref, curriculumHref }: KnowledgeBaseProps) {
  const [state] = useStoreQuery<Data>(
    async () => {
      const n = await import('../../lib/notes');
      const [notes, bookmarks, highlights] = await Promise.all([n.listNotes(), n.listBookmarks(), n.listHighlights()]);
      return { notes, bookmarks, highlights };
    },
    [],
    (d) => ['notes', 'bookmarks', 'highlights'].includes(d.table),
  );
  const [lessons, setLessons] = useState<Map<string, LessonLite>>(new Map());
  const [tab, setTab] = useState<Tab>('notes');
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState<string>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  const [exporting, setExporting] = useState(false);
  const undoTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const { tab, note } = readHash();
    setTab(tab);
    if (note) setSelected(note);
    import('../../lib/notes/lessons').then(({ loadLessonIndex }) => loadLessonIndex().then(setLessons)).catch(() => undefined);
    const onHash = () => setTab(readHash().tab);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  function switchTab(t: Tab) {
    setTab(t);
    history.replaceState(null, '', `${location.pathname}${t === 'notes' ? '' : `#${t}`}`);
  }

  const data = state.status === 'ready' ? state.data : { notes: [], bookmarks: [], highlights: [] };
  const lessonOf = (id?: string) => (id ? lessons.get(id) : undefined);
  const q = query.trim().toLowerCase();
  const inStage = (lessonId?: string) => stage === 'all' || (stage === 'free' ? !lessonId : String(lessonOf(lessonId)?.stage) === stage);
  const matches = (...parts: (string | undefined)[]) => !q || parts.some((p) => p?.toLowerCase().includes(q));

  const notes = useMemo(
    () =>
      data.notes.filter((n) => {
        const l = lessonOf(n.lessonId);
        return inStage(n.lessonId) && matches(n.title, n.body, n.tags.join(' '), l?.title, l?.code);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.notes, q, stage, lessons],
  );
  const bookmarks = useMemo(
    () =>
      data.bookmarks.filter((b) => {
        const l = lessonOf(b.lessonId);
        return inStage(b.lessonId) && matches(b.label, l?.title, l?.code, b.anchor);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.bookmarks, q, stage, lessons],
  );
  const highlights = useMemo(
    () =>
      data.highlights.filter((h) => {
        const l = lessonOf(h.lessonId);
        return inStage(h.lessonId) && matches(h.quote, h.note, l?.title, l?.code);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.highlights, q, stage, lessons],
  );
  const counts: Record<Tab, number> = { notes: notes.length, bookmarks: bookmarks.length, highlights: highlights.length };
  const current = selected ? data.notes.find((n) => n.id === selected) : undefined;

  function offerUndo(label: string, run: () => Promise<void>) {
    window.clearTimeout(undoTimer.current);
    setUndo({ label, run });
    announce(`${label}. Undo available.`);
    undoTimer.current = window.setTimeout(() => setUndo(null), 8000);
  }

  async function newNote() {
    const { createNote } = await import('../../lib/notes');
    const n = await createNote({ title: '' });
    switchTab('notes');
    setQuery('');
    setStage('all');
    setSelected(n.id);
  }

  async function exportMarkdown() {
    setExporting(true);
    try {
      const { exportNotesMarkdown, downloadText, notesFileName } = await import('../../lib/backup');
      const md = await exportNotesMarkdown((id) => lessons.get(id), location.origin);
      downloadText(notesFileName(), md, 'text/markdown');
      announce('Notes exported as Markdown');
    } finally {
      setExporting(false);
    }
  }

  const lessonLabel = (id?: string) => {
    const l = lessonOf(id);
    return l ? `${l.code} · ${l.title}` : id ?? 'Free-standing note';
  };
  const lessonLink = (id: string, anchor?: string) => {
    const l = lessonOf(id);
    return l ? `${l.href}${anchor ? `#${anchor}` : ''}` : undefined;
  };

  const empty = state.status === 'ready' && data.notes.length + data.bookmarks.length + data.highlights.length === 0;

  return (
    <div className="dk">
      <div className="dk-toolbar">
        <div className="dk-tabs" role="tablist" aria-label="Knowledge Base">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`dk-tab-${t.id}`}
              type="button"
              role="tab"
              className="dk-tab"
              aria-selected={tab === t.id}
              aria-controls={`dk-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => switchTab(t.id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                e.preventDefault();
                const i = TABS.findIndex((x) => x.id === tab);
                const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
                switchTab(next.id);
                document.getElementById(`dk-tab-${next.id}`)?.focus();
              }}
            >
              {t.label}
              <span className="dn-count">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="dk-filters">
          <label className="dk-search">
            <Search size={15} aria-hidden />
            <span className="sr-only">Search notes, bookmarks and highlights</span>
            <input className="input" type="search" placeholder="Search your knowledge…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            <span className="sr-only">Filter by stage</span>
            <select className="select dk-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="all">All stages</option>
              {stages.map((s) => (
                <option key={s.number} value={String(s.number)}>
                  Stage {s.number} · {s.title}
                </option>
              ))}
              <option value="free">Free-standing notes</option>
            </select>
          </label>
          <button type="button" className="btn btn-secondary" onClick={exportMarkdown} disabled={exporting || state.status !== 'ready'}>
            <Download size={15} aria-hidden /> Export Markdown
          </button>
          <button type="button" className="btn btn-primary" onClick={newNote} disabled={state.status !== 'ready'}>
            <Plus size={15} aria-hidden /> New note
          </button>
        </div>
      </div>

      {undo && (
        <div className="dk-undo" role="status">
          <span>{undo.label}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              await undo.run();
              setUndo(null);
            }}
          >
            <Undo2 size={14} aria-hidden /> Undo
          </button>
        </div>
      )}

      {state.status === 'loading' && (
        <div className="dk-loading" aria-busy="true" aria-label="Loading your knowledge base">
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-16 w-2/3" />
        </div>
      )}
      {state.status === 'error' && (
        <div className="empty-state" role="alert">
          <p className="text-md font-semibold text-fg">Your knowledge base could not be opened</p>
          <p className="hint max-w-[52ch]">This browser is blocking on-device storage (private browsing or disabled site data). Nothing has been lost; open the academy in a normal window.</p>
        </div>
      )}

      {empty ? (
        <div className="empty-state">
          <span className="empty-state-icon" aria-hidden>
            <NotebookPen size={20} />
          </span>
          <p className="text-md font-semibold text-fg">Your knowledge base is empty</p>
          <p className="max-w-[52ch] text-ui text-fg-muted leading-relaxed">
            While reading a lesson, use <strong>Notes</strong> to write Markdown notes tied to a section, <strong>Bookmark</strong> to save it, and select text to highlight it. Everything collects here and stays on this device.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <a className="btn btn-secondary" href={curriculumHref}>
              Browse the curriculum
            </a>
            <button type="button" className="btn btn-ghost" onClick={newNote}>
              <Plus size={15} aria-hidden /> Write a free-standing note
            </button>
          </div>
        </div>
      ) : state.status === 'ready' && tab === 'notes' ? (
        <div className="dk-notes" role="tabpanel" id="dk-panel-notes" aria-labelledby="dk-tab-notes" data-editing={current ? 'true' : undefined}>
          <ul className="dk-note-list" aria-label="Notes">
            {notes.length === 0 && <li className="hint dk-none">No notes match.</li>}
            {notes.map((n) => (
              <li key={n.id}>
                <button type="button" className="dk-note-item" aria-current={n.id === selected ? 'true' : undefined} onClick={() => setSelected(n.id)}>
                  <span className="dn-item-title">{n.title || excerpt(n.body, 60) || 'Untitled note'}</span>
                  {n.body && <span className="dn-item-text">{excerpt(n.body, 120)}</span>}
                  <span className="dn-item-meta">
                    <span className="truncate">{n.lessonId ? lessonOf(n.lessonId)?.code ?? n.lessonId : 'Free-standing'}</span>
                    <span>{relativeTime(n.updatedAt)}</span>
                    {n.tags.slice(0, 3).map((t) => (
                      <span key={t} className="dk-tag">
                        #{t}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="dk-editor-pane">
            {current ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm dk-back" onClick={() => setSelected(null)}>
                  <ArrowLeft size={14} aria-hidden /> All notes
                </button>
                <NoteEditor
                  note={current}
                  onDelete={async (n) => {
                    const { deleteNote, restoreNote } = await import('../../lib/notes');
                    await deleteNote(n.id);
                    setSelected(null);
                    offerUndo('Note deleted', async () => {
                      await restoreNote(n.id);
                      setSelected(n.id);
                    });
                  }}
                  context={
                    current.lessonId ? (
                      <a className="dn-anchor-link" href={lessonLink(current.lessonId, current.anchor)}>
                        <ExternalLink size={12} aria-hidden /> {lessonLabel(current.lessonId)}
                      </a>
                    ) : (
                      <span>Free-standing note</span>
                    )
                  }
                />
              </>
            ) : (
              <div className="dk-editor-empty">
                <NotebookPen size={20} aria-hidden />
                <p>Select a note to read or edit it.</p>
              </div>
            )}
          </div>
        </div>
      ) : state.status === 'ready' && tab === 'bookmarks' ? (
        <div role="tabpanel" id="dk-panel-bookmarks" aria-labelledby="dk-tab-bookmarks">
          {bookmarks.length === 0 ? (
            <EmptyTab icon={<Bookmark size={20} />} title={q || stage !== 'all' ? 'No bookmarks match' : 'No bookmarks yet'} body="Use Bookmark in a lesson header, or bookmark a section from the lesson notebook." />
          ) : (
            <ul className="dk-grid">
              {group(bookmarks, (b) => b.lessonId).map(([lessonId, items]) => (
                <li key={lessonId} className="card dk-group">
                  <a className="dk-group-title" href={lessonLink(lessonId)}>
                    {lessonLabel(lessonId)}
                  </a>
                  <ul className="dk-rows">
                    {items.map((b) => (
                      <li key={b.id} className="dk-row">
                        <a className="link" href={lessonLink(lessonId, b.anchor)}>
                          {b.anchor ? b.label ?? b.anchor : 'Whole lesson'}
                        </a>
                        <span className="hint">{relativeTime(b.createdAt)}</span>
                        <button
                          type="button"
                          className="icon-btn icon-btn-sm"
                          aria-label={`Remove bookmark ${b.label ?? ''}`}
                          onClick={async () => {
                            const { removeBookmark, restoreBookmark } = await import('../../lib/notes');
                            await removeBookmark(b.id);
                            offerUndo('Bookmark removed', () => restoreBookmark(b.id));
                          }}
                        >
                          <BookmarkMinus size={14} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : state.status === 'ready' && tab === 'highlights' ? (
        <div role="tabpanel" id="dk-panel-highlights" aria-labelledby="dk-tab-highlights">
          {highlights.length === 0 ? (
            <EmptyTab icon={<Highlighter size={20} />} title={q || stage !== 'all' ? 'No highlights match' : 'No highlights yet'} body="Select text while reading a lesson and pick a color. Highlights re-attach even after small edits to the lesson." />
          ) : (
            <ul className="dk-grid">
              {group(highlights, (h) => h.lessonId).map(([lessonId, items]) => (
                <li key={lessonId} className="card dk-group">
                  <a className="dk-group-title" href={lessonLink(lessonId)}>
                    {lessonLabel(lessonId)}
                  </a>
                  <ul className="dk-rows">
                    {items.map((h) => (
                      <li key={h.id} className="dk-hl" data-color={h.color}>
                        <blockquote className="dn-hl-quote">{h.quote}</blockquote>
                        {h.note && <p className="dn-hl-note">{h.note}</p>}
                        <div className="dn-hl-actions">
                          <span className="hint">{relativeTime(h.createdAt)}</span>
                          {lessonLink(lessonId, h.sectionId) && (
                            <a className="btn btn-ghost btn-sm" href={lessonLink(lessonId, h.sectionId)}>
                              Open
                            </a>
                          )}
                          <button
                            type="button"
                            className="icon-btn icon-btn-sm"
                            aria-label="Remove highlight"
                            onClick={async () => {
                              const { removeHighlight, restoreHighlight } = await import('../../lib/notes');
                              await removeHighlight(h.id);
                              offerUndo('Highlight removed', () => restoreHighlight(h.id));
                            }}
                          >
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      {!empty && state.status === 'ready' && (
        <p className="hint dk-foot">
          Looking for revision material? Printable revision sheets live in <a className="link" href={cheatsheetsHref}>Cheat Sheets</a>.
        </p>
      )}
    </div>
  );
}

function group<T>(items: T[], key: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    m.set(k, [...(m.get(k) ?? []), it]);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
}

function EmptyTab({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden>
        {icon}
      </span>
      <p className="text-md font-semibold text-fg">{title}</p>
      <p className="max-w-[52ch] text-ui text-fg-muted leading-relaxed">{body}</p>
    </div>
  );
}
