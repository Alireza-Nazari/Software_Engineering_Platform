/**
 * Backup file validation and the import merge planner. PURE (no IndexedDB): it compares the
 * learner's current records with an imported backup and produces a plan that the store
 * applies after the learner resolved every conflict. Owner: data.
 *
 * Rules (SPEC Part 12, "Export and import"):
 *  - MERGEABLE_TABLES: records are matched by primary key. Missing locally → added. Identical
 *    → skipped. Different → a CONFLICT, listed for the learner; the default choice is the
 *    newest record (`updatedAt`), but nothing is written until the learner confirms.
 *  - LOG_TABLES: unioned, deduplicated by content (auto-increment ids ignored). Activity days
 *    present on both sides keep the larger value of each counter. Never conflicts.
 *  - LOCAL_ONLY_TABLES: never exported, ignored on import.
 *  - Replace mode: wipes the exportable tables and loads the backup (confirmed in the UI).
 */
import {
  LOCAL_ONLY_TABLES,
  LOG_TABLES,
  MERGEABLE_TABLES,
  SCHEMA_VERSION,
  TABLE_NAMES,
  type ActivityRecord,
  type BackupFile,
  type TableName,
  type Tables,
} from '../db/schema';

type AnyRecord = Record<string, unknown>;

/** Primary key field per table (mirrors STORES_V1). */
export const PRIMARY_KEY: Record<TableName, string> = {
  progress: 'lessonId',
  evidence: 'id',
  notes: 'id',
  bookmarks: 'id',
  highlights: 'id',
  flashcards: 'id',
  reviews: 'id',
  quizAttempts: 'id',
  exerciseAttempts: 'id',
  playgroundFiles: 'id',
  settings: 'key',
  downloads: 'key',
  activity: 'date',
  milestones: 'id',
};

export const EXPORT_TABLES: TableName[] = TABLE_NAMES.filter((t) => !LOCAL_ONLY_TABLES.includes(t));

/** Human labels for tables in the UI. */
export const TABLE_LABELS: Record<TableName, string> = {
  progress: 'Lesson progress',
  evidence: 'Mastery evidence',
  notes: 'Notes',
  bookmarks: 'Bookmarks',
  highlights: 'Highlights',
  flashcards: 'Flashcards',
  reviews: 'Review history',
  quizAttempts: 'Quiz attempts',
  exerciseAttempts: 'Exercise attempts',
  playgroundFiles: 'Playground files',
  settings: 'Settings',
  downloads: 'Offline downloads',
  activity: 'Daily activity',
  milestones: 'Project milestones',
};

// ------------------------------------------------------------------ build + validate

export function buildBackup(tables: Partial<{ [K in TableName]: Tables[K][] }>, meta: { exportedAt: number; appVersion: string; contentVersion: string }): BackupFile {
  const out: BackupFile['tables'] = {};
  for (const t of EXPORT_TABLES) {
    const rows = tables[t];
    if (rows) (out as Record<string, unknown[]>)[t] = rows;
  }
  return {
    format: 'se-academy-backup',
    formatVersion: 1,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: meta.exportedAt,
    app: { version: meta.appVersion, contentVersion: meta.contentVersion },
    tables: out,
  };
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const isObj = (v: unknown): v is AnyRecord => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Parse and validate a backup file. Throws BackupError with a learner-readable message. */
export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not valid JSON. Choose a backup exported from SE Academy (a .json file).');
  }
  if (!isObj(data) || data.format !== 'se-academy-backup') throw new BackupError('This JSON file is not an SE Academy backup.');
  if (data.formatVersion !== 1) throw new BackupError(`Unsupported backup format version ${String(data.formatVersion)}. Update the academy and try again.`);
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion < 1) throw new BackupError('The backup has no valid schema version.');
  if (data.schemaVersion > SCHEMA_VERSION)
    throw new BackupError(`The backup was made by a newer version of the academy (schema ${data.schemaVersion}, this one is ${SCHEMA_VERSION}). Update the academy first.`);
  if (!isObj(data.tables)) throw new BackupError('The backup has no tables.');
  const tables: AnyRecord = {};
  for (const [name, rows] of Object.entries(data.tables)) {
    if (!(TABLE_NAMES as string[]).includes(name)) continue; // unknown table from a future minor version: ignore
    if (LOCAL_ONLY_TABLES.includes(name as TableName)) continue;
    if (!Array.isArray(rows)) throw new BackupError(`Table "${name}" is not a list.`);
    const pk = PRIMARY_KEY[name as TableName];
    const autoId = pk === 'id' && (LOG_TABLES as string[]).includes(name);
    rows.forEach((r, i) => {
      if (!isObj(r)) throw new BackupError(`Record ${i + 1} of "${name}" is not an object.`);
      if (!autoId && (typeof r[pk] !== 'string' || !r[pk])) throw new BackupError(`Record ${i + 1} of "${name}" has no "${pk}".`);
    });
    tables[name] = rows;
  }
  return {
    format: 'se-academy-backup',
    formatVersion: 1,
    schemaVersion: data.schemaVersion,
    exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0,
    app: isObj(data.app) ? { version: String(data.app.version ?? ''), contentVersion: String(data.app.contentVersion ?? '') } : { version: '', contentVersion: '' },
    tables: tables as BackupFile['tables'],
  };
}

// ------------------------------------------------------------------ comparison helpers

/** Stable JSON (sorted keys) for equality and content hashing. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`)
      .join(',')}}`;
  return JSON.stringify(v ?? null);
}

function withoutId(r: AnyRecord): AnyRecord {
  const { id: _id, ...rest } = r;
  return rest;
}

/** Fields that differ between two records (top level), ignoring `updatedAt`. */
export function changedFields(a: AnyRecord, b: AnyRecord): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => k !== 'updatedAt' && stableStringify(a[k]) !== stableStringify(b[k])).sort();
}

// ------------------------------------------------------------------ plan

export type Choice = 'local' | 'incoming';

export interface Conflict {
  /** "<table>:<key>" — stable id for resolutions. */
  id: string;
  table: TableName;
  key: string;
  local: AnyRecord;
  incoming: AnyRecord;
  fields: string[];
  /** Default choice: the record with the larger updatedAt (local on ties). */
  newest: Choice;
  /** Short human description: note title, lesson id, setting key… */
  label: string;
}

export interface TablePlan {
  table: TableName;
  /** Records to add (missing locally). */
  add: AnyRecord[];
  /** Identical records skipped. */
  same: number;
  /** For LOG_TABLES keyed by date (activity): rows to overwrite with merged counters. */
  update: AnyRecord[];
  conflicts: Conflict[];
}

export interface MergePlan {
  tables: TablePlan[];
  conflicts: Conflict[];
  totals: { add: number; update: number; same: number; conflicts: number };
}

export function recordLabel(table: TableName, r: AnyRecord): string {
  switch (table) {
    case 'notes':
      return String(r.title || (typeof r.body === 'string' ? r.body.slice(0, 60) : '') || r.id);
    case 'bookmarks':
      return String(r.label || r.lessonId);
    case 'highlights':
      return `“${String(r.quote ?? '').slice(0, 60)}”`;
    case 'flashcards':
      return String(r.front ?? r.id).slice(0, 80);
    case 'playgroundFiles':
      return String(r.name ?? r.id);
    case 'progress':
      return String(r.lessonId);
    case 'settings':
      return String(r.key);
    case 'milestones':
      return String(r.id);
    default:
      return String(r[PRIMARY_KEY[table]] ?? '');
  }
}

const updatedAt = (r: AnyRecord) => (typeof r.updatedAt === 'number' ? r.updatedAt : 0);

const ACTIVITY_COUNTERS: (keyof ActivityRecord)[] = ['minutes', 'lessonsOpened', 'reviews', 'quizzes', 'exercises'];

export function planMerge(local: Partial<Record<TableName, readonly object[]>>, incoming: BackupFile): MergePlan {
  const tables: TablePlan[] = [];
  for (const table of EXPORT_TABLES) {
    const inc = ((incoming.tables as Record<string, AnyRecord[] | undefined>)[table] ?? []) as AnyRecord[];
    const loc = (local[table] ?? []) as AnyRecord[];
    const plan: TablePlan = { table, add: [], same: 0, update: [], conflicts: [] };
    if (!inc.length) {
      tables.push(plan);
      continue;
    }
    const pk = PRIMARY_KEY[table];
    if (table === 'activity') {
      const byDate = new Map(loc.map((r) => [String(r.date), r]));
      for (const r of inc) {
        const l = byDate.get(String(r.date));
        if (!l) plan.add.push(r);
        else {
          const merged: AnyRecord = { ...l };
          let changed = false;
          for (const c of ACTIVITY_COUNTERS) {
            const v = Math.max(Number(l[c] ?? 0), Number(r[c] ?? 0));
            if (v !== l[c]) changed = true;
            merged[c] = v;
          }
          if (changed) plan.update.push({ ...merged, updatedAt: Math.max(updatedAt(l), updatedAt(r)) });
          else plan.same++;
        }
      }
    } else if (LOG_TABLES.includes(table)) {
      const seen = new Set(loc.map((r) => stableStringify(withoutId(r))));
      for (const r of inc) {
        const h = stableStringify(withoutId(r));
        if (seen.has(h)) plan.same++;
        else {
          seen.add(h);
          plan.add.push(withoutId(r));
        }
      }
    } else {
      const byKey = new Map(loc.map((r) => [String(r[pk]), r]));
      for (const r of inc) {
        const key = String(r[pk]);
        const l = byKey.get(key);
        if (!l) plan.add.push(r);
        else if (stableStringify(l) === stableStringify(r)) plan.same++;
        else {
          const fields = changedFields(l, r);
          if (!fields.length) {
            // Only updatedAt differs: not a real conflict, keep the newer timestamp silently.
            if (updatedAt(r) > updatedAt(l)) plan.update.push(r);
            else plan.same++;
            continue;
          }
          plan.conflicts.push({
            id: `${table}:${key}`,
            table,
            key,
            local: l,
            incoming: r,
            fields,
            newest: updatedAt(r) > updatedAt(l) ? 'incoming' : 'local',
            label: recordLabel(table, updatedAt(r) > updatedAt(l) ? r : l),
          });
        }
      }
    }
    tables.push(plan);
  }
  const conflicts = tables.flatMap((t) => t.conflicts);
  return {
    tables,
    conflicts,
    totals: {
      add: tables.reduce((s, t) => s + t.add.length, 0),
      update: tables.reduce((s, t) => s + t.update.length, 0),
      same: tables.reduce((s, t) => s + t.same, 0),
      conflicts: conflicts.length,
    },
  };
}

/** Default resolutions: newest wins for every conflict. */
export function newestResolutions(plan: MergePlan): Record<string, Choice> {
  return Object.fromEntries(plan.conflicts.map((c) => [c.id, c.newest]));
}

/** Writes per table after resolutions: rows to put (upsert) and rows to add (auto ids). */
export function resolvePlan(plan: MergePlan, resolutions: Record<string, Choice>): { table: TableName; put: AnyRecord[]; add: AnyRecord[] }[] {
  const missing = plan.conflicts.filter((c) => !resolutions[c.id]);
  if (missing.length) throw new BackupError(`${missing.length} conflict${missing.length > 1 ? 's are' : ' is'} not resolved yet.`);
  return plan.tables.map((t) => {
    const autoId = LOG_TABLES.includes(t.table) && PRIMARY_KEY[t.table] === 'id';
    const put = [...(autoId ? [] : t.add), ...t.update, ...t.conflicts.filter((c) => resolutions[c.id] === 'incoming').map((c) => c.incoming)];
    return { table: t.table, put, add: autoId ? t.add : [] };
  });
}

/** Count of records per table in a backup (for the import preview). */
export function backupCounts(b: BackupFile): { table: TableName; count: number }[] {
  return EXPORT_TABLES.map((t) => ({ table: t, count: ((b.tables as Record<string, unknown[] | undefined>)[t] ?? []).length })).filter((x) => x.count > 0);
}

export const _internal = { MERGEABLE_TABLES };
