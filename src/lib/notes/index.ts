/**
 * Notes, bookmarks and highlights over the learner store (browser-only). Every write sets
 * `updatedAt`; deletions are soft (`deletedAt`) so backups can propagate them. Owner: data.
 */
import { emitDataChange, getDB, newId, now } from '../db';
import type { BookmarkRecord, HighlightColor, HighlightRecord, NoteRecord } from '../db/schema';

const alive = <T extends { deletedAt?: number }>(r: T | undefined): r is T => !!r && !r.deletedAt;

// ------------------------------------------------------------------ notes

export async function listNotes(lessonId?: string): Promise<NoteRecord[]> {
  const db = getDB();
  const rows = lessonId ? await db.notes.where('lessonId').equals(lessonId).toArray() : await db.notes.toArray();
  return rows.filter(alive).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNote(id: string): Promise<NoteRecord | undefined> {
  const n = await getDB().notes.get(id);
  return alive(n) ? n : undefined;
}

export async function createNote(init: Partial<Pick<NoteRecord, 'lessonId' | 'anchor' | 'title' | 'body' | 'tags'>> = {}): Promise<NoteRecord> {
  const t = now();
  const note: NoteRecord = {
    id: newId(),
    title: init.title ?? '',
    body: init.body ?? '',
    tags: init.tags ?? [],
    createdAt: t,
    updatedAt: t,
    ...(init.lessonId ? { lessonId: init.lessonId } : {}),
    ...(init.anchor ? { anchor: init.anchor } : {}),
  };
  await getDB().notes.put(note);
  emitDataChange({ table: 'notes', lessonId: note.lessonId });
  return note;
}

export async function updateNote(id: string, patch: Partial<Pick<NoteRecord, 'title' | 'body' | 'tags' | 'anchor'>>): Promise<NoteRecord | undefined> {
  const db = getDB();
  const prev = await db.notes.get(id);
  if (!prev) return undefined;
  const next: NoteRecord = { ...prev, ...patch, updatedAt: now() };
  delete next.deletedAt;
  await db.notes.put(next);
  emitDataChange({ table: 'notes', lessonId: next.lessonId });
  return next;
}

export async function deleteNote(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.notes.get(id);
  if (!prev) return;
  const t = now();
  await db.notes.put({ ...prev, deletedAt: t, updatedAt: t });
  emitDataChange({ table: 'notes', lessonId: prev.lessonId });
}

/** Undo a soft delete. */
export async function restoreNote(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.notes.get(id);
  if (!prev) return;
  const next = { ...prev, updatedAt: now() };
  delete next.deletedAt;
  await db.notes.put(next);
  emitDataChange({ table: 'notes', lessonId: prev.lessonId });
}

/** Parse "#tag" words from free text into normalized tags. */
export function parseTags(input: string): string[] {
  return [...new Set(input.split(/[\s,]+/).map((t) => t.replace(/^#/, '').trim().toLowerCase()).filter((t) => /^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(t)))].slice(0, 20);
}

// ------------------------------------------------------------------ bookmarks

/** Bookmark id: the lesson itself or a section inside it. */
export function bookmarkId(lessonId: string, anchor?: string): string {
  return anchor ? `lesson:${lessonId}#${anchor}` : `lesson:${lessonId}`;
}

export async function listBookmarks(lessonId?: string): Promise<BookmarkRecord[]> {
  const db = getDB();
  const rows = lessonId ? await db.bookmarks.where('lessonId').equals(lessonId).toArray() : await db.bookmarks.toArray();
  return rows.filter(alive).sort((a, b) => b.createdAt - a.createdAt);
}

export async function isBookmarked(lessonId: string, anchor?: string): Promise<boolean> {
  return alive(await getDB().bookmarks.get(bookmarkId(lessonId, anchor)));
}

export async function setBookmark(lessonId: string, on: boolean, opts: { anchor?: string; label?: string } = {}): Promise<void> {
  const db = getDB();
  const id = bookmarkId(lessonId, opts.anchor);
  const prev = await db.bookmarks.get(id);
  const t = now();
  if (on) {
    const rec: BookmarkRecord = { id, lessonId, createdAt: alive(prev) ? prev.createdAt : t, updatedAt: t };
    if (opts.anchor) rec.anchor = opts.anchor;
    if (opts.label ?? prev?.label) rec.label = opts.label ?? prev?.label;
    await db.bookmarks.put(rec);
  } else if (prev && !prev.deletedAt) {
    await db.bookmarks.put({ ...prev, deletedAt: t, updatedAt: t });
  }
  emitDataChange({ table: 'bookmarks', lessonId });
}

export async function removeBookmark(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.bookmarks.get(id);
  if (!prev || prev.deletedAt) return;
  const t = now();
  await db.bookmarks.put({ ...prev, deletedAt: t, updatedAt: t });
  emitDataChange({ table: 'bookmarks', lessonId: prev.lessonId });
}

export async function restoreBookmark(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.bookmarks.get(id);
  if (!prev) return;
  const next = { ...prev, updatedAt: now() };
  delete next.deletedAt;
  await db.bookmarks.put(next);
  emitDataChange({ table: 'bookmarks', lessonId: prev.lessonId });
}

// ------------------------------------------------------------------ highlights

export const HIGHLIGHT_COLORS: { id: HighlightColor; label: string }[] = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'pink', label: 'Pink' },
];

export async function listHighlights(lessonId?: string): Promise<HighlightRecord[]> {
  const db = getDB();
  const rows = lessonId ? await db.highlights.where('lessonId').equals(lessonId).toArray() : await db.highlights.toArray();
  return rows.filter(alive).sort((a, b) => a.createdAt - b.createdAt);
}

export async function addHighlight(h: Omit<HighlightRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<HighlightRecord> {
  const t = now();
  const rec: HighlightRecord = { ...h, id: newId(), createdAt: t, updatedAt: t };
  await getDB().highlights.put(rec);
  emitDataChange({ table: 'highlights', lessonId: h.lessonId });
  return rec;
}

export async function updateHighlight(id: string, patch: Partial<Pick<HighlightRecord, 'color' | 'note'>>): Promise<void> {
  const db = getDB();
  const prev = await db.highlights.get(id);
  if (!prev) return;
  await db.highlights.put({ ...prev, ...patch, updatedAt: now() });
  emitDataChange({ table: 'highlights', lessonId: prev.lessonId });
}

export async function removeHighlight(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.highlights.get(id);
  if (!prev || prev.deletedAt) return;
  const t = now();
  await db.highlights.put({ ...prev, deletedAt: t, updatedAt: t });
  emitDataChange({ table: 'highlights', lessonId: prev.lessonId });
}

export async function restoreHighlight(id: string): Promise<void> {
  const db = getDB();
  const prev = await db.highlights.get(id);
  if (!prev) return;
  const next = { ...prev, updatedAt: now() };
  delete next.deletedAt;
  await db.highlights.put(next);
  emitDataChange({ table: 'highlights', lessonId: prev.lessonId });
}
