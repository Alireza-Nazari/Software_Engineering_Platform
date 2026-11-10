/**
 * Flashcard generation and editing rules (SPEC 4.2 §15, 10.2) — pure functions.
 *  - Every key point in flashcards.yaml emits one card; `cards:` adds extra ones.
 *  - Lesson cards keep the id "<lessonId>#<cardId>" so progress survives content edits.
 *  - When lesson content changes, an unedited card takes the new text; a card the learner
 *    edited keeps the learner's text (`edited: true`). Deleted cards are never resurrected.
 *  - Learner cards ("custom:<uuid>") are created, edited and deleted freely.
 * OWNER: review.
 */
import type { FlashcardRecord } from '../db/schema';
import { newCardState } from './scheduler';
import type { CardSeed, DeckLesson } from './types';

export const MAX_CARD_TEXT = 4000;

interface KeyPointLike {
  id: string;
  card: { front: string; back: string };
}
interface ExtraCardLike {
  id: string;
  front: string;
  back: string;
  tags?: string[];
}

/** Seeds from a lesson's flashcards.yaml data (key-point cards first, in lesson order). */
export function seedsFromLessonData(lessonId: string, keyPoints: KeyPointLike[], cards: ExtraCardLike[]): CardSeed[] {
  return [
    ...keyPoints.map((k) => ({ id: `${lessonId}#${k.id}`, lessonId, front: k.card.front, back: k.card.back, tags: ['key-point'] })),
    ...cards.map((c) => ({ id: `${lessonId}#${c.id}`, lessonId, front: c.front, back: c.back, tags: c.tags ?? [] })),
  ];
}

/** Seeds from a lesson of the published deck (/review/deck.json). */
export function seedsFromDeckLesson(l: DeckLesson): CardSeed[] {
  return l.cards.map((c) => ({ id: c.id, lessonId: l.lessonId, front: c.front, back: c.back, tags: c.fromKeyPoint ? ['key-point'] : [] }));
}

export function newLessonCard(seed: CardSeed, now: number, order = 0): FlashcardRecord {
  // `order` keeps lesson order stable for new cards created in the same millisecond.
  const t = now + order;
  return {
    id: seed.id,
    lessonId: seed.lessonId,
    source: 'lesson',
    front: seed.front,
    back: seed.back,
    tags: seed.tags,
    edited: false,
    suspended: false,
    due: t,
    fsrs: newCardState(t),
    createdAt: t,
    updatedAt: now,
  };
}

/**
 * Reconciles one seed with the learner's existing record.
 * Returns the record to write, or null when nothing needs to change.
 */
export function reconcileLessonCard(existing: FlashcardRecord | undefined, seed: CardSeed, now: number, order = 0): FlashcardRecord | null {
  if (!existing) return newLessonCard(seed, now, order);
  if (existing.deletedAt || existing.edited) return null;
  if (existing.front === seed.front && existing.back === seed.back && sameTags(existing.tags, seed.tags)) return null;
  return { ...existing, front: seed.front, back: seed.back, tags: seed.tags, updatedAt: now };
}

function sameTags(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

export interface CardDraft {
  front: string;
  back: string;
  tags?: string[];
  lessonId?: string;
}

export interface DraftErrors {
  front?: string;
  back?: string;
}

export function validateDraft(d: CardDraft): DraftErrors {
  const e: DraftErrors = {};
  if (!d.front.trim()) e.front = 'Write the question side of the card.';
  else if (d.front.length > MAX_CARD_TEXT) e.front = `Keep it under ${MAX_CARD_TEXT} characters.`;
  if (!d.back.trim()) e.back = 'Write the answer side of the card.';
  else if (d.back.length > MAX_CARD_TEXT) e.back = `Keep it under ${MAX_CARD_TEXT} characters.`;
  return e;
}

/** "python, Big O ,  python" -> ["python", "big-o"] */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  for (const raw of input.split(/[,\n]/)) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '');
    if (t) seen.add(t);
  }
  return [...seen].slice(0, 12);
}

export function newCustomCard(id: string, d: CardDraft, now: number): FlashcardRecord {
  return {
    id: id.startsWith('custom:') ? id : `custom:${id}`,
    lessonId: d.lessonId || undefined,
    source: 'custom',
    front: d.front.trim(),
    back: d.back.trim(),
    tags: d.tags ?? [],
    edited: true,
    suspended: false,
    due: now,
    fsrs: newCardState(now),
    createdAt: now,
    updatedAt: now,
  };
}

/** Applies a learner edit. Lesson cards become `edited` so content updates no longer overwrite them. */
export function applyEdit(card: FlashcardRecord, d: CardDraft, now: number): FlashcardRecord {
  const front = d.front.trim();
  const back = d.back.trim();
  const changedText = front !== card.front || back !== card.back;
  return {
    ...card,
    front,
    back,
    tags: d.tags ?? card.tags,
    edited: card.source === 'custom' ? true : card.edited || changedText,
    updatedAt: now,
  };
}

/** Restores a lesson card's published text (undo the learner's edit). */
export function revertToLesson(card: FlashcardRecord, seed: CardSeed, now: number): FlashcardRecord {
  return { ...card, front: seed.front, back: seed.back, tags: seed.tags, edited: false, updatedAt: now };
}

/** Card filter used by the deck browser. */
export type CardFilter = 'all' | 'due' | 'new' | 'learning' | 'review' | 'suspended' | 'custom' | 'edited' | 'leech';

export const LEECH_LAPSES = 4;

export function isLeech(c: FlashcardRecord): boolean {
  return c.fsrs.lapses >= LEECH_LAPSES;
}

export function matchesFilter(c: FlashcardRecord, f: CardFilter, now: number): boolean {
  if (c.deletedAt) return false;
  switch (f) {
    case 'all':
      return true;
    case 'due':
      return !c.suspended && c.fsrs.state !== 0 && c.fsrs.due <= now;
    case 'new':
      return c.fsrs.state === 0;
    case 'learning':
      return c.fsrs.state === 1 || c.fsrs.state === 3;
    case 'review':
      return c.fsrs.state === 2;
    case 'suspended':
      return c.suspended;
    case 'custom':
      return c.source === 'custom';
    case 'edited':
      return c.source === 'lesson' && c.edited;
    case 'leech':
      return isLeech(c);
  }
}

export function matchesSearch(c: FlashcardRecord, q: string, lessonTitle?: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [c.front, c.back, c.tags.join(' '), c.lessonId ?? '', lessonTitle ?? ''].some((s) => s.toLowerCase().includes(needle));
}
