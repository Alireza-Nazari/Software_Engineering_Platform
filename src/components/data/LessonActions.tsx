/**
 * Lesson actions in the lesson header: bookmark toggle, the lesson notebook drawer (notes,
 * highlights, section bookmarks) and text highlighting in the lesson body (select text →
 * color toolbar; click a highlight → change color, add note, remove).
 * Listens to `sea:open-notes` (window event) so the command palette can open the drawer.
 * OWNER: data. Contract: LessonSlotProps.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, BookmarkCheck, NotebookPen, Trash2, MessageSquarePlus } from 'lucide-react';
import type { LessonSlotProps } from '../../contracts/islands';
import type { BookmarkRecord, HighlightColor, HighlightRecord, NoteRecord } from '../../lib/db/schema';
import { useStoreQuery, announce } from './hooks';
import { NotesDrawer, type DrawerTab } from './NotesDrawer';
import { lessonRoot, paintHighlights } from './highlighter';
import './data.css';

export const OPEN_NOTES_EVENT = 'sea:open-notes';
const COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink'];

interface Data {
  bookmarked: boolean;
  notes: NoteRecord[];
  highlights: HighlightRecord[];
  bookmarks: BookmarkRecord[];
}

type Toolbar =
  | { kind: 'new'; x: number; y: number; sel: { quote: string; prefix: string; suffix: string; sectionId?: string }; focus?: boolean }
  | { kind: 'edit'; x: number; y: number; id: string; color: HighlightColor };

export default function LessonActions({ lessonId, title, sections, version }: LessonSlotProps) {
  const [state] = useStoreQuery<Data>(
    async () => {
      const n = await import('../../lib/notes');
      const [bookmarked, notes, highlights, bookmarks] = await Promise.all([n.isBookmarked(lessonId), n.listNotes(lessonId), n.listHighlights(lessonId), n.listBookmarks(lessonId)]);
      return { bookmarked, notes, highlights, bookmarks };
    },
    [lessonId],
    (d) => ['notes', 'bookmarks', 'highlights'].includes(d.table) && (!d.lessonId || d.lessonId === lessonId),
  );
  const data = state.status === 'ready' ? state.data : null;
  const [optimisticBm, setOptimisticBm] = useState<boolean | null>(null);
  const bookmarked = optimisticBm ?? data?.bookmarked ?? false;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('notes');
  const [editId, setEditId] = useState<string | null>(null);
  const [orphans, setOrphans] = useState<Set<string>>(new Set());
  const [toolbar, setToolbar] = useState<Toolbar | null>(null);
  const [failed, setFailed] = useState(false);
  const notesBtn = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => setOptimisticBm(null), [data?.bookmarked]);

  // ---- paint highlights whenever they change
  const highlights = data?.highlights;
  useEffect(() => {
    const root = lessonRoot();
    if (!root || !highlights) return;
    setOrphans(new Set(paintHighlights(root, highlights)));
  }, [highlights]);

  // ---- open from elsewhere (command palette, keyboard shortcut)
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: DrawerTab; noteId?: string }>).detail;
      if (detail?.tab) setTab(detail.tab);
      if (detail?.noteId) setEditId(detail.noteId);
      setOpen(true);
    };
    window.addEventListener(OPEN_NOTES_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_NOTES_EVENT, onOpen);
  }, []);

  // ---- selection → toolbar
  const showForSelection = useCallback((focus = false) => {
    const root = lessonRoot();
    const sel = window.getSelection();
    if (!root || !sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;
    void import('../../lib/notes/anchor').then(({ describeRange }) => {
      const d = describeRange(root, range);
      if (!d || d.quote.length > 2000) return;
      const rect = range.getBoundingClientRect();
      setToolbar({ kind: 'new', x: rect.left + rect.width / 2, y: rect.top, sel: d, focus });
    });
  }, []);

  useEffect(() => {
    const root = lessonRoot();
    if (!root) return;
    const onUp = (e: Event) => {
      if (toolbarRef.current?.contains(e.target as Node)) return;
      window.setTimeout(() => showForSelection(false), 0);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      // Releasing Shift ends a keyboard selection: show the toolbar and focus it.
      if (e.key === 'Shift') window.setTimeout(() => showForSelection(true), 0);
    };
    const onClick = (e: MouseEvent) => {
      const mark = (e.target as HTMLElement).closest?.('mark.sea-hl') as HTMLElement | null;
      if (!mark || !window.getSelection()?.isCollapsed) return;
      const rect = mark.getBoundingClientRect();
      setToolbar({ kind: 'edit', x: rect.left + rect.width / 2, y: rect.top, id: mark.dataset.hlId!, color: (mark.dataset.color as HighlightColor) ?? 'yellow' });
    };
    const onSelChange = () => {
      const sel = window.getSelection();
      if (sel?.isCollapsed) setToolbar((t) => (t?.kind === 'new' ? null : t));
    };
    root.addEventListener('mouseup', onUp);
    root.addEventListener('touchend', onUp);
    document.addEventListener('keyup', onKeyUp);
    root.addEventListener('click', onClick);
    document.addEventListener('selectionchange', onSelChange);
    return () => {
      root.removeEventListener('mouseup', onUp);
      root.removeEventListener('touchend', onUp);
      document.removeEventListener('keyup', onKeyUp);
      root.removeEventListener('click', onClick);
      document.removeEventListener('selectionchange', onSelChange);
    };
  }, [showForSelection]);

  // Keyboard selections move focus into the toolbar so it is operable without a mouse.
  useEffect(() => {
    if (toolbar?.kind === 'new' && toolbar.focus) toolbarRef.current?.querySelector('button')?.focus();
  }, [toolbar]);

  // Close the toolbar on scroll, resize, Escape and outside clicks.
  useEffect(() => {
    if (!toolbar) return;
    const close = () => setToolbar(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (toolbarRef.current?.contains(t) || t.closest?.('mark.sea-hl')) return;
      if (lessonRoot()?.contains(t)) return; // a new selection may be starting
      close();
    };
    window.addEventListener('scroll', close, { passive: true });
    window.addEventListener('resize', close);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('scroll', close);
      window.removeEventListener('resize', close);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [toolbar]);

  async function highlight(color: HighlightColor, withNote = false) {
    if (!toolbar) return;
    try {
      const n = await import('../../lib/notes');
      if (toolbar.kind === 'new') {
        const h = await n.addHighlight({ lessonId, ...toolbar.sel, color, lessonVersion: version });
        window.getSelection()?.removeAllRanges();
        announce('Highlighted');
        if (withNote) {
          const note = await n.createNote({ lessonId, anchor: toolbar.sel.sectionId, title: '', body: `> ${h.quote.replace(/\s+/g, ' ').trim()}\n\n` });
          setEditId(note.id);
          setTab('notes');
          setOpen(true);
        }
      } else if (withNote) {
        const all = data?.highlights ?? [];
        const h = all.find((x) => x.id === toolbar.id);
        const note = await n.createNote({ lessonId, anchor: h?.sectionId, title: '', body: h ? `> ${h.quote.replace(/\s+/g, ' ').trim()}\n\n` : '' });
        setEditId(note.id);
        setTab('notes');
        setOpen(true);
      } else await n.updateHighlight(toolbar.id, { color });
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setToolbar(null);
  }

  async function removeCurrent() {
    if (toolbar?.kind !== 'edit') return;
    const n = await import('../../lib/notes');
    await n.removeHighlight(toolbar.id);
    announce('Highlight removed. Undo from the notebook.');
    setToolbar(null);
  }

  async function toggleBookmark() {
    const next = !bookmarked;
    setOptimisticBm(next);
    try {
      const { setBookmark } = await import('../../lib/notes');
      await setBookmark(lessonId, next, { label: title });
      announce(next ? 'Lesson bookmarked' : 'Bookmark removed');
    } catch {
      setOptimisticBm(!next);
      setFailed(true);
    }
  }

  const noteCount = data ? data.notes.length + data.highlights.length : 0;

  return (
    <div className="flex items-center gap-1">
      <button type="button" className="btn btn-ghost btn-sm" aria-pressed={bookmarked} onClick={toggleBookmark} disabled={state.status === 'loading'}>
        {bookmarked ? <BookmarkCheck size={15} aria-hidden className="text-accent" /> : <Bookmark size={15} aria-hidden />}
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>
      <button
        ref={notesBtn}
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => {
          setOpen(true);
        }}
        aria-haspopup="dialog"
      >
        <NotebookPen size={15} aria-hidden /> Notes
        {noteCount > 0 && (
          <span className="dn-count" aria-label={`${noteCount} items`}>
            {noteCount}
          </span>
        )}
      </button>
      {failed && (
        <span className="hint text-danger" role="alert">
          Storage unavailable
        </span>
      )}
      {data && (
        <NotesDrawer
          lessonId={lessonId}
          title={title}
          sections={sections}
          notes={data.notes}
          highlights={data.highlights}
          orphans={orphans}
          bookmarks={data.bookmarks}
          open={open}
          tab={tab}
          editId={editId}
          onTab={setTab}
          onEdit={setEditId}
          onClose={() => {
            setOpen(false);
            setEditId(null);
            notesBtn.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {toolbar &&
        createPortal(
          <div
            ref={toolbarRef}
            className="dh-toolbar"
            role="toolbar"
            aria-label={toolbar.kind === 'new' ? 'Highlight selection' : 'Edit highlight'}
            style={{ '--x': `${Math.round(toolbar.x)}px`, '--y': `${Math.round(toolbar.y)}px` } as React.CSSProperties}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              const btns = [...(toolbarRef.current?.querySelectorAll('button') ?? [])];
              const i = btns.indexOf(document.activeElement as HTMLButtonElement);
              btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length]?.focus();
              e.preventDefault();
            }}
          >
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className="dh-swatch"
                data-color={c}
                aria-label={`${toolbar.kind === 'new' ? 'Highlight' : 'Change to'} ${c}`}
                aria-pressed={toolbar.kind === 'edit' ? toolbar.color === c : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => highlight(c)}
              />
            ))}
            <span className="dh-sep" aria-hidden />
            <button type="button" className="dh-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => highlight(toolbar.kind === 'edit' ? toolbar.color : 'yellow', true)}>
              <MessageSquarePlus size={14} aria-hidden /> Note
            </button>
            {toolbar.kind === 'edit' && (
              <button type="button" className="dh-btn" aria-label="Remove highlight" onClick={removeCurrent}>
                <Trash2 size={14} aria-hidden />
              </button>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
