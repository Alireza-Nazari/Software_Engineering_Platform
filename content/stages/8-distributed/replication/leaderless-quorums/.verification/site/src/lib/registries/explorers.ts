/**
 * Explorer registry (build/server side): discovers every
 * src/components/explorers/<id>/index.tsx via import.meta.glob and exposes their `meta`.
 * Adding an explorer never edits this file. Contract: src/contracts/explorer.ts.
 * Owner: foundation.
 */
import type { ExplorerMeta } from '../../contracts/explorer';

const metas = import.meta.glob<ExplorerMeta>('../../components/explorers/*/index.tsx', { eager: true, import: 'meta' });

function folderOf(path: string): string {
  return path.split('/').at(-2) ?? '';
}

const all: ExplorerMeta[] = Object.entries(metas).map(([path, meta]) => {
  const folder = folderOf(path);
  if (!meta) throw new Error(`Explorer ${path} must export \`meta\` (src/contracts/explorer.ts)`);
  if (meta.id !== folder) throw new Error(`Explorer folder "${folder}" exports meta.id "${meta.id}"; they must match`);
  return meta;
});
const byId = new Map(all.map((m) => [m.id, m]));

/** Every explorer, including internal ones (folder starting with "_"). */
export function getAllExplorers(): ExplorerMeta[] {
  return all;
}
/** Explorers shown in the /lab gallery (internal "_" ones hidden), sorted by stage then title. */
export function getPublicExplorers(): ExplorerMeta[] {
  return all.filter((m) => !m.id.startsWith('_')).sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title));
}
export function getExplorerMeta(id: string): ExplorerMeta | undefined {
  return byId.get(id);
}
