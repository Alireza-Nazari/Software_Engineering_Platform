import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcademyDB, _setDBForTests, localDay, recordEvidence, saveExerciseAttempt, saveQuizAttempt, setChecklistItem, touchLesson } from '../../../src/lib/db';
import { addTimeOnTask, getMastery, recomputeLesson, setMarkedDone, updateReading, buildMasteryInput } from '../../../src/lib/progress';
import { activityStats, addDays, heatmap } from '../../../src/lib/progress/stats';
import type { ActivityRecord } from '../../../src/lib/db/schema';

const L = 's1/basics/integers';

describe('progress service (fake-indexeddb)', () => {
  let db: AcademyDB;
  beforeEach(() => {
    db = new AcademyDB(`progress-${Math.random().toString(36).slice(2)}`);
    _setDBForTests(db);
  });
  afterEach(async () => {
    _setDBForTests(null);
    await db.delete();
  });

  it('climbs the ladder only with evidence and caches the level', async () => {
    await touchLesson(L, { quiz: 5, exercises: 2, cards: 4, minutes: 30 });
    for (let i = 0; i < 20; i++) await touchLesson(L, { quiz: 5, exercises: 2, cards: 4, minutes: 30 });
    expect((await recomputeLesson(L)).level).toBe('introduced');

    await addTimeOnTask(L, 6);
    expect((await db.progress.get(L))?.level).toBe('learning');

    await saveQuizAttempt({ lessonId: L, source: 'lesson', answers: [], score: 0.8, startedAt: 1, finishedAt: 2 });
    await saveExerciseAttempt({ lessonId: L, exerciseId: 'e1', passed: true, hintsUsed: 0, revealedSolution: false, at: 3 });
    expect((await recomputeLesson(L)).level).toBe('practiced');

    await saveExerciseAttempt({ lessonId: L, exerciseId: 'e2', passed: true, hintsUsed: 0, revealedSolution: false, at: 4 });
    await recordEvidence(L, 'checklist', 1, { key: 'explain:0', total: 1 });
    await setChecklistItem(L, 'explain:0', true);
    const r = await recomputeLesson(L);
    expect(r.level).toBe('proficient');
    expect((await db.progress.get(L))?.level).toBe('proficient');
    expect(r.nextLevel).toBe('mastered');
  });

  it('creates a progress row when evidence arrives without an open', async () => {
    await saveQuizAttempt({ lessonId: 'other', source: 'lesson', answers: [], score: 0.3, startedAt: 1, finishedAt: 2 });
    expect((await recomputeLesson('other')).level).toBe('learning');
    expect(await db.progress.get('other')).toBeTruthy();
  });

  it('ignores Again ratings on new cards as lapses', () => {
    const input = buildMasteryInput(L, {
      evidence: [],
      quizzes: [],
      exercises: [],
      reviews: [
        { reviewedAt: 1, rating: 1, cardId: 'c', state: 0 },
        { reviewedAt: 2, rating: 1, cardId: 'c', state: 2 },
      ],
    });
    expect(input.reviews).toEqual([{ at: 2, rating: 1, cardId: 'c' }]);
  });

  it('tracks reading position and done marks without raising mastery', async () => {
    await touchLesson(L);
    await updateReading(L, { maxScroll: 0.5, sections: ['why-this-matters'] });
    await updateReading(L, { maxScroll: 0.3, sections: ['why-this-matters', 'worked-example'] });
    await setMarkedDone(L, true);
    const p = await db.progress.get(L);
    expect(p?.maxScroll).toBe(0.5);
    expect(p?.sectionsSeen).toEqual(['why-this-matters', 'worked-example']);
    expect(p?.markedDoneAt).toBeTypeOf('number');
    expect((await getMastery(L)).level).toBe('introduced');
    await setMarkedDone(L, false);
    expect((await db.progress.get(L))?.markedDoneAt).toBeUndefined();
  });

  it('adds activity minutes for today', async () => {
    await touchLesson(L);
    await addTimeOnTask(L, 3);
    expect((await db.activity.get(localDay()))?.minutes).toBe(3);
  });
});

describe('activity statistics', () => {
  const now = new Date(2026, 10, 10, 15).getTime();
  const today = localDay(now);
  const row = (date: string, minutes: number, reviews = 0): ActivityRecord => ({ date, minutes, lessonsOpened: 0, reviews, quizzes: 0, exercises: 0, updatedAt: 0 });

  it('computes streaks (today may still be empty) and weekly minutes', () => {
    const rows = [row(addDays(today, -1), 50), row(addDays(today, -2), 10), row(addDays(today, -3), 0, 4), row(addDays(today, -5), 20), row(addDays(today, -6), 20), row(addDays(today, -7), 20)];
    const s = activityStats(rows, now, 45);
    expect(s.currentStreak).toBe(3);
    expect(s.longestStreak).toBe(3);
    expect(s.weekMinutes).toBe(50 + 10 + 0 + 20 + 20);
    expect(s.weekGoalDays).toBe(1);
    expect(s.todayMinutes).toBe(0);
  });

  it('builds a Monday-first heatmap ending this week with goal-relative levels', () => {
    const cols = heatmap([row(today, 45), row(addDays(today, -1), 5)], now, 45, 4);
    expect(cols).toHaveLength(4);
    expect(cols.every((c) => c.length === 7)).toBe(true);
    expect(new Date(`${cols[0][0].date}T12:00:00`).getDay()).toBe(1);
    const flat = cols.flat();
    expect(flat.find((c) => c.date === today)?.level).toBe(4);
    expect(flat.find((c) => c.date === addDays(today, -1))?.level).toBe(1);
    expect(flat.at(-1)!.date >= today).toBe(true);
  });

  it('addDays crosses month boundaries', () => {
    expect(addDays('2026-03-31', 1)).toBe('2026-04-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
});
