/**
 * Flashcard store: the browser-side glue between the pure SRS modules and the learner
 * database (Dexie). Browser only — import it dynamically from islands.
 * Evidence written here feeds the mastery engine (data team):
 *   review  value = rating 1..4, meta { cardId, state (before), interval days (after) }
 *   lapse   value = 1 when a card in the Review state is graded Again, meta { cardId }
 * OWNER: review.
 */
import { bumpActivity, getDB, newId } from '../db';
import type { EvidenceRecord, FlashcardRecord, ReviewRating, ReviewRecord } from '../db/schema';
import { SETTING_DEFAULTS } from '../db/schema';
import { applyEdit, newCustomCard, reconcileLessonCard, revertToLesson, type CardDraft } from './cards';
import { buildQueue, todayStats, type Queue } from './queue';
import { createSrs, type Srs } from './scheduler';
import { DEFAULT_REVIEW_SETTINGS, type CardSeed, type GradeUndo, type ReviewSettings } from './types';

export const AUTO_ADD_KEY = 'review.autoAddCards';
/** Fired on window after any change to the deck so other islands (dashboard panel, lesson panel) refresh. */
export const DECK_CHANGED_EVENT = 'sea:deck-changed';

function announce(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(DECK_CHANGED_EVENT));
}

// ------------------------------------------------------------------ settings

export async function getReviewSettings(): Promise<ReviewSettings> {
  const db = getDB();
  const rows = await db.settings.bulkGet(['learning.newCardsPerDay', 'learning.maxReviewsPerDay', 'learning.desiredRetention', AUTO_ADD_KEY]);
  const num = (i: number, key: keyof typeof SETTING_DEFAULTS, fallback: number) => {
    const v = rows[i]?.value ?? SETTING_DEFAULTS[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  };
  const auto = rows[3]?.value;
  return {
    newCardsPerDay: num(0, 'learning.newCardsPerDay', DEFAULT_REVIEW_SETTINGS.newCardsPerDay),
    maxReviewsPerDay: num(1, 'learning.maxReviewsPerDay', DEFAULT_REVIEW_SETTINGS.maxReviewsPerDay),
    desiredRetention: num(2, 'learning.desiredRetention', DEFAULT_REVIEW_SETTINGS.desiredRetention),
    autoAddCards: typeof auto === 'boolean' ? auto : DEFAULT_REVIEW_SETTINGS.autoAddCards,
  };
}

export async function saveReviewSettings(s: Partial<ReviewSettings>): Promise<void> {
  const db = getDB();
  const t = Date.now();
  const rows: { key: string; value: unknown; updatedAt: number }[] = [];
  if (s.newCardsPerDay !== undefined) rows.push({ key: 'learning.newCardsPerDay', value: clampInt(s.newCardsPerDay, 0, 500), updatedAt: t });
  if (s.maxReviewsPerDay !== undefined) rows.push({ key: 'learning.maxReviewsPerDay', value: clampInt(s.maxReviewsPerDay, 0, 9999), updatedAt: t });
  if (s.desiredRetention !== undefined) rows.push({ key: 'learning.desiredRetention', value: Math.min(0.97, Math.max(0.7, s.desiredRetention)), updatedAt: t });
  if (s.autoAddCards !== undefined) rows.push({ key: AUTO_ADD_KEY, value: s.autoAddCards, updatedAt: t });
  await db.settings.bulkPut(rows);
  srsCache = null;
  announce();
}

function clampInt(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));
}

let srsCache: { retention: number; srs: Promise<Srs> } | null = null;

/** The scheduler for the learner's current desired retention (cached). */
export async function getSrs(): Promise<Srs> {
  const { desiredRetention } = await getReviewSettings();
  if (!srsCache || srsCache.retention !== desiredRetention) srsCache = { retention: desiredRetention, srs: createSrs({ desiredRetention }) };
  return srsCache.srs;
}

// ------------------------------------------------------------------ deck sync

/**
 * Adds missing lesson cards and refreshes unedited ones whose text changed.
 * Returns how many were added and updated.
 */
export async function syncLessonCards(seeds: CardSeed[], now = Date.now()): Promise<{ added: number; updated: number }> {
  if (!seeds.length) return { added: 0, updated: 0 };
  const db = getDB();
  const result = await db.transaction('rw', db.flashcards, async () => {
    const existing = await db.flashcards.bulkGet(seeds.map((s) => s.id));
    const writes: FlashcardRecord[] = [];
    let added = 0;
    seeds.forEach((seed, i) => {
      const next = reconcileLessonCard(existing[i], seed, now, i);
      if (!next) return;
      if (!existing[i]) added++;
      writes.push(next);
    });
    if (writes.length) await db.flashcards.bulkPut(writes);
    return { added, updated: writes.length - added };
  });
  if (result.added || result.updated) announce();
  return result;
}

/** Refreshes text of lesson cards already in the deck, without adding new ones. */
export async function refreshLessonCards(seeds: CardSeed[], now = Date.now()): Promise<number> {
  const db = getDB();
  const existing = await db.flashcards.bulkGet(seeds.map((s) => s.id));
  const writes: FlashcardRecord[] = [];
  seeds.forEach((seed, i) => {
    const e = existing[i];
    if (!e) return;
    const next = reconcileLessonCard(e, seed, now, i);
    if (next) writes.push(next);
  });
  if (writes.length) await db.flashcards.bulkPut(writes);
  return writes.length;
}

/** Lesson ids the learner has opened (progress rows) — the default source of new cards. */
export async function openedLessonIds(): Promise<string[]> {
  return (await getDB().progress.toCollection().primaryKeys()) as string[];
}

/** Removes a lesson's cards from the deck (soft delete; they are not re-added automatically). */
export async function removeLessonCards(lessonId: string): Promise<number> {
  const db = getDB();
  const t = Date.now();
  const cards = await db.flashcards.where('lessonId').equals(lessonId).toArray();
  const live = cards.filter((c) => !c.deletedAt);
  await db.flashcards.bulkPut(live.map((c) => ({ ...c, deletedAt: t, updatedAt: t })));
  announce();
  return live.length;
}

/** Puts soft-deleted lesson cards back (keeps their scheduling history). */
export async function restoreLessonCards(lessonId: string): Promise<number> {
  const db = getDB();
  const t = Date.now();
  const cards = (await db.flashcards.where('lessonId').equals(lessonId).toArray()).filter((c) => c.deletedAt && c.source === 'lesson');
  await db.flashcards.bulkPut(cards.map(({ deletedAt: _d, ...c }) => ({ ...c, updatedAt: t })));
  announce();
  return cards.length;
}

// ------------------------------------------------------------------ reads

export async function getAllCards(): Promise<FlashcardRecord[]> {
  return (await getDB().flashcards.toArray()).filter((c) => !c.deletedAt);
}

export async function getLessonCards(lessonId: string): Promise<FlashcardRecord[]> {
  return getDB().flashcards.where('lessonId').equals(lessonId).toArray();
}

export async function getReviewLogs(sinceMs = 0): Promise<ReviewRecord[]> {
  return getDB().reviews.where('reviewedAt').aboveOrEqual(sinceMs).toArray();
}

export interface QueueSnapshot {
  queue: Queue;
  settings: ReviewSettings;
  today: ReturnType<typeof todayStats>;
}

export async function loadQueue(now = Date.now()): Promise<QueueSnapshot> {
  const [cards, settings, logs] = await Promise.all([getAllCards(), getReviewSettings(), getReviewLogs(now - 2 * 86_400_000)]);
  const today = todayStats(logs, now);
  const queue = buildQueue(cards, { newCardsPerDay: settings.newCardsPerDay, maxReviewsPerDay: settings.maxReviewsPerDay, newDoneToday: today.newDone, reviewsDoneToday: today.reviewsDone }, now);
  return { queue, settings, today };
}

// ------------------------------------------------------------------ grading

export async function gradeCard(cardId: string, rating: ReviewRating, opts: { now?: number; durationMs?: number } = {}): Promise<{ card: FlashcardRecord; undo: GradeUndo }> {
  const now = opts.now ?? Date.now();
  const srs = await getSrs();
  const db = getDB();
  const out = await db.transaction('rw', db.flashcards, db.reviews, db.evidence, async () => {
    const before = await db.flashcards.get(cardId);
    if (!before) throw new Error(`Card not found: ${cardId}`);
    const { next, log } = srs.review(cardId, before.fsrs, rating, now);
    const card: FlashcardRecord = { ...before, fsrs: next, due: next.due, updatedAt: now };
    await db.flashcards.put(card);
    const reviewLogId = (await db.reviews.add({ ...log, cardId, lessonId: before.lessonId, durationMs: opts.durationMs })) as number;
    const evidenceIds: number[] = [];
    if (before.lessonId) {
      const meta: EvidenceRecord['meta'] = { cardId, state: before.fsrs.state, intervalDays: Math.round(next.scheduled_days * 100) / 100 };
      evidenceIds.push((await db.evidence.add({ lessonId: before.lessonId, kind: 'review', value: rating, at: now, meta })) as number);
      if (rating === 1 && before.fsrs.state === 2) {
        evidenceIds.push((await db.evidence.add({ lessonId: before.lessonId, kind: 'lapse', value: 1, at: now, meta: { cardId } })) as number);
      }
    }
    return { card, undo: { before, reviewLogId, evidenceIds } };
  });
  await bumpActivity({ reviews: 1 }).catch(() => undefined);
  announce();
  return out;
}

/** Reverts a grade: restores the card, removes its review log and evidence rows. */
export async function undoGrade(u: GradeUndo): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.flashcards, db.reviews, db.evidence, async () => {
    await db.flashcards.put(u.before);
    await db.reviews.delete(u.reviewLogId);
    if (u.evidenceIds.length) await db.evidence.bulkDelete(u.evidenceIds);
  });
  await bumpActivity({ reviews: -1 }).catch(() => undefined);
  announce();
}

// ------------------------------------------------------------------ editing

export async function addCustomCard(d: CardDraft): Promise<FlashcardRecord> {
  const card = newCustomCard(newId(), d, Date.now());
  await getDB().flashcards.put(card);
  announce();
  return card;
}

export async function editCard(id: string, d: CardDraft): Promise<FlashcardRecord> {
  const db = getDB();
  const card = await db.flashcards.get(id);
  if (!card) throw new Error(`Card not found: ${id}`);
  const next = applyEdit(card, d, Date.now());
  await db.flashcards.put(next);
  announce();
  return next;
}

export async function revertCard(id: string, seed: CardSeed): Promise<FlashcardRecord> {
  const db = getDB();
  const card = await db.flashcards.get(id);
  if (!card) throw new Error(`Card not found: ${id}`);
  const next = revertToLesson(card, seed, Date.now());
  await db.flashcards.put(next);
  announce();
  return next;
}

export async function setSuspended(id: string, suspended: boolean): Promise<void> {
  await getDB().flashcards.update(id, { suspended, updatedAt: Date.now() });
  announce();
}

export async function deleteCard(id: string): Promise<void> {
  const t = Date.now();
  await getDB().flashcards.update(id, { deletedAt: t, updatedAt: t });
  announce();
}

/** Resets scheduling ("forget"): the card becomes New again. */
export async function resetCard(id: string): Promise<void> {
  const db = getDB();
  const card = await db.flashcards.get(id);
  if (!card) return;
  const srs = await getSrs();
  const t = Date.now();
  const fsrs = srs.forget(id, card.fsrs, t);
  await db.flashcards.put({ ...card, fsrs, due: fsrs.due, updatedAt: t });
  announce();
}

/** Due-now count for badges (cheap: uses the `due` index). */
export async function dueNowCount(now = Date.now()): Promise<number> {
  const cards = await getDB().flashcards.where('due').belowOrEqual(now).toArray();
  return cards.filter((c) => !c.suspended && !c.deletedAt && c.fsrs.state !== 0).length;
}
