/**
 * MemoryDiagramProps (the authored MDX contract) → DiagramModel (the shared layout model), and a
 * plain-language description of any diagram. Owner: pyviz.
 */
import type { MemoryDiagramProps } from '../../contracts/mdx';
import type { DiagramItem, DiagramModel, DiagramObject } from './types';

const INDEXED = new Set(['list', 'tuple']);

export function fromMemoryProps(p: Pick<MemoryDiagramProps, 'frames' | 'objects'>): DiagramModel {
  return {
    frames: p.frames.map((f, i) => ({
      label: f.label ?? 'Global frame',
      names: f.names.map((n) => ({ ...n })),
      active: p.frames.length > 1 && i === p.frames.length - 1,
    })),
    objects: p.objects.map((o) => ({ ...o, ...(o.items && INDEXED.has(o.type) ? { indexed: true } : {}) })),
  };
}

/** "list #3" for live objects, "list (object #1)" for authored notes, else the type. */
export function objectLabel(o: DiagramObject | undefined, id: string): string {
  if (!o) return `object ${id}`;
  const hash = o.note?.match(/^#\d+/)?.[0];
  if (hash) return `${o.type} ${hash}`;
  return o.note ? `${o.type} (${o.note})` : o.type;
}

const itemWords = (it: DiagramItem, byId: Map<string, DiagramObject>): string =>
  typeof it === 'string' ? it : it.ref ? `→ ${objectLabel(byId.get(it.ref), it.ref)}` : (it.label ?? '');

/** Describes a diagram in words: every frame's names, then every object's contents. */
export function describeDiagram(m: DiagramModel): string[] {
  const byId = new Map(m.objects.map((o) => [o.id, o]));
  const lines: string[] = [];
  for (const f of m.frames) {
    const names = f.names.map((n) => (n.ref ? `${n.name} refers to ${objectLabel(byId.get(n.ref), n.ref)}` : `${n.name} is ${n.value ?? 'unbound'}`));
    lines.push(`${f.label ?? 'Global frame'}: ${names.length ? names.join('; ') : 'no names yet'}.`);
  }
  for (const o of m.objects) {
    let body = '';
    if (o.items) body = o.items.length ? `[${o.items.map((it) => itemWords(it, byId)).join(', ')}]` : 'empty';
    else if (o.rows) body = o.rows.map((r) => `${itemWords(r.key, byId)}: ${itemWords(r.val, byId)}`).join('; ') || 'empty';
    else body = o.value ?? '';
    const flag = o.state === 'garbage' ? ' (no references left)' : o.state === 'new' ? ' (new)' : o.state === 'changed' ? ' (changed)' : '';
    lines.push(`${objectLabel(o, o.id)}${flag}: ${body}.`);
  }
  return lines;
}
