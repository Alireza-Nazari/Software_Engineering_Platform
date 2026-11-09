/**
 * Lesson actions: bookmark toggle and the notes drawer.
 * OWNER: data — replace in place; keep LessonSlotProps. Foundation minimal version: bookmark
 * stored in Dexie, one Markdown note per lesson in a native <dialog> drawer.
 */
import { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, NotebookPen, X } from 'lucide-react';
import type { LessonSlotProps } from '../../contracts/islands';

export default function LessonActions({ lessonId, title }: LessonSlotProps) {
  const [bookmarked, setBookmarked] = useState(false);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const dialog = useRef<HTMLDialogElement>(null);
  const noteId = `lesson:${lessonId}`;

  useEffect(() => {
    import('../../lib/db')
      .then(async ({ getDB }) => {
        const db = getDB();
        const b = await db.bookmarks.where('lessonId').equals(lessonId).filter((x) => !x.deletedAt && !x.anchor).first();
        setBookmarked(!!b);
        const n = await db.notes.get(noteId);
        if (n && !n.deletedAt) setNote(n.body);
      })
      .catch(() => undefined);
  }, [lessonId, noteId]);

  async function toggleBookmark() {
    const next = !bookmarked;
    setBookmarked(next);
    try {
      const { getDB } = await import('../../lib/db');
      const db = getDB();
      const id = `lesson:${lessonId}`;
      const t = Date.now();
      if (next) await db.bookmarks.put({ id, lessonId, label: title, createdAt: t, updatedAt: t });
      else {
        const b = await db.bookmarks.get(id);
        if (b) await db.bookmarks.put({ ...b, deletedAt: t, updatedAt: t });
      }
    } catch {
      setBookmarked(!next);
    }
  }

  async function saveNote(body: string) {
    setSaved('saving');
    try {
      const { getDB } = await import('../../lib/db');
      const db = getDB();
      const prev = await db.notes.get(noteId);
      const t = Date.now();
      await db.notes.put({ id: noteId, lessonId, title: `Notes: ${title}`, body, tags: [], createdAt: prev?.createdAt ?? t, updatedAt: t });
      setSaved('saved');
    } catch {
      setSaved('idle');
    }
  }

  return (
    <div className="flex items-center gap-1">
      <button type="button" className="btn btn-ghost btn-sm" aria-pressed={bookmarked} onClick={toggleBookmark}>
        {bookmarked ? <BookmarkCheck size={15} aria-hidden /> : <Bookmark size={15} aria-hidden />}
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
        <NotebookPen size={15} aria-hidden /> Notes
      </button>
      <dialog ref={dialog} className="notes-drawer" aria-labelledby={`notes-title-${lessonId}`} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="notes-drawer-panel">
          <header className="notes-drawer-head">
            <h2 id={`notes-title-${lessonId}`} className="text-md font-semibold">
              Notes
            </h2>
            <button type="button" className="icon-btn" aria-label="Close notes" onClick={() => dialog.current?.close()}>
              <X size={18} aria-hidden />
            </button>
          </header>
          <p className="hint px-4">{title}</p>
          <textarea
            className="textarea notes-drawer-text"
            value={note}
            placeholder="Write in Markdown. Notes stay on this device."
            onChange={(e) => {
              setNote(e.target.value);
              setSaved('idle');
            }}
            onBlur={() => saveNote(note)}
            aria-label="Lesson notes (Markdown)"
          />
          <footer className="notes-drawer-foot">
            <span className="hint" role="status">
              {saved === 'saving' ? 'Saving…' : saved === 'saved' ? 'Saved on this device' : ' '}
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => saveNote(note)}>
              Save
            </button>
          </footer>
        </div>
      </dialog>
    </div>
  );
}
