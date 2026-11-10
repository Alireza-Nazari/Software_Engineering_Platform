/**
 * Daily review queue (SPEC 10.2) — pure functions over card and review-log records.
 *
 * Rules
 *  - Suspended and deleted cards never appear.
 *  - Learning / relearning cards are due at their exact time (minutes-scale steps); review
 *    cards are due for the whole calendar day they fall on (local time).
 *  - New cards are limited per day: `newCardsPerDay` minus new cards already started today.
 *  - Reviews are limited per day: `maxReviewsPerDay` minus reviews already done today.
 *  - Order: due learning cards first (most overdue first), then reviews (most overdue first)
 *    interleaved with new cards (one new card after every `newEvery` reviews).
 *  - Learn-ahead: when nothing else is left, a learning card due within `learnAheadMs` is
 *    shown early instead of making the learner wait.
 * OWNER: review.
 */
import type { FlashcardRecord, ReviewRecord } from '../db/schema';

export const LEARN_AHEAD_MS = 20 * 60_000;

/** Local midnight at the start of the day containing `t`. */
export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Local midnight at the start of the next day. */
export function endOfDay(t: number): number {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() + 1);
  return d.getTime();
}

export function isActive(c: Pick<FlashcardRecord, 'suspended' | 'deletedAt'>): boolean {
  return !c.suspended && !c.deletedAt;
}

export interface TodayStats {
  /** New cards started today (first review of a New card). */
  newDone: number;
  /** Reviews of cards that were not New. */
  reviewsDone: number;
  /** Every grade given today. */
  total: number;
  again: number;
  /** Total time spent answering today, when recorded. */
  durationMs: number;
}

export function todayStats(logs: Pick<ReviewRecord, 'reviewedAt' | 'state' | 'rating' | 'durationMs'>[], now: number): TodayStats {
  const from = startOfDay(now);
  const to = endOfDay(now);
  const out: TodayStats = { newDone: 0, reviewsDone: 0, total: 0, again: 0, durationMs: 0 };
  for (const l of logs) {
    if (l.reviewedAt < from || l.reviewedAt >= to) continue;
    out.total++;
    if (l.state === 0) out.newDone++;
    else out.reviewsDone++;
    if (l.rating === 1) out.again++;
    out.durationMs += l.durationMs ?? 0;
  }
  return out;
}

export interface QueueLimits {
  newCardsPerDay: number;
  maxReviewsPerDay: number;
  newDoneToday: number;
  reviewsDoneToday: number;
}

export interface Queue {
  /** Learning/relearning cards due now. */
  learning: FlashcardRecord[];
  /** Review cards due today (limited). */
  review: FlashcardRecord[];
  /** New cards available today (limited). */
  fresh: FlashcardRecord[];
  /** Learning cards due later today (not yet shown). */
  waiting: FlashcardRecord[];
  /** Due review cards beyond today's limit. */
  reviewOverflow: number;
  /** New cards beyond today's limit. */
  newOverflow: number;
}

export function isLearning(c: FlashcardRecord): boolean {
  return c.fsrs.state === 1 || c.fsrs.state === 3;
}

export function buildQueue(cards: FlashcardRecord[], limits: QueueLimits, now: number): Queue {
  const dayEnd = endOfDay(now);
  const learning: FlashcardRecord[] = [];
  const waiting: FlashcardRecord[] = [];
  const reviewAll: FlashcardRecord[] = [];
  const freshAll: FlashcardRecord[] = [];
  for (const c of cards) {
    if (!isActive(c)) continue;
    const s = c.fsrs.state;
    if (s === 0) freshAll.push(c);
    else if (isLearning(c)) {
      if (c.fsrs.due <= now) learning.push(c);
      else if (c.fsrs.due < dayEnd) waiting.push(c);
    } else if (c.fsrs.due < dayEnd) reviewAll.push(c);
  }
  learning.sort(byDue);
  waiting.sort(byDue);
  reviewAll.sort(byDue);
  freshAll.sort(byCreation);
  const reviewCap = Math.max(0, limits.maxReviewsPerDay - limits.reviewsDoneToday);
  const newCap = Math.max(0, limits.newCardsPerDay - limits.newDoneToday);
  return {
    learning,
    review: reviewAll.slice(0, reviewCap),
    fresh: freshAll.slice(0, newCap),
    waiting,
    reviewOverflow: Math.max(0, reviewAll.length - reviewCap),
    newOverflow: Math.max(0, freshAll.length - newCap),
  };
}

const byDue = (a: FlashcardRecord, b: FlashcardRecord) => a.fsrs.due - b.fsrs.due || a.id.localeCompare(b.id);
/** New cards in the order they were added (lesson order inside a lesson). */
const byCreation = (a: FlashcardRecord, b: FlashcardRecord) => a.createdAt - b.createdAt || a.id.localeCompare(b.id);

export interface QueueCounts {
  learning: number;
  review: number;
  fresh: number;
  waiting: number;
  /** Cards the learner can study right now. */
  total: number;
}

export function queueCounts(q: Queue): QueueCounts {
  return { learning: q.learning.length, review: q.review.length, fresh: q.fresh.length, waiting: q.waiting.length, total: q.learning.length + q.review.length + q.fresh.length };
}

/**
 * Picks the next card of a running session. `reviewedSinceNew` counts reviews shown since the
 * last new card, so new cards are spread through the session instead of bunched at the end.
 * Returns null when nothing is due now (the caller may show `waiting` cards' next due time).
 */
export function pickNext(
  session: { learning: FlashcardRecord[]; review: FlashcardRecord[]; fresh: FlashcardRecord[] },
  now: number,
  reviewedSinceNew: number,
  newEvery = 4,
  excludeId?: string,
): { card: FlashcardRecord; from: 'learning' | 'review' | 'fresh' } | null {
  const ok = (c: FlashcardRecord) => c.id !== excludeId;
  const dueLearning = session.learning.filter((c) => c.fsrs.due <= now && ok(c)).sort(byDue)[0];
  if (dueLearning) return { card: dueLearning, from: 'learning' };
  const review = session.review.find(ok);
  const fresh = session.fresh.find(ok);
  if (fresh && (!review || reviewedSinceNew >= newEvery)) return { card: fresh, from: 'fresh' };
  if (review) return { card: review, from: 'review' };
  if (fresh) return { card: fresh, from: 'fresh' };
  const ahead = session.learning.filter((c) => c.fsrs.due <= now + LEARN_AHEAD_MS && ok(c)).sort(byDue)[0];
  if (ahead) return { card: ahead, from: 'learning' };
  // Only the card just answered is left and it is due within the learn-ahead window.
  const last = session.learning.filter((c) => c.fsrs.due <= now + LEARN_AHEAD_MS).sort(byDue)[0];
  return last ? { card: last, from: 'learning' } : null;
}

/** Number of cards falling due on each of the next `days` days (index 0 = today, overdue included). */
export function forecast(cards: FlashcardRecord[], now: number, days = 30): number[] {
  const out = new Array<number>(days).fill(0);
  const today = startOfDay(now);
  for (const c of cards) {
    if (!isActive(c) || c.fsrs.state === 0) continue;
    const day = Math.max(0, Math.floor((startOfDay(c.fsrs.due) - today) / 86_400_000 + 0.5));
    if (day < days) out[day]!++;
  }
  return out;
}
