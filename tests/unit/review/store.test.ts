import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcademyDB, _setDBForTests } from '../../../src/lib/db';
import {
  addCustomCard,
  editCard,
  getAllCards,
  getReviewSettings,
  gradeCard,
  loadQueue,
  removeLessonCards,
  resetCard,
  restoreLessonCards,
  saveReviewSettings,
  setSuspended,
  syncLessonCards,
  undoGrade,
} from '../../../src/lib/srs/store';

let db: AcademyDB;
beforeEach(() => {
  db = new AcademyDB(`review-${Math.random().toString(36).slice(2)}`);
  _setDBForTests(db);
});
afterEach(async () => {
  _setDBForTests(null);
  await db.delete();
});

const seeds = [
  { id: 's1/basics/x#a', lessonId: 's1/basics/x', front: 'Qa', back: 'Aa', tags: ['key-point'] },
  { id: 's1/basics/x#b', lessonId: 's1/basics/x', front: 'Qb', back: 'Ab', tags: [] },
];

describe('flashcard store', () => {
  it('syncs lesson cards idempotently and refreshes changed text', async () => {
    expect(await syncLessonCards(seeds)).toEqual({ added: 2, updated: 0 });
    expect(await syncLessonCards(seeds)).toEqual({ added: 0, updated: 0 });
    expect(await syncLessonCards([{ ...seeds[0]!, back: 'Aa2' }])).toEqual({ added: 0, updated: 1 });
    expect((await db.flashcards.get('s1/basics/x#a'))?.back).toBe('Aa2');
  });

  it('grades a card: updates FSRS state, logs the review, records evidence, and can undo', async () => {
    await syncLessonCards(seeds);
    const { card, undo } = await gradeCard('s1/basics/x#a', 3, { durationMs: 1234 });
    expect(card.fsrs.state).toBe(1);
    expect(card.due).toBe(card.fsrs.due);
    const logs = await db.reviews.toArray();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ cardId: 's1/basics/x#a', lessonId: 's1/basics/x', rating: 3, state: 0, durationMs: 1234 });
    const ev = await db.evidence.toArray();
    expect(ev.map((e) => [e.kind, e.value])).toEqual([['review', 3]]);
    await undoGrade(undo);
    expect((await db.flashcards.get('s1/basics/x#a'))?.fsrs.state).toBe(0);
    expect(await db.reviews.count()).toBe(0);
    expect(await db.evidence.count()).toBe(0);
  });

  it('records a lapse when a review card is forgotten', async () => {
    await syncLessonCards(seeds);
    const t = Date.now();
    const first = await gradeCard('s1/basics/x#a', 4, { now: t });
    expect(first.card.fsrs.state).toBe(2);
    await gradeCard('s1/basics/x#a', 1, { now: first.card.due });
    const kinds = (await db.evidence.toArray()).map((e) => e.kind);
    expect(kinds).toEqual(['review', 'review', 'lapse']);
  });

  it('builds the queue with the new-card limit from settings', async () => {
    await syncLessonCards(seeds);
    await saveReviewSettings({ newCardsPerDay: 1 });
    const snap = await loadQueue();
    expect(snap.queue.fresh).toHaveLength(1);
    expect(snap.queue.newOverflow).toBe(1);
    await gradeCard(snap.queue.fresh[0]!.id, 3);
    const after = await loadQueue();
    expect(after.today.newDone).toBe(1);
    expect(after.queue.fresh).toHaveLength(0);
  });

  it('edits, suspends, resets, removes and restores cards; custom cards are first-class', async () => {
    await syncLessonCards(seeds);
    const edited = await editCard('s1/basics/x#a', { front: 'Mine', back: 'Mine too' });
    expect(edited.edited).toBe(true);
    await syncLessonCards([{ ...seeds[0]!, back: 'Aa3' }]);
    expect((await db.flashcards.get('s1/basics/x#a'))?.back).toBe('Mine too');
    await setSuspended('s1/basics/x#b', true);
    expect((await loadQueue()).queue.fresh.map((c) => c.id)).toEqual(['s1/basics/x#a']);
    const custom = await addCustomCard({ front: 'What is FSRS?', back: 'A spaced-repetition scheduler.', tags: ['srs'] });
    expect(custom.id.startsWith('custom:')).toBe(true);
    await gradeCard(custom.id, 4);
    await resetCard(custom.id);
    expect((await db.flashcards.get(custom.id))?.fsrs.state).toBe(0);
    expect(await removeLessonCards('s1/basics/x')).toBe(2);
    expect((await getAllCards()).map((c) => c.id)).toEqual([custom.id]);
    expect((await syncLessonCards(seeds)).added).toBe(0); // deleted cards are not resurrected
    expect(await restoreLessonCards('s1/basics/x')).toBe(2);
    expect(await getAllCards()).toHaveLength(3);
  });

  it('reads defaults and saves clamped settings', async () => {
    expect(await getReviewSettings()).toEqual({ newCardsPerDay: 20, maxReviewsPerDay: 200, desiredRetention: 0.9, autoAddCards: true });
    await saveReviewSettings({ newCardsPerDay: -5, desiredRetention: 0.99, autoAddCards: false });
    expect(await getReviewSettings()).toMatchObject({ newCardsPerDay: 0, desiredRetention: 0.97, autoAddCards: false });
  });
});
