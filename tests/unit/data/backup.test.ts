import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcademyDB, _setDBForTests, setSetting, touchLesson, saveQuizAttempt } from '../../../src/lib/db';
import type { NoteRecord } from '../../../src/lib/db/schema';
import {
  applyMerge,
  BackupError,
  buildBackup,
  exportBackup,
  newestResolutions,
  parseBackup,
  planMerge,
  previewImport,
  replaceAll,
  resetData,
  resolvePlan,
  stableStringify,
} from '../../../src/lib/backup';
import { demoteHeadings, notesToMarkdown } from '../../../src/lib/backup/markdown';
import { createNote, updateNote } from '../../../src/lib/notes';

const note = (id: string, body: string, updatedAt: number, extra: Partial<NoteRecord> = {}): NoteRecord => ({ id, title: id, body, tags: [], createdAt: 1, updatedAt, ...extra });
const meta = { exportedAt: 5, appVersion: '0.1.0', contentVersion: 'test' };

describe('parseBackup', () => {
  it('rejects non-JSON, foreign JSON and newer schemas with readable messages', () => {
    expect(() => parseBackup('nope')).toThrow(BackupError);
    expect(() => parseBackup('{"a":1}')).toThrow(/not an SE Academy backup/);
    expect(() => parseBackup(JSON.stringify({ format: 'se-academy-backup', formatVersion: 1, schemaVersion: 99, tables: {} }))).toThrow(/newer version/);
    expect(() => parseBackup(JSON.stringify({ format: 'se-academy-backup', formatVersion: 1, schemaVersion: 1, tables: { notes: [{ title: 'x' }] } }))).toThrow(/has no "id"/);
  });
  it('drops local-only and unknown tables', () => {
    const b = parseBackup(JSON.stringify({ format: 'se-academy-backup', formatVersion: 1, schemaVersion: 1, tables: { downloads: [{ key: 'app' }], future: [], notes: [] } }));
    expect(Object.keys(b.tables)).toEqual(['notes']);
  });
  it('round-trips buildBackup', () => {
    const b = buildBackup({ notes: [note('n1', 'a', 1)], downloads: [{ key: 'app', kind: 'app', version: '1', status: 'ready', bytes: 1, files: 1, updatedAt: 1 }] }, meta);
    expect(b.tables.downloads).toBeUndefined();
    expect(parseBackup(JSON.stringify(b)).tables.notes).toHaveLength(1);
  });
});

describe('planMerge', () => {
  it('adds missing, skips identical, lists conflicts with newest as default', () => {
    const local = { notes: [note('same', 'x', 1), note('conf', 'local body', 10), note('mine', 'only here', 3)] };
    const incoming = buildBackup({ notes: [note('same', 'x', 1), note('conf', 'incoming body', 20), note('new', 'from backup', 4)] }, meta);
    const plan = planMerge(local, incoming);
    expect(plan.totals).toEqual({ add: 1, update: 0, same: 1, conflicts: 1 });
    const c = plan.conflicts[0];
    expect(c.id).toBe('notes:conf');
    expect(c.fields).toEqual(['body']);
    expect(c.newest).toBe('incoming');
    const writes = resolvePlan(plan, newestResolutions(plan)).find((w) => w.table === 'notes')!;
    expect(writes.put.map((r) => r.id).sort()).toEqual(['conf', 'new']);
    const keepLocal = resolvePlan(plan, { 'notes:conf': 'local' }).find((w) => w.table === 'notes')!;
    expect(keepLocal.put.map((r) => r.id)).toEqual(['new']);
  });
  it('requires every conflict to be resolved', () => {
    const plan = planMerge({ notes: [note('a', '1', 1)] }, buildBackup({ notes: [note('a', '2', 2)] }, meta));
    expect(() => resolvePlan(plan, {})).toThrow(/not resolved/);
  });
  it('treats an updatedAt-only difference as a silent update, not a conflict', () => {
    const plan = planMerge({ notes: [note('a', '1', 1)] }, buildBackup({ notes: [note('a', '1', 2)] }, meta));
    expect(plan.totals.conflicts).toBe(0);
    expect(plan.totals.update).toBe(1);
  });
  it('unions log tables by content, ignoring auto ids', () => {
    const ev = (id: number, at: number) => ({ id, lessonId: 'l', kind: 'quiz' as const, value: 1, at });
    const plan = planMerge({ evidence: [ev(1, 100), ev(2, 200)] }, buildBackup({ evidence: [ev(7, 100), ev(8, 300)] }, meta));
    const t = plan.tables.find((x) => x.table === 'evidence')!;
    expect(t.same).toBe(1);
    expect(t.add).toEqual([{ lessonId: 'l', kind: 'quiz', value: 1, at: 300 }]);
    expect(plan.totals.conflicts).toBe(0);
  });
  it('merges activity days by taking the larger counter', () => {
    const day = (minutes: number, reviews: number) => ({ date: '2026-11-01', minutes, lessonsOpened: 1, reviews, quizzes: 0, exercises: 0, updatedAt: 1 });
    const plan = planMerge({ activity: [day(30, 2)] }, buildBackup({ activity: [day(10, 5)] }, meta));
    const t = plan.tables.find((x) => x.table === 'activity')!;
    expect(t.update[0]).toMatchObject({ minutes: 30, reviews: 5 });
  });
  it('stableStringify ignores key order and undefined', () => {
    expect(stableStringify({ b: 1, a: [1, { d: 2, c: undefined }] })).toBe(stableStringify({ a: [1, { d: 2 }], b: 1 }));
  });
});

describe('store round trip (fake-indexeddb)', () => {
  let db: AcademyDB;
  beforeEach(() => {
    db = new AcademyDB(`backup-${Math.random().toString(36).slice(2)}`);
    _setDBForTests(db);
  });
  afterEach(async () => {
    _setDBForTests(null);
    await db.delete();
  });

  it('exports, merges with conflict resolution, replaces and resets', async () => {
    await touchLesson('s1/basics/integers');
    await saveQuizAttempt({ lessonId: 's1/basics/integers', source: 'lesson', answers: [], score: 0.7, startedAt: 1, finishedAt: 2 });
    const n = await createNote({ lessonId: 's1/basics/integers', title: 'Ints', body: 'v1' });
    await setSetting('learning.dailyGoalMinutes', 30);
    await db.downloads.put({ key: 'app', kind: 'app', version: '1', status: 'ready', bytes: 1, files: 1, updatedAt: 1 });

    const backup = await exportBackup('test');
    expect(backup.tables.downloads).toBeUndefined();
    expect(backup.tables.notes).toHaveLength(1);
    const text = JSON.stringify(backup);

    // Re-importing the same file changes nothing.
    const again = await previewImport(text);
    expect(again.plan.totals.add).toBe(0);
    expect(again.plan.totals.conflicts).toBe(0);

    // Local edit after export → conflict; keep local explicitly.
    await new Promise((r) => setTimeout(r, 2));
    await updateNote(n.id, { body: 'v2 local' });
    const { plan } = await previewImport(text);
    expect(plan.conflicts.map((c) => c.id)).toEqual([`notes:${n.id}`]);
    expect(plan.conflicts[0].newest).toBe('local');
    await applyMerge(plan, { [`notes:${n.id}`]: 'incoming' });
    expect((await db.notes.get(n.id))?.body).toBe('v1');
    // Logs were not duplicated.
    expect(await db.quizAttempts.count()).toBe(1);

    // Replace wipes exportable tables and loads the backup; downloads (local only) survive.
    await createNote({ title: 'extra' });
    await replaceAll(parseBackup(text));
    expect(await db.notes.count()).toBe(1);
    expect(await db.downloads.count()).toBe(1);
    // mastery cache recomputed after import
    expect((await db.progress.get('s1/basics/integers'))?.level).toBe('learning');

    await resetData('progress');
    expect(await db.progress.count()).toBe(0);
    expect(await db.notes.count()).toBe(1);
    await resetData('all');
    expect(await db.notes.count()).toBe(0);
    expect(await db.downloads.count()).toBe(0);
  });
});

describe('Markdown notes export', () => {
  it('groups by lesson, demotes headings outside code, includes highlights', () => {
    const md = notesToMarkdown(
      [note('a', '# Big\n```\n# not a heading\n```', 1, { lessonId: 'l1', title: 'First' }), note('b', 'free', 2), note('gone', 'x', 3, { deletedAt: 3 })],
      [{ id: 'h', lessonId: 'l1', quote: 'a  quote', prefix: '', suffix: '', color: 'yellow', note: 'why', createdAt: 1, updatedAt: 1 }],
      { exportedAt: Date.UTC(2026, 0, 2), lessons: (id) => (id === 'l1' ? { code: '1.01.01', title: 'Ints', href: '/learn/x/' } : undefined) },
    );
    expect(md).toContain('## 1.01.01 · Ints ([open](/learn/x/))');
    expect(md).toContain('#### Big');
    expect(md).toContain('# not a heading');
    expect(md).toContain('> a quote');
    expect(md).toContain('## Free-standing notes');
    expect(md).not.toContain('gone');
    expect(md.indexOf('1.01.01')).toBeLessThan(md.indexOf('Free-standing'));
    expect(demoteHeadings('###### x')).toBe('###### x');
  });
});
