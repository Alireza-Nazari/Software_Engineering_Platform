/** Deck statistics for the review page and the mastery report. Pure. OWNER: review. */
import type { FlashcardRecord, ReviewRecord } from '../db/schema';
import { isActive } from './queue';
import { isLeech } from './cards';
import { startOfDay } from './queue';

export interface DeckCounts {
  total: number;
  fresh: number;
  learning: number;
  review: number;
  suspended: number;
  custom: number;
  leeches: number;
  /** Review-state cards with an interval of at least 21 days ("mature" in Anki terms). */
  mature: number;
}

export function deckCounts(cards: FlashcardRecord[]): DeckCounts {
  const out: DeckCounts = { total: 0, fresh: 0, learning: 0, review: 0, suspended: 0, custom: 0, leeches: 0, mature: 0 };
  for (const c of cards) {
    if (c.deletedAt) continue;
    out.total++;
    if (c.suspended) out.suspended++;
    if (c.source === 'custom') out.custom++;
    if (isLeech(c)) out.leeches++;
    if (c.fsrs.state === 0) out.fresh++;
    else if (c.fsrs.state === 2) {
      out.review++;
      if (c.fsrs.scheduled_days >= 21) out.mature++;
    } else out.learning++;
  }
  return out;
}

/**
 * True retention: share of reviews of cards in the Review state (not learning steps) that
 * were recalled (rating > 1), over the last `days` days. null when there is no data.
 */
export function trueRetention(logs: Pick<ReviewRecord, 'state' | 'rating' | 'reviewedAt'>[], now: number, days = 30): { rate: number | null; reviews: number } {
  const from = startOfDay(now) - (days - 1) * 86_400_000;
  let n = 0;
  let ok = 0;
  for (const l of logs) {
    if (l.state !== 2 || l.reviewedAt < from) continue;
    n++;
    if (l.rating > 1) ok++;
  }
  return { rate: n ? ok / n : null, reviews: n };
}

/** Consecutive days (ending today, or yesterday if nothing yet today) with at least one review. */
export function reviewStreak(logs: Pick<ReviewRecord, 'reviewedAt'>[], now: number): number {
  const days = new Set(logs.map((l) => startOfDay(l.reviewedAt)));
  let day = startOfDay(now);
  if (!days.has(day)) day = prevDay(day);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = prevDay(day);
  }
  return n;
}

function prevDay(t: number): number {
  const d = new Date(t);
  d.setDate(d.getDate() - 1);
  return d.getTime();
}

/** Reviews per day for the last `days` days (oldest first). */
export function reviewsPerDay(logs: Pick<ReviewRecord, 'reviewedAt'>[], now: number, days = 30): number[] {
  const out = new Array<number>(days).fill(0);
  const today = startOfDay(now);
  for (const l of logs) {
    const diff = Math.round((today - startOfDay(l.reviewedAt)) / 86_400_000);
    if (diff >= 0 && diff < days) out[days - 1 - diff]!++;
  }
  return out;
}

export interface LessonCardHealth {
  lessonId: string;
  cards: number;
  lapses: number;
  leeches: number;
  /** Cards reviewed successfully at least twice with an interval of at least 7 days. */
  retained: number;
  dueNow: number;
}

/** Per-lesson card health used by the mastery report ("card lapses" in SPEC 10.3). */
export function cardHealthByLesson(cards: FlashcardRecord[], now: number): Map<string, LessonCardHealth> {
  const out = new Map<string, LessonCardHealth>();
  for (const c of cards) {
    if (!c.lessonId || !isActive(c)) continue;
    const h = out.get(c.lessonId) ?? { lessonId: c.lessonId, cards: 0, lapses: 0, leeches: 0, retained: 0, dueNow: 0 };
    h.cards++;
    h.lapses += c.fsrs.lapses;
    if (isLeech(c)) h.leeches++;
    if (c.fsrs.state === 2 && c.fsrs.scheduled_days >= 7 && c.fsrs.reps >= 2) h.retained++;
    if (c.fsrs.state !== 0 && c.fsrs.due <= now) h.dueNow++;
    out.set(c.lessonId, h);
  }
  return out;
}
