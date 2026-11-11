/**
 * Playground file storage over the `playgroundFiles` table (src/lib/db, Dexie). A project is
 * the `folder` field; deleting soft-deletes (`deletedAt`) so backups and merges stay correct
 * (docs/CONTRACTS.md §7). When IndexedDB is unavailable (private windows in some browsers)
 * the store falls back to memory and reports `persistent: false` so the UI can say so.
 * Browser only; owner: runners.
 */
import type { PlaygroundFileRecord } from '../db/schema';
import type { RunLang } from './types';

export type PlaygroundFile = PlaygroundFileRecord;

export interface PlaygroundStore {
  persistent: boolean;
  list(): Promise<PlaygroundFile[]>;
  put(file: PlaygroundFile): Promise<void>;
  remove(id: string): Promise<void>;
}

function memoryStore(): PlaygroundStore {
  const files = new Map<string, PlaygroundFile>();
  return {
    persistent: false,
    list: async () => [...files.values()].filter((f) => !f.deletedAt),
    put: async (f) => void files.set(f.id, { ...f }),
    remove: async (id) => void files.delete(id),
  };
}

export async function openPlaygroundStore(): Promise<PlaygroundStore> {
  try {
    const { getDB } = await import('../db');
    const db = getDB();
    await db.open();
    const table = db.playgroundFiles;
    return {
      persistent: true,
      list: async () => (await table.toArray()).filter((f) => !f.deletedAt),
      put: async (f) => void (await table.put({ ...f, updatedAt: Date.now() })),
      remove: async (id) => {
        const f = await table.get(id);
        if (f) await table.put({ ...f, deletedAt: Date.now(), updatedAt: Date.now() });
      },
    };
  } catch {
    return memoryStore();
  }
}

export function newFileId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function makeFile(folder: string, name: string, lang: RunLang, content: string): PlaygroundFile {
  const t = Date.now();
  return { id: newFileId(), folder, name, lang, content, createdAt: t, updatedAt: t };
}

/** Valid file name: letters, digits, _ - . and an extension the playground can run. */
export function validateFileName(name: string, existing: string[]): string | null {
  const n = name.trim();
  if (!n) return 'Enter a file name.';
  if (!/^[A-Za-z0-9_][\w.-]*$/.test(n)) return 'Use letters, digits, _ - and . only (no spaces or folders).';
  if (!/\.(py|sql|ts|js)$/.test(n)) return 'End the name with .py, .sql, .ts or .js.';
  if (n.length > 64) return 'Keep the name under 64 characters.';
  if (existing.includes(n)) return `A file named ${n} already exists in this project.`;
  return null;
}

/** "notes" → "notes", or "notes 2" if taken. */
export function uniqueName(base: string, taken: string[]): string {
  if (!taken.includes(base)) return base;
  const m = /^(.*?)(\.[a-z]+)?$/.exec(base)!;
  for (let i = 2; ; i++) {
    const candidate = `${m[1]}_${i}${m[2] ?? ''}`;
    if (!taken.includes(candidate)) return candidate;
  }
}
