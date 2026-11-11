/**
 * Search over the learner's own notes (Dexie `notes` table, SPEC 9.11 "search over … notes").
 * Dexie is imported dynamically, so pages that never open the palette never load it.
 * Client-only. Owner: discover.
 */
import { fold } from './match';

export interface NoteHit {
  id: string;
  title: string;
  lessonId?: string;
  anchor?: string;
  /** Plain-text snippet around the first hit. */
  snippet: string;
  updatedAt: number;
}

export interface NoteLike {
  id: string;
  title: string;
  body: string;
  tags: string[];
  lessonId?: string;
  anchor?: string;
  updatedAt: number;
  deletedAt?: number;
}

/** Pure matcher (unit-tested): every query word must appear in the title, tags or body. */
export function matchNotes(notes: NoteLike[], query: string, limit = 5): NoteHit[] {
  const words = fold(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: { n: NoteLike; score: number; at: number }[] = [];
  for (const n of notes) {
    if (n.deletedAt) continue;
    const title = fold(n.title);
    const body = fold(stripMarkdown(n.body));
    const tags = fold(n.tags.join(' '));
    if (!words.every((w) => title.includes(w) || body.includes(w) || tags.includes(w))) continue;
    const score = words.reduce((s, w) => s + (title.includes(w) ? 3 : 0) + (tags.includes(w) ? 2 : 0) + (body.includes(w) ? 1 : 0), 0);
    hits.push({ n, score, at: body.indexOf(words[0]!) });
  }
  hits.sort((a, b) => b.score - a.score || b.n.updatedAt - a.n.updatedAt);
  return hits.slice(0, limit).map(({ n, at }) => {
    const plain = stripMarkdown(n.body);
    const start = Math.max(0, at - 40);
    const snippet = (start > 0 ? '…' : '') + plain.slice(start, start + 120).trim() + (plain.length > start + 120 ? '…' : '');
    return { id: n.id, title: n.title || 'Untitled note', snippet, updatedAt: n.updatedAt, ...(n.lessonId ? { lessonId: n.lessonId } : {}), ...(n.anchor ? { anchor: n.anchor } : {}) };
  });
}

export function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Reads notes from IndexedDB and matches them. Resolves to [] when IndexedDB is unavailable. */
export async function searchNotes(query: string, limit = 5): Promise<NoteHit[]> {
  if (!query.trim() || typeof indexedDB === 'undefined') return [];
  try {
    const { getDB } = await import('../db');
    const notes = (await getDB().table('notes').toArray()) as NoteLike[];
    return matchNotes(notes, query, limit);
  } catch {
    return [];
  }
}
