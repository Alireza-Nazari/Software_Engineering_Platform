import { describe, expect, it } from 'vitest';
import {
  buildQueue,
  createSrs,
  endOfDay,
  forecast,
  formatInterval,
  fromLibCard,
  newCardState,
  pickNext,
  startOfDay,
  todayStats,
  toLibCard,
  type FlashcardRecord,
  type FsrsState,
} from '../../../src/lib/srs';
import { newLessonCard } from '../../../src/lib/srs/cards';

const T0 = new Date(2026, 0, 5, 9, 0, 0).getTime(); // local 09:00
const MIN = 60_000;
const DAY = 86_400_000;

function card(id: string, fsrs: Partial<FsrsState>, extra: Partial<FlashcardRecord> = {}): FlashcardRecord {
  const base = newLessonCard({ id, lessonId: 's1/basics/x', front: 'f', back: 'b', tags: [] }, T0 - DAY);
  const f = { ...base.fsrs, ...fsrs };
  return { ...base, fsrs: f, due: f.due, ...extra };
}

describe('scheduler (FSRS-6 via ts-fsrs)', () => {
  it('round-trips FsrsState through the ts-fsrs card shape', () => {
    const s: FsrsState = { due: T0, stability: 3.2, difficulty: 5.1, scheduled_days: 3, learning_steps: 0, reps: 4, lapses: 1, state: 2, last_review: T0 - 3 * DAY };
    expect(fromLibCard(toLibCard('c', s))).toEqual(s);
    const n = newCardState(T0);
    expect(fromLibCard(toLibCard('c', n))).toEqual(n);
  });

  it('schedules a new card through learning steps into review', async () => {
    const srs = await createSrs({ enableFuzz: false });
    let s = newCardState(T0);
    const r1 = srs.review('c1', s, 3, T0);
    expect(r1.next.state).toBe(1); // Learning
    expect(r1.next.due - T0).toBe(10 * MIN); // second learning step
    expect(r1.log.state).toBe(0); // log records the state BEFORE the review
    expect(r1.log.rating).toBe(3);
    s = r1.next;
    const r2 = srs.review('c1', s, 3, s.due);
    expect(r2.next.state).toBe(2); // graduated to Review
    expect(r2.next.scheduled_days).toBeGreaterThanOrEqual(1);
    expect(r2.next.reps).toBe(2);
  });

  it('Again on a review card is a lapse and enters relearning', async () => {
    const srs = await createSrs({ enableFuzz: false });
    let s = newCardState(T0);
    s = srs.review('c', s, 4, T0).next; // Easy graduates immediately
    expect(s.state).toBe(2);
    const lapse = srs.review('c', s, 1, s.due);
    expect(lapse.next.state).toBe(3);
    expect(lapse.next.lapses).toBe(1);
    expect(lapse.next.due - s.due).toBe(10 * MIN);
  });

  it('intervals grow with Easy > Good > Hard > Again and expand over successive reviews', async () => {
    const srs = await createSrs({ enableFuzz: false });
    let s = srs.review('c', newCardState(T0), 4, T0).next;
    const p = srs.preview('c', s, s.due);
    expect(p[1].intervalMs).toBeLessThan(p[2].intervalMs);
    expect(p[2].intervalMs).toBeLessThanOrEqual(p[3].intervalMs);
    expect(p[3].intervalMs).toBeLessThan(p[4].intervalMs);
    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      s = srs.review('c', s, 3, s.due).next;
      intervals.push(s.scheduled_days);
    }
    for (let i = 1; i < intervals.length; i++) expect(intervals[i]!).toBeGreaterThan(intervals[i - 1]!);
  });

  it('is deterministic with fuzz (seeded by card id and reps)', async () => {
    const a = await createSrs({ enableFuzz: true });
    const b = await createSrs({ enableFuzz: true });
    let s1 = a.review('same', newCardState(T0), 4, T0).next;
    let s2 = b.review('same', newCardState(T0), 4, T0).next;
    for (let i = 0; i < 3; i++) {
      s1 = a.review('same', s1, 3, s1.due).next;
      s2 = b.review('same', s2, 3, s2.due).next;
    }
    expect(s1).toEqual(s2);
  });

  it('higher desired retention gives shorter intervals', async () => {
    const lo = await createSrs({ enableFuzz: false, desiredRetention: 0.8 });
    const hi = await createSrs({ enableFuzz: false, desiredRetention: 0.95 });
    const s = lo.review('c', newCardState(T0), 4, T0).next;
    expect(hi.preview('c', s, s.due + 5 * DAY)[3].intervalMs).toBeLessThan(lo.preview('c', s, s.due + 5 * DAY)[3].intervalMs);
  });

  it('never mutates the input state and resets with forget', async () => {
    const srs = await createSrs({ enableFuzz: false });
    const s = newCardState(T0);
    const copy = { ...s };
    srs.review('c', s, 3, T0);
    expect(s).toEqual(copy);
    const learned = srs.review('c', s, 4, T0).next;
    expect(srs.forget('c', learned, T0 + DAY).state).toBe(0);
  });

  it('retrievability falls over time and is 1 for new cards', async () => {
    const srs = await createSrs({ enableFuzz: false });
    const s = srs.review('c', newCardState(T0), 4, T0).next;
    expect(srs.retrievability(newCardState(T0), T0)).toBe(1);
    const r1 = srs.retrievability(s, T0 + DAY);
    const r2 = srs.retrievability(s, T0 + 30 * DAY);
    expect(r1).toBeGreaterThan(r2);
    expect(r1).toBeLessThanOrEqual(1);
  });

  it('clamps desired retention to a sane range', async () => {
    expect((await createSrs({ desiredRetention: 2 })).options.desiredRetention).toBe(0.97);
    expect((await createSrs({ desiredRetention: 0.1 })).options.desiredRetention).toBe(0.7);
  });
});

describe('daily queue', () => {
  const limits = { newCardsPerDay: 2, maxReviewsPerDay: 3, newDoneToday: 0, reviewsDoneToday: 0 };

  it('splits learning, review, new and waiting cards and applies limits', () => {
    const cards = [
      card('n1', {}, { createdAt: 1 }),
      card('n2', {}, { createdAt: 2 }),
      card('n3', {}, { createdAt: 3 }),
      card('l-now', { state: 1, due: T0 - MIN }),
      card('l-later', { state: 3, due: T0 + 30 * MIN }),
      card('r-over', { state: 2, due: T0 - 3 * DAY }),
      card('r-today', { state: 2, due: endOfDay(T0) - MIN }),
      card('r-a', { state: 2, due: T0 - DAY }),
      card('r-b', { state: 2, due: T0 - 2 * DAY }),
      card('r-tomorrow', { state: 2, due: endOfDay(T0) + MIN }),
      card('susp', { state: 2, due: T0 - DAY }, { suspended: true }),
      card('gone', { state: 2, due: T0 - DAY }, { deletedAt: T0 }),
    ];
    const q = buildQueue(cards, limits, T0);
    expect(q.learning.map((c) => c.id)).toEqual(['l-now']);
    expect(q.waiting.map((c) => c.id)).toEqual(['l-later']);
    expect(q.review.map((c) => c.id)).toEqual(['r-over', 'r-b', 'r-a']); // most overdue first, capped at 3
    expect(q.reviewOverflow).toBe(1);
    expect(q.fresh.map((c) => c.id)).toEqual(['n1', 'n2']);
    expect(q.newOverflow).toBe(1);
  });

  it('subtracts work already done today from the limits', () => {
    const cards = [card('n1', {}), card('n2', {}), card('r1', { state: 2, due: T0 - DAY })];
    const q = buildQueue(cards, { ...limits, newDoneToday: 2, reviewsDoneToday: 3 }, T0);
    expect(q.fresh).toHaveLength(0);
    expect(q.review).toHaveLength(0);
  });

  it('counts today from review logs (new vs review, local day)', () => {
    const logs = [
      { reviewedAt: T0 - MIN, state: 0 as const, rating: 3 as const },
      { reviewedAt: T0 - 2 * MIN, state: 2 as const, rating: 1 as const, durationMs: 4000 },
      { reviewedAt: startOfDay(T0) - 1, state: 2 as const, rating: 3 as const },
    ];
    expect(todayStats(logs, T0)).toEqual({ newDone: 1, reviewsDone: 1, total: 2, again: 1, durationMs: 4000 });
  });

  it('pickNext: due learning first, interleaves new cards, learns ahead at the end', () => {
    const l = card('l', { state: 1, due: T0 + 5 * MIN });
    const r1 = card('r1', { state: 2, due: T0 - DAY });
    const n1 = card('n1', {});
    const session = { learning: [l], review: [r1], fresh: [n1] };
    expect(pickNext(session, T0, 0)?.card.id).toBe('r1');
    expect(pickNext(session, T0, 4)?.card.id).toBe('n1');
    expect(pickNext(session, T0 + 6 * MIN, 0)?.card.id).toBe('l');
    expect(pickNext({ learning: [l], review: [], fresh: [] }, T0, 0)?.card.id).toBe('l'); // learn ahead (5m < 20m)
    const far = card('far', { state: 1, due: T0 + 60 * MIN });
    expect(pickNext({ learning: [far], review: [], fresh: [] }, T0, 0)).toBeNull();
  });

  it('forecasts due cards per day', () => {
    const cards = [card('a', { state: 2, due: T0 - DAY }), card('b', { state: 2, due: T0 + DAY }), card('c', { state: 2, due: T0 + 2 * DAY }), card('d', {})];
    const f = forecast(cards, T0, 5);
    expect(f).toEqual([1, 1, 1, 0, 0]);
  });
});

describe('format', () => {
  it('formats intervals compactly', () => {
    expect(formatInterval(30_000)).toBe('<1m');
    expect(formatInterval(10 * MIN)).toBe('10m');
    expect(formatInterval(3 * 3_600_000)).toBe('3h');
    expect(formatInterval(4 * DAY)).toBe('4d');
    expect(formatInterval(75 * DAY)).toBe('2.5mo');
    expect(formatInterval(730 * DAY)).toBe('2y');
  });
});
