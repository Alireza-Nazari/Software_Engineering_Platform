import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcademyDB, _setDBForTests, getProgress, getSetting, saveQuizAttempt, setChecklistItem, setSetting, touchLesson, localDay } from '../../../src/lib/db';
import { STORES_V1, TABLE_NAMES, VERSIONS, MERGEABLE_TABLES, LOG_TABLES, LOCAL_ONLY_TABLES, SCHEMA_VERSION } from '../../../src/lib/db/schema';

let db: AcademyDB;
beforeEach(() => {
  db = new AcademyDB(`test-${Math.random().toString(36).slice(2)}`);
  _setDBForTests(db);
});
afterEach(async () => {
  _setDBForTests(null);
  await db.delete();
});

describe('schema contract', () => {
  it('declares the 14 tables and a contiguous version list', () => {
    expect(TABLE_NAMES).toEqual(['progress', 'evidence', 'notes', 'bookmarks', 'highlights', 'flashcards', 'reviews', 'quizAttempts', 'exerciseAttempts', 'playgroundFiles', 'settings', 'downloads', 'activity', 'milestones']);
    expect(VERSIONS.map((v) => v.version)).toEqual(Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1));
    expect(Object.keys(STORES_V1)).toEqual(TABLE_NAMES);
  });
  it('classifies every table for backup merge exactly once', () => {
    const all = [...MERGEABLE_TABLES, ...LOG_TABLES, ...LOCAL_ONLY_TABLES].sort();
    expect(all).toEqual([...TABLE_NAMES].sort());
  });
  it('opens in IndexedDB with every table', async () => {
    await db.open();
    expect(db.tables.map((t) => t.name).sort()).toEqual([...TABLE_NAMES].sort());
  });
});

describe('minimal store', () => {
  it('touchLesson creates progress, evidence and activity', async () => {
    await touchLesson('s1/basics/integers');
    await touchLesson('s1/basics/integers');
    const p = await getProgress('s1/basics/integers');
    expect(p?.level).toBe('introduced');
    expect(await db.evidence.where('lessonId').equals('s1/basics/integers').count()).toBe(2);
    expect((await db.activity.get(localDay()))?.lessonsOpened).toBe(2);
  });
  it('saves quiz attempts as evidence', async () => {
    await saveQuizAttempt({ lessonId: 'x', source: 'lesson', answers: [], score: 0.8, startedAt: 1, finishedAt: 2 });
    const ev = await db.evidence.where('[lessonId+kind]').equals(['x', 'quiz']).toArray();
    expect(ev.map((e) => e.value)).toEqual([0.8]);
  });
  it('persists checklist items and settings with defaults', async () => {
    await setChecklistItem('y', 'explain:0', true);
    expect((await getProgress('y'))?.checklist).toEqual({ 'explain:0': true });
    expect(await getSetting('learning.newCardsPerDay')).toBe(20);
    await setSetting('learning.newCardsPerDay', 5);
    expect(await getSetting('learning.newCardsPerDay')).toBe(5);
  });
});
