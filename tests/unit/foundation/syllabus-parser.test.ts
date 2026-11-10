import { describe, expect, it } from 'vitest';
import { parseSyllabus } from '../../../scripts/lib/syllabus.mjs';

const md = (item: string) =>
  `## Stage 1 — Test\n\n**Module**\n\n- ${item}\n`;

describe('parseSyllabus awareness', () => {
  it('marks only the sub-item that carries the awareness marker', () => {
    const { items } = parseSyllabus(
      md('Widgets (alpha, beta, gamma *(awareness only)*, delta)'),
    );
    const parent = items.find((i: any) => i.children?.length);
    expect(parent).toBeTruthy();
    expect(parent.awareness).toBe(false);
    const flags = items.filter((i: any) => i.parent === parent.id).map((i: any) => i.awareness);
    expect(flags).toEqual([false, false, true, false]);
  });

  it('marks the whole item when the marker is outside the sub-items', () => {
    const { items } = parseSyllabus(md('Widgets (alpha, beta, gamma) *(awareness only)*'));
    expect(items.every((i: any) => i.awareness)).toBe(true);
  });
});
