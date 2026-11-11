/**
 * Syllabus record lookup over coverage/syllabus.json (1.5 MB). BUILD-TIME ONLY.
 * Imported lazily by pages that list syllabus items (lesson + "not yet written" pages).
 * Owner: foundation.
 */
import syllabusJson from '../../../coverage/syllabus.json';
import type { SyllabusItem } from './types';

interface SyllabusFile {
  sourceSha256: string;
  counts: Record<string, number>;
  items: SyllabusItem[];
}

const syllabus = syllabusJson as unknown as SyllabusFile;
const byId = new Map(syllabus.items.map((i) => [i.id, i]));

export function getSyllabusItem(id: string): SyllabusItem | undefined {
  return byId.get(id);
}

export interface SyllabusGroup {
  item: SyllabusItem;
  children: SyllabusItem[];
  /** True when only some sub-items of the parent are assigned to this lesson. */
  partial: boolean;
}

/** Groups a lesson's item ids into parent → sub-items, preserving syllabus order. */
export function groupSyllabusItems(ids: string[]): SyllabusGroup[] {
  const set = new Set(ids);
  const groups = new Map<string, SyllabusGroup>();
  for (const id of ids) {
    const it = byId.get(id);
    if (!it) continue;
    const parentId = it.parent ?? it.id;
    const parent = byId.get(parentId);
    if (!parent) continue;
    let g = groups.get(parentId);
    if (!g) {
      g = { item: parent, children: [], partial: !set.has(parentId) };
      groups.set(parentId, g);
    }
    if (it.parent) g.children.push(it);
  }
  return [...groups.values()].sort((a, b) => a.item.line - b.item.line || a.item.id.localeCompare(b.item.id));
}

/** Renders the inline-code markup of syllabus text (`x`) as HTML-safe segments. */
export function syllabusTextSegments(text: string): { code: boolean; text: string }[] {
  return text.split(/(`[^`]+`)/g).filter(Boolean).map((s) => (s.startsWith('`') && s.endsWith('`') ? { code: true, text: s.slice(1, -1) } : { code: false, text: s.replace(/\*\*/g, '') }));
}
