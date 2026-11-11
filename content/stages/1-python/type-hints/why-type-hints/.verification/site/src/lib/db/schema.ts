/**
 * Learner database schema — the COMPLETE Dexie contract (SPEC Part 12, "learner data is
 * local-first"). Owner: foundation. Implementation of the store API: data (src/lib/db/*,
 * except this file). Changing this file is a contract change: add a new version, never edit
 * a shipped one, and update docs/CONTRACTS.md §Database.
 *
 * Conventions
 *  - Every mutable record carries `updatedAt` (epoch ms). Backup merge is "newest wins" per
 *    record, with every conflict listed for the learner (SPEC Part 12, export/import).
 *  - Timestamps are epoch milliseconds (number). Calendar days are local "YYYY-MM-DD" strings.
 *  - IDs: lessons use plan ids ("s1/basics/integers"); generated ids use crypto.randomUUID().
 *  - Soft deletion (`deletedAt`) for user-authored records so merges can propagate deletes.
 *  - No record ever contains data from outside the device unless the learner imported it.
 */
import type { MasteryLevel } from '../../contracts/lesson';

export const DB_NAME = 'se-academy';
/** Bump when adding a version below. */
export const SCHEMA_VERSION = 1;

// ------------------------------------------------------------------ records

/** One row per lesson the learner has opened. Mastery level is derived by the mastery engine. */
export interface ProgressRecord {
  lessonId: string;
  firstOpenedAt: number;
  lastOpenedAt: number;
  /** Active (visible + recently interacted) time on the lesson page. */
  timeOnTaskMs: number;
  /** 0..1, furthest scroll position reached. */
  maxScroll: number;
  /** Section ids (h2 ids) the learner has reached. */
  sectionsSeen: string[];
  /** Mastery self-checklist: outcome key ("implement:0") -> checked. */
  checklist: Record<string, boolean>;
  /** Cached result of the mastery engine (recomputed from evidence; never the source of truth). */
  level: MasteryLevel;
  levelComputedAt: number;
  /** Learner explicitly marked the lesson as done reading (not mastery). */
  markedDoneAt?: number;
  updatedAt: number;
}

export type EvidenceKind =
  | 'opened'
  | 'time'
  | 'quiz'
  | 'exercise'
  | 'checklist'
  | 'review'
  | 'exam'
  | 'lapse';

/** Append-only evidence log feeding the mastery engine (SPEC Part 10.1). */
export interface EvidenceRecord {
  id?: number;
  lessonId: string;
  kind: EvidenceKind;
  /** Kind-specific number: quiz score 0..1, minutes, review rating 1..4, exercise pass 0|1. */
  value: number;
  at: number;
  /** Small JSON payload: { questionId, concept, misconception, exerciseId, cardId, … } */
  meta?: Record<string, string | number | boolean | null>;
}

export interface NoteRecord {
  id: string;
  /** Lesson the note belongs to; absent for free-standing notes. */
  lessonId?: string;
  /** Heading id inside the lesson the note was written at. */
  anchor?: string;
  title: string;
  /** Markdown. */
  body: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface BookmarkRecord {
  id: string;
  lessonId: string;
  anchor?: string;
  label?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

/** Text-quote selector (W3C Web Annotation style) so highlights survive small content edits. */
export interface HighlightRecord {
  id: string;
  lessonId: string;
  sectionId?: string;
  quote: string;
  prefix: string;
  suffix: string;
  color: HighlightColor;
  note?: string;
  /** Content version of the lesson when the highlight was made. */
  lessonVersion?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

/** FSRS card state (field names mirror ts-fsrs 6 `Card`, with Dates as epoch ms). */
export interface FsrsState {
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  /** 0 New, 1 Learning, 2 Review, 3 Relearning (ts-fsrs State). */
  state: 0 | 1 | 2 | 3;
  last_review?: number;
}

export interface FlashcardRecord {
  /** "<lessonId>#<cardId>" for lesson cards, "custom:<uuid>" for learner cards. */
  id: string;
  lessonId?: string;
  source: 'lesson' | 'custom';
  front: string;
  back: string;
  tags: string[];
  /** Learner edited a lesson card: content updates no longer overwrite front/back. */
  edited: boolean;
  suspended: boolean;
  /** Duplicated from fsrs.due for indexing. */
  due: number;
  fsrs: FsrsState;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export type ReviewRating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy

/** Review log (append-only; mirrors ts-fsrs 6 `ReviewLog`, Dates as epoch ms). */
export interface ReviewRecord {
  id?: number;
  cardId: string;
  lessonId?: string;
  rating: ReviewRating;
  /** State before the review. */
  state: FsrsState['state'];
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reviewedAt: number;
  durationMs?: number;
}

export interface QuizAnswer {
  questionId: string;
  /** Chosen option ids/indices (as strings) or a boolean for true/false questions. */
  chosen: string[] | boolean;
  correct: boolean;
  concept?: string;
  misconception?: string;
}

export interface QuizAttemptRecord {
  id?: number;
  /** Lesson id, or "exam:<stage>:<kind>" for stage exams and entry assessments. */
  lessonId: string;
  source: 'lesson' | 'exam' | 'entry' | 'interview';
  answers: QuizAnswer[];
  /** 0..1 */
  score: number;
  startedAt: number;
  finishedAt: number;
}

export interface ExerciseAttemptRecord {
  id?: number;
  lessonId: string;
  exerciseId: string;
  /** Learner code (coding/debugging) or written answer (conceptual/design). */
  code?: string;
  answer?: string;
  /** Automatic tests passed (coding/debugging) or learner self-assessed (open questions). */
  passed: boolean;
  tests?: { name: string; passed: boolean; message?: string }[];
  hintsUsed: number;
  revealedSolution: boolean;
  at: number;
}

export interface PlaygroundFileRecord {
  id: string;
  name: string;
  lang: 'python' | 'sql' | 'ts';
  content: string;
  /** Logical folder / project name. */
  folder?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

/** Key/value settings that are not needed before first paint (theme lives in localStorage). */
export interface SettingRecord<T = unknown> {
  key: SettingKey | (string & {});
  value: T;
  updatedAt: number;
}

export type SettingKey =
  | 'learning.dailyGoalMinutes'
  | 'learning.newCardsPerDay'
  | 'learning.maxReviewsPerDay'
  | 'learning.desiredRetention'
  | 'tutor.enabled'
  | 'tutor.provider'
  | 'tutor.apiKey'
  | 'sync.enabled'
  | 'data.lastBackupAt'
  | 'onboarding.done';

export interface DownloadRecord {
  /** "app", "stage:1", "runtime:pyodide", "runtime:sqljs", "resource:<id>". */
  key: string;
  kind: 'app' | 'stage' | 'runtime' | 'resource';
  /** Version of the offline manifest entry that was cached. */
  version: string;
  status: 'none' | 'queued' | 'downloading' | 'ready' | 'stale' | 'error';
  bytes: number;
  files: number;
  error?: string;
  updatedAt: number;
}

/** Daily rollup for the dashboard heatmap, streaks and weekly hours. */
export interface ActivityRecord {
  /** Local calendar day "YYYY-MM-DD". */
  date: string;
  minutes: number;
  lessonsOpened: number;
  reviews: number;
  quizzes: number;
  exercises: number;
  updatedAt: number;
}

export interface MilestoneRecord {
  /** "<projectSlug>/<milestoneId>". */
  id: string;
  projectId: string;
  milestoneId: string;
  done: boolean;
  doneAt?: number;
  notes?: string;
  updatedAt: number;
}

/** Map of every table to its record type (used by backup/export and tests). */
export interface Tables {
  progress: ProgressRecord;
  evidence: EvidenceRecord;
  notes: NoteRecord;
  bookmarks: BookmarkRecord;
  highlights: HighlightRecord;
  flashcards: FlashcardRecord;
  reviews: ReviewRecord;
  quizAttempts: QuizAttemptRecord;
  exerciseAttempts: ExerciseAttemptRecord;
  playgroundFiles: PlaygroundFileRecord;
  settings: SettingRecord;
  downloads: DownloadRecord;
  activity: ActivityRecord;
  milestones: MilestoneRecord;
}
export type TableName = keyof Tables;

// ------------------------------------------------------------------ versions

/**
 * Dexie store definitions per version. First entry = primary key ("++id" = auto-increment,
 * "&x" unique, "[a+b]" compound, "*x" multi-entry).
 * NEVER edit a shipped version; append { version: n+1, stores, upgrade? } instead.
 */
export const STORES_V1: Record<TableName, string> = {
  progress: 'lessonId, lastOpenedAt, level, updatedAt',
  evidence: '++id, lessonId, kind, at, [lessonId+kind]',
  notes: 'id, lessonId, updatedAt, *tags',
  bookmarks: 'id, lessonId, createdAt, updatedAt',
  highlights: 'id, lessonId, updatedAt',
  flashcards: 'id, lessonId, source, due, suspended, updatedAt',
  reviews: '++id, cardId, lessonId, reviewedAt',
  quizAttempts: '++id, lessonId, source, finishedAt',
  exerciseAttempts: '++id, lessonId, [lessonId+exerciseId], at',
  playgroundFiles: 'id, folder, updatedAt',
  settings: 'key',
  downloads: 'key, kind, status',
  activity: 'date',
  milestones: 'id, projectId, updatedAt',
};

export interface SchemaVersion {
  version: number;
  stores: Partial<Record<TableName, string | null>>;
  /** Dexie upgrade transaction body (typed loosely to keep this file dependency-free). */
  upgrade?: (tx: unknown) => Promise<void> | void;
}

export const VERSIONS: SchemaVersion[] = [{ version: 1, stores: STORES_V1 }];

export const TABLE_NAMES = Object.keys(STORES_V1) as TableName[];

/** Tables whose records are user-authored and merge with conflict listing on import. */
export const MERGEABLE_TABLES: TableName[] = ['progress', 'notes', 'bookmarks', 'highlights', 'flashcards', 'playgroundFiles', 'settings', 'milestones'];
/** Append-only logs: import unions them (deduplicated by content), never conflicts. */
export const LOG_TABLES: TableName[] = ['evidence', 'reviews', 'quizAttempts', 'exerciseAttempts', 'activity'];
/** Device-local state never exported (cache status is per device). */
export const LOCAL_ONLY_TABLES: TableName[] = ['downloads'];

/** JSON backup file format (export/import). */
export interface BackupFile {
  format: 'se-academy-backup';
  formatVersion: 1;
  schemaVersion: number;
  exportedAt: number;
  app: { version: string; contentVersion: string };
  tables: { [K in TableName]?: Tables[K][] };
}

/** Default values for settings read before the learner has changed anything. */
export const SETTING_DEFAULTS: Partial<Record<SettingKey, unknown>> = {
  'learning.dailyGoalMinutes': 45,
  'learning.newCardsPerDay': 20,
  'learning.maxReviewsPerDay': 200,
  'learning.desiredRetention': 0.9,
  'tutor.enabled': false,
  'sync.enabled': false,
};
