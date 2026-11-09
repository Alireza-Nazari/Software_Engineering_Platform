/**
 * Learner store — minimal working implementation over the schema contract.
 * OWNER: data (replace/extend in place; keep these exports and their signatures).
 * Browser-only: every function lazily opens IndexedDB on first use and never runs at build
 * time. Islands import from here; heavy logic (mastery, merge) lives in sibling modules.
 */
import Dexie, { type EntityTable } from 'dexie';
import {
  DB_NAME,
  SETTING_DEFAULTS,
  VERSIONS,
  type ActivityRecord,
  type BookmarkRecord,
  type DownloadRecord,
  type EvidenceKind,
  type EvidenceRecord,
  type ExerciseAttemptRecord,
  type FlashcardRecord,
  type HighlightRecord,
  type MilestoneRecord,
  type NoteRecord,
  type PlaygroundFileRecord,
  type ProgressRecord,
  type QuizAttemptRecord,
  type ReviewRecord,
  type SettingKey,
  type SettingRecord,
} from './schema';

export class AcademyDB extends Dexie {
  progress!: EntityTable<ProgressRecord, 'lessonId'>;
  evidence!: EntityTable<EvidenceRecord, 'id'>;
  notes!: EntityTable<NoteRecord, 'id'>;
  bookmarks!: EntityTable<BookmarkRecord, 'id'>;
  highlights!: EntityTable<HighlightRecord, 'id'>;
  flashcards!: EntityTable<FlashcardRecord, 'id'>;
  reviews!: EntityTable<ReviewRecord, 'id'>;
  quizAttempts!: EntityTable<QuizAttemptRecord, 'id'>;
  exerciseAttempts!: EntityTable<ExerciseAttemptRecord, 'id'>;
  playgroundFiles!: EntityTable<PlaygroundFileRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  downloads!: EntityTable<DownloadRecord, 'key'>;
  activity!: EntityTable<ActivityRecord, 'date'>;
  milestones!: EntityTable<MilestoneRecord, 'id'>;

  constructor(name: string = DB_NAME) {
    super(name);
    for (const v of VERSIONS) {
      const stage = this.version(v.version).stores(v.stores as Record<string, string | null>);
      if (v.upgrade) stage.upgrade(v.upgrade as (tx: unknown) => Promise<void>);
    }
  }
}

let instance: AcademyDB | null = null;

/** The singleton database. Throws outside the browser (no IndexedDB at build time). */
export function getDB(): AcademyDB {
  if (!instance) {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available in this environment');
    instance = new AcademyDB();
  }
  return instance;
}

/** Test helper: use a separately named database (fake-indexeddb in Vitest). */
export function _setDBForTests(db: AcademyDB | null): void {
  instance = db;
}

// ------------------------------------------------------------------ change events

/** Window event fired after every learner-data write made through this store. */
export const DATA_EVENT = 'sea:data-change';
export interface DataChangeDetail {
  table: string;
  lessonId?: string;
}

/** Notify islands on this page (and other tabs, via BroadcastChannel) that data changed. */
export function emitDataChange(detail: DataChangeDetail): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent<DataChangeDetail>(DATA_EVENT, { detail }));
    channel()?.postMessage(detail);
  } catch {
    /* ignore */
  }
}

let bc: BroadcastChannel | null | undefined;
function channel(): BroadcastChannel | null {
  if (bc === undefined) bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(DATA_EVENT) : null;
  return bc;
}

/** Subscribe to data changes from this tab and other tabs. Returns an unsubscribe function. */
export function onDataChange(cb: (d: DataChangeDetail) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const local = (e: Event) => cb((e as CustomEvent<DataChangeDetail>).detail ?? { table: '*' });
  const remote = (e: MessageEvent) => cb((e.data as DataChangeDetail) ?? { table: '*' });
  window.addEventListener(DATA_EVENT, local);
  const ch = channel();
  ch?.addEventListener('message', remote);
  return () => {
    window.removeEventListener(DATA_EVENT, local);
    ch?.removeEventListener('message', remote);
  };
}

/**
 * Recompute the cached mastery level of a lesson after new evidence. Runs are serialized per
 * lesson so the last run always sees the latest evidence. Lazily loads the progress module.
 */
const recomputeQueue = new Map<string, Promise<void>>();
export function scheduleRecompute(lessonId: string): Promise<void> {
  if (!lessonId || lessonId.startsWith('exam:')) return Promise.resolve();
  const prev = recomputeQueue.get(lessonId) ?? Promise.resolve();
  const p: Promise<void> = prev
    .then(() => import('../progress'))
    .then(({ recomputeLesson }) => recomputeLesson(lessonId))
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      if (recomputeQueue.get(lessonId) === p) recomputeQueue.delete(lessonId);
    });
  recomputeQueue.set(lessonId, p);
  return p;
}

export const now = (): number => Date.now();

/** Local calendar day "YYYY-MM-DD". */
export function localDay(t: number = Date.now()): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ------------------------------------------------------------------ progress + evidence

/**
 * Records that a lesson was opened (evidence "opened" + progress row + daily activity).
 * `meta` (optional) carries what the lesson contains — { quiz, exercises, cards, minutes } —
 * so the mastery engine knows, e.g., how many exercises must pass, even off the lesson page.
 */
export async function touchLesson(lessonId: string, meta?: EvidenceRecord['meta']): Promise<ProgressRecord> {
  const db = getDB();
  const t = now();
  return db.transaction('rw', db.progress, db.evidence, db.activity, async () => {
    const prev = await db.progress.get(lessonId);
    const next: ProgressRecord = prev
      ? { ...prev, lastOpenedAt: t, updatedAt: t }
      : {
          lessonId,
          firstOpenedAt: t,
          lastOpenedAt: t,
          timeOnTaskMs: 0,
          maxScroll: 0,
          sectionsSeen: [],
          checklist: {},
          level: 'introduced',
          levelComputedAt: t,
          updatedAt: t,
        };
    await db.progress.put(next);
    await db.evidence.add(meta ? { lessonId, kind: 'opened', value: 1, at: t, meta } : { lessonId, kind: 'opened', value: 1, at: t });
    await bumpActivity({ lessonsOpened: 1 });
    return next;
  }).then((rec) => {
    emitDataChange({ table: 'progress', lessonId });
    return rec;
  });
}

export async function getProgress(lessonId: string): Promise<ProgressRecord | undefined> {
  return getDB().progress.get(lessonId);
}

export async function recordEvidence(lessonId: string, kind: EvidenceKind, value: number, meta?: EvidenceRecord['meta']): Promise<void> {
  await getDB().evidence.add(meta ? { lessonId, kind, value, at: now(), meta } : { lessonId, kind, value, at: now() });
  emitDataChange({ table: 'evidence', lessonId });
  if (kind !== 'opened' && kind !== 'time') await scheduleRecompute(lessonId);
}

export async function bumpActivity(delta: Partial<Pick<ActivityRecord, 'minutes' | 'lessonsOpened' | 'reviews' | 'quizzes' | 'exercises'>>): Promise<void> {
  const db = getDB();
  const date = localDay();
  const prev = (await db.activity.get(date)) ?? { date, minutes: 0, lessonsOpened: 0, reviews: 0, quizzes: 0, exercises: 0, updatedAt: 0 };
  await db.activity.put({
    ...prev,
    minutes: prev.minutes + (delta.minutes ?? 0),
    lessonsOpened: prev.lessonsOpened + (delta.lessonsOpened ?? 0),
    reviews: prev.reviews + (delta.reviews ?? 0),
    quizzes: prev.quizzes + (delta.quizzes ?? 0),
    exercises: prev.exercises + (delta.exercises ?? 0),
    updatedAt: now(),
  });
}

// ------------------------------------------------------------------ attempts

export async function saveQuizAttempt(a: Omit<QuizAttemptRecord, 'id'>): Promise<number> {
  const db = getDB();
  const id = (await db.quizAttempts.add(a)) as number;
  await recordEvidence(a.lessonId, a.source === 'exam' ? 'exam' : 'quiz', a.score);
  await bumpActivity({ quizzes: 1 });
  return id;
}

export async function saveExerciseAttempt(a: Omit<ExerciseAttemptRecord, 'id'>): Promise<number> {
  const db = getDB();
  const id = (await db.exerciseAttempts.add(a)) as number;
  await recordEvidence(a.lessonId, 'exercise', a.passed ? 1 : 0, { exerciseId: a.exerciseId });
  await bumpActivity({ exercises: 1 });
  return id;
}

/** `total` (optional): number of outcomes in the lesson's checklist, so "done" is knowable. */
export async function setChecklistItem(lessonId: string, key: string, checked: boolean, total?: number): Promise<void> {
  const db = getDB();
  const t = now();
  await db.transaction('rw', db.progress, db.evidence, async () => {
    const prev = await db.progress.get(lessonId);
    if (!prev) {
      await db.progress.put({
        lessonId, firstOpenedAt: t, lastOpenedAt: t, timeOnTaskMs: 0, maxScroll: 0, sectionsSeen: [],
        checklist: { [key]: checked }, level: 'introduced', levelComputedAt: t, updatedAt: t,
      });
    } else {
      await db.progress.put({ ...prev, checklist: { ...prev.checklist, [key]: checked }, updatedAt: t });
    }
    await db.evidence.add({ lessonId, kind: 'checklist', value: checked ? 1 : 0, at: t, meta: total === undefined ? { key } : { key, total } });
  });
  emitDataChange({ table: 'progress', lessonId });
  await scheduleRecompute(lessonId);
}

// ------------------------------------------------------------------ settings

export async function getSetting<T>(key: SettingKey): Promise<T> {
  const row = await getDB().settings.get(key);
  return (row ? row.value : SETTING_DEFAULTS[key]) as T;
}

export async function setSetting<T>(key: SettingKey, value: T): Promise<void> {
  await getDB().settings.put({ key, value, updatedAt: now() });
  emitDataChange({ table: 'settings' });
}

// ------------------------------------------------------------------ ids

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
