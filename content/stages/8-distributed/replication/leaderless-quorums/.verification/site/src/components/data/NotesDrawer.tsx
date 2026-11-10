/**
 * Lesson notebook drawer: notes (Markdown, several per lesson, each tied to a section),
 * highlights and section bookmarks of the current lesson. Native <dialog> (focus trap,
 * Escape, inert background) sliding in from the right. Owner: data.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkMinus, Highlighter, NotebookPen, Plus, Trash2, Undo2, X, CornerDownRight } from 'lucide-react';
import type { BookmarkRecord, HighlightColor, HighlightRecord, NoteRecord } from '../../lib/db/schema';
import { excerpt } from '../../lib/notes/markdown';
import { NoteEditor } from './NoteEditor';
import { announce, relativeTime } from './hooks';
import { currentSection, scrollToHighlight, scrollToSection } from './highlighter';

export type DrawerTab = 'notes' | 'highlights' | 'bookmarks';

export interface NotesDrawerProps {
  lessonId: string;
  title: string;
  sections: { id: string; title: string }[];
  notes: NoteRecord[];
  highlights: HighlightRecord[];
  orphans: Set<string>;
  bookmarks: BookmarkRecord[];
  open: boolean;
  tab: DrawerTab;
  /** Note to open directly in the editor (e.g. created from a highlight). */
  editId: string | null;
  onTab: (t: DrawerTab) => void;
  onEdit: (id: string | null) => void;
  onClose: () => void;
}

const COLOR_LABEL: Record<HighlightColor, string> = { yellow: 'Yellow', green: 'Green', blue: 'Blue', pink: 'Pink' };

export function NotesDrawer(p: NotesDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [undo, setUndo] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);
  const sectionTitle = (id?: string) => p.sections.find((s) => s.id === id)?.title;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal();
    if (!p.open && d.open) d.close();
  }, [p.open]);

  useEffect(() => () => window.clearTimeout(undoTimer.current), []);

  function offerUndo(label: string, run: () => Promise<void>) {
    window.clearTimeout(undoTimer.current);
    setUndo({ label, run });
    announce(`${label}. Undo available.`);
    undoTimer.current = window.setTimeout(() => setUndo(null), 8000);
  }

  async function newNote() {
    const { createNote } = await import('../../lib/notes');
    const sec = currentSection();
    const n = await createNote({ lessonId: p.lessonId, anchor: sec?.id, title: '' });
    p.onEdit(n.id);
  }

  async function deleteNote(n: NoteRecord) {
    const { deleteNote, restoreNote } = await import('../../lib/notes');
    await deleteNote(n.id);
    p.onEdit(null);
    offerUndo('Note deleted', () => restoreNote(n.id));
  }

  async function removeHighlight(h: HighlightRecord) {
    const { removeHighlight, restoreHighlight } = await import('../../lib/notes');
    await removeHighlight(h.id);
    offerUndo('Highlight removed', () => restoreHighlight(h.id));
  }

  async function removeBookmark(b: BookmarkRecord) {
    const { removeBookmark, restoreBookmark } = await import('../../lib/notes');
    await removeBookmark(b.id);
    offerUndo('Bookmark removed', () => restoreBookmark(b.id));
  }

  async function bookmarkSection() {
    const sec = currentSection();
    if (!sec) return;
    const { setBookmark } = await import('../../lib/notes');
    await setBookmark(p.lessonId, true, { anchor: sec.id, label: sec.title });
    announce(`Bookmarked section ${sec.title}`);
  }

  const editing = p.editId ? p.notes.find((n) => n.id === p.editId) : undefined;
  const sectionMarks = p.bookmarks.filter((b) => b.anchor);
  const tabs: { id: DrawerTab; label: string; count: number }[] = [
    { id: 'notes', label: 'Notes', count: p.notes.length },
    { id: 'highlights', label: 'Highlights', count: p.highlights.length },
    { id: 'bookmarks', label: 'Sections', count: sectionMarks.length },
  ];

  function go(fn: () => void) {
    p.onClose();
    window.setTimeout(fn, 60);
  }

  return (
    <dialog
      ref={dialog}
      className="notes-drawer dn-drawer"
      aria-labelledby={`dn-title-${p.lessonId}`}
      onClose={p.onClose}
      onCancel={(e) => {
        e.preventDefault();
        p.onClose();
      }}
      onClick={(e) => e.target === dialog.current && p.onClose()}
    >
      <div className="notes-drawer-panel">
        <header className="notes-drawer-head">
          <div className="min-w-0">
            <h2 id={`dn-title-${p.lessonId}`} className="text-md font-semibold">
              Lesson notebook
            </h2>
            <p className="hint truncate">{p.title}</p>
          </div>
          <button type="button" className="icon-btn" aria-label="Close notebook" onClick={p.onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>

        {!editing && (
          <div className="dn-tabs" role="tablist" aria-label="Notebook sections">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`dn-tab-${t.id}`}
                aria-selected={p.tab === t.id}
                aria-controls={`dn-panel-${t.id}`}
                tabIndex={p.tab === t.id ? 0 : -1}
                className="dn-tab"
                onClick={() => p.onTab(t.id)}
                onKeyDown={(e) => {
                  const i = tabs.findIndex((x) => x.id === p.tab);
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
                    p.onTab(next.id);
                    document.getElementById(`dn-tab-${next.id}`)?.focus();
                  }
                }}
              >
                {t.label}
                <span className="dn-count">{t.count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="dn-scroll">
          {editing ? (
            <div className="dn-pane">
              <button type="button" className="btn btn-ghost btn-sm dn-back" onClick={() => p.onEdit(null)}>
                <ArrowLeft size={14} aria-hidden /> All notes
              </button>
              <NoteEditor
                note={editing}
                autoFocus
                onDelete={deleteNote}
                context={
                  editing.anchor ? (
                    <button type="button" className="dn-anchor-link" onClick={() => go(() => scrollToSection(editing.anchor!))}>
                      <CornerDownRight size={12} aria-hidden /> {sectionTitle(editing.anchor) ?? editing.anchor}
                    </button>
                  ) : null
                }
              />
            </div>
          ) : p.tab === 'notes' ? (
            <div className="dn-pane" role="tabpanel" id="dn-panel-notes" aria-labelledby="dn-tab-notes">
              <button type="button" className="btn btn-secondary btn-sm dn-new" onClick={newNote}>
                <Plus size={14} aria-hidden /> New note at this section
              </button>
              {p.notes.length === 0 ? (
                <Empty icon={<NotebookPen size={18} aria-hidden />} title="No notes for this lesson" body="Notes are Markdown, tied to the section you are reading, and stay on this device. They appear in your Knowledge Base and in the Markdown export." />
              ) : (
                <ul className="dn-list">
                  {p.notes.map((n) => (
                    <li key={n.id}>
                      <button type="button" className="dn-item" onClick={() => p.onEdit(n.id)}>
                        <span className="dn-item-title">{n.title || excerpt(n.body, 60) || 'Untitled note'}</span>
                        {n.body && n.title && <span className="dn-item-text">{excerpt(n.body, 140)}</span>}
                        <span className="dn-item-meta">
                          {n.anchor && <span>{sectionTitle(n.anchor) ?? n.anchor}</span>}
                          <span>{relativeTime(n.updatedAt)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : p.tab === 'highlights' ? (
            <div className="dn-pane" role="tabpanel" id="dn-panel-highlights" aria-labelledby="dn-tab-highlights">
              {p.highlights.length === 0 ? (
                <Empty icon={<Highlighter size={18} aria-hidden />} title="No highlights yet" body="Select text in the lesson and pick a color from the small toolbar that appears." />
              ) : (
                <ul className="dn-list">
                  {p.highlights.map((h) => {
                    const orphan = p.orphans.has(h.id);
                    return (
                      <li key={h.id} className="dn-hl" data-color={h.color}>
                        <blockquote className="dn-hl-quote">{h.quote}</blockquote>
                        {h.note && <p className="dn-hl-note">{h.note}</p>}
                        <div className="dn-hl-actions">
                          <span className="hint">
                            {COLOR_LABEL[h.color]}
                            {h.sectionId && sectionTitle(h.sectionId) ? ` · ${sectionTitle(h.sectionId)}` : ''}
                          </span>
                          {orphan ? (
                            <span className="badge badge-warning" title="The lesson text changed and this passage was not found.">
                              Text changed
                            </span>
                          ) : (
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(() => scrollToHighlight(h.id))}>
                              Go to
                            </button>
                          )}
                          <button type="button" className="icon-btn icon-btn-sm" aria-label="Remove highlight" onClick={() => removeHighlight(h)}>
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <div className="dn-pane" role="tabpanel" id="dn-panel-bookmarks" aria-labelledby="dn-tab-bookmarks">
              <button type="button" className="btn btn-secondary btn-sm dn-new" onClick={bookmarkSection}>
                <Bookmark size={14} aria-hidden /> Bookmark the section you are reading
              </button>
              {sectionMarks.length === 0 ? (
                <Empty icon={<Bookmark size={18} aria-hidden />} title="No section bookmarks" body="Bookmark a section to jump back to it later, from here or from your Knowledge Base." />
              ) : (
                <ul className="dn-list">
                  {sectionMarks.map((b) => (
                    <li key={b.id} className="dn-bm">
                      <button type="button" className="dn-item" onClick={() => go(() => scrollToSection(b.anchor!))}>
                        <span className="dn-item-title">{b.label ?? sectionTitle(b.anchor) ?? b.anchor}</span>
                        <span className="dn-item-meta">
                          <span>{relativeTime(b.createdAt)}</span>
                        </span>
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove bookmark ${b.label ?? ''}`} onClick={() => removeBookmark(b)}>
                        <BookmarkMinus size={14} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <footer className="notes-drawer-foot dn-foot">
          {undo ? (
            <>
              <span className="hint">{undo.label}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await undo.run();
                  setUndo(null);
                  announce('Restored');
                }}
              >
                <Undo2 size={14} aria-hidden /> Undo
              </button>
            </>
          ) : (
            <span className="hint">Everything here stays on this device. Back it up from Settings.</span>
          )}
        </footer>
      </div>
    </dialog>
  );
}

function Empty({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="dn-empty">
      <span className="empty-state-icon" aria-hidden>
        {icon}
      </span>
      <p className="font-semibold text-fg">{title}</p>
      <p className="hint">{body}</p>
    </div>
  );
}
