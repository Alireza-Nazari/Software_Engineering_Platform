/**
 * Backup and restore against the learner store (browser-only). Pure logic lives in
 * ./merge.ts and ./markdown.ts. Owner: data.
 *
 *   exportBackup()                 → BackupFile (every exportable table)
 *   previewImport(text)            → { backup, plan }  (nothing written)
 *   applyMerge(plan, resolutions)  → writes after the learner resolved every conflict
 *   replaceAll(backup)             → wipes exportable tables and loads the backup
 *   resetData(scope)               → clears learner data (confirmed in the UI)
 */
import { emitDataChange, getDB, now, setSetting } from '../db';
import { LOCAL_ONLY_TABLES, type BackupFile, type TableName } from '../db/schema';
import { EXPORT_TABLES, buildBackup, parseBackup, planMerge, resolvePlan, type Choice, type MergePlan } from './merge';
import { notesToMarkdown, type LessonInfo } from './markdown';

export * from './merge';
export { notesToMarkdown, demoteHeadings, type LessonInfo } from './markdown';

export const APP_VERSION = '0.1.0';

type AnyRecord = Record<string, unknown>;

async function readTables(tables: TableName[]): Promise<Partial<Record<TableName, AnyRecord[]>>> {
  const db = getDB();
  const out: Partial<Record<TableName, AnyRecord[]>> = {};
  await db.transaction('r', tables.map((t) => db.table(t)), async () => {
    for (const t of tables) out[t] = (await db.table(t).toArray()) as AnyRecord[];
  });
  return out;
}

export async function exportBackup(contentVersion = 'unknown'): Promise<BackupFile> {
  const tables = await readTables(EXPORT_TABLES);
  return buildBackup(tables as never, { exportedAt: now(), appVersion: APP_VERSION, contentVersion });
}

export function backupFileName(t: number = Date.now()): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `se-academy-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/** Trigger a browser download of a text file. */
export function downloadText(name: string, text: string, type = 'application/json'): void {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export, download, and remember when the last backup was made. Returns record count. */
export async function downloadBackup(contentVersion?: string): Promise<{ name: string; records: number; bytes: number }> {
  const b = await exportBackup(contentVersion);
  const text = JSON.stringify(b);
  const name = backupFileName(b.exportedAt);
  downloadText(name, text);
  await setSetting('data.lastBackupAt', b.exportedAt);
  const records = Object.values(b.tables).reduce((s, rows) => s + (rows?.length ?? 0), 0);
  return { name, records, bytes: new Blob([text]).size };
}

/** Parse a backup and plan the merge against current data. Writes nothing. */
export async function previewImport(text: string): Promise<{ backup: BackupFile; plan: MergePlan }> {
  const backup = parseBackup(text);
  const local = await readTables(EXPORT_TABLES);
  return { backup, plan: planMerge(local, backup) };
}

async function afterImport(): Promise<void> {
  emitDataChange({ table: '*' });
  try {
    const { recomputeAll } = await import('../progress');
    await recomputeAll();
  } catch {
    /* cached levels refresh on next visit */
  }
}

/** Apply a merge plan with the learner's resolutions in one transaction. */
export async function applyMerge(plan: MergePlan, resolutions: Record<string, Choice>): Promise<{ written: number }> {
  const writes = resolvePlan(plan, resolutions);
  const db = getDB();
  let written = 0;
  await db.transaction('rw', EXPORT_TABLES.map((t) => db.table(t)), async () => {
    for (const w of writes) {
      if (w.put.length) await db.table(w.table).bulkPut(w.put);
      if (w.add.length) await db.table(w.table).bulkAdd(w.add);
      written += w.put.length + w.add.length;
    }
  });
  await afterImport();
  return { written };
}

/** Replace all exportable data with the backup's (the UI confirms first). */
export async function replaceAll(backup: BackupFile): Promise<{ written: number }> {
  const db = getDB();
  let written = 0;
  await db.transaction('rw', EXPORT_TABLES.map((t) => db.table(t)), async () => {
    for (const t of EXPORT_TABLES) {
      await db.table(t).clear();
      const rows = (backup.tables as Record<string, AnyRecord[] | undefined>)[t] ?? [];
      if (rows.length) await db.table(t).bulkPut(rows);
      written += rows.length;
    }
  });
  await afterImport();
  return { written };
}

export type ResetScope = 'progress' | 'all';

/** Tables cleared by each reset scope. "progress" keeps notes, cards, files and settings. */
export const RESET_TABLES: Record<ResetScope, TableName[]> = {
  progress: ['progress', 'evidence', 'quizAttempts', 'exerciseAttempts', 'activity', 'milestones'],
  all: EXPORT_TABLES.concat(LOCAL_ONLY_TABLES),
};

export async function resetData(scope: ResetScope): Promise<void> {
  const db = getDB();
  const tables = RESET_TABLES[scope];
  await db.transaction('rw', tables.map((t) => db.table(t)), async () => {
    for (const t of tables) await db.table(t).clear();
  });
  emitDataChange({ table: '*' });
}

/** Record counts per table (storage panel). */
export async function tableCounts(): Promise<Record<TableName, number>> {
  const db = getDB();
  const entries = await Promise.all(db.tables.map(async (t) => [t.name, await t.count()] as const));
  return Object.fromEntries(entries) as Record<TableName, number>;
}

/** Notes + highlights as one Markdown document. */
export async function exportNotesMarkdown(lessons?: (id: string) => LessonInfo | undefined, origin?: string): Promise<string> {
  const db = getDB();
  const [notes, highlights] = await Promise.all([db.notes.toArray(), db.highlights.toArray()]);
  return notesToMarkdown(notes, highlights, { exportedAt: now(), lessons, origin });
}

export function notesFileName(t: number = Date.now()): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `se-academy-notes-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.md`;
}
