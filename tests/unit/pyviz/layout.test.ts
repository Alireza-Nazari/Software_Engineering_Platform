/**
 * Diagram layout, MemoryDiagram props adapter and SVG rendering (pure, no runtime). Owner: pyviz.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { layoutDiagram, needsCompact, objectDepths } from '../../../src/lib/pyviz/layout';
import { describeDiagram, fromMemoryProps } from '../../../src/lib/pyviz/memory';
import MemorySvg from '../../../src/components/pyviz/MemorySvg';
import type { DiagramModel } from '../../../src/lib/pyviz/types';

const grid = fromMemoryProps({
  frames: [{ label: 'Global frame', names: [{ name: 'grid', ref: 'G' }] }],
  objects: [
    { id: 'G', type: 'list', note: 'outer', items: [{ ref: 'R' }, { ref: 'R' }, { ref: 'R' }] },
    { id: 'R', type: 'list', note: 'the only row', items: ['1', '0', '0'], state: 'changed' },
  ],
});

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('layoutDiagram', () => {
  it('puts nested objects one column further right in the wide layout', () => {
    expect(objectDepths(grid).get('G')).toBe(1);
    expect(objectDepths(grid).get('R')).toBe(2);
    const L = layoutDiagram(grid);
    const [g, r] = ['G', 'R'].map((id) => L.objects.find((o) => o.id === id)!);
    expect(r.x).toBeGreaterThan(g.x + g.w);
    expect(L.arrows).toHaveLength(4);
    expect(needsCompact(grid)).toBe(true);
  });

  it('compact layout uses a single heap column and stays phone-narrow', () => {
    const L = layoutDiagram(grid, { compact: true, legend: false });
    expect(new Set(L.objects.map((o) => o.x)).size).toBe(1);
    expect(L.W).toBeLessThan(360);
    for (const a of L.objects) for (const b of L.objects) if (a !== b) expect(overlaps(a, b)).toBe(false);
  });

  it('never overlaps frames and objects, and every ref gets one arrow', () => {
    const m: DiagramModel = {
      frames: [
        { label: 'Global frame', names: [{ name: 'a', ref: '1' }, { name: 'b', ref: '1' }, { name: 'n', value: '3' }] },
        { label: 'f()', names: [{ name: 'x', ref: '2', kind: 'free' }, { name: 'Return value', value: 'None', kind: 'return' }], active: true },
      ],
      objects: [
        { id: '1', type: 'list', indexed: true, items: ['1', { ref: '2' }, { ref: '1' }] },
        { id: '2', type: 'dict', rows: [{ key: "'k'", val: { ref: '3' } }] },
        { id: '3', type: 'Point instance', rows: [{ key: 'x', keyIsName: true, val: '1', state: 'changed' }] },
        { id: '4', type: 'list', items: [], state: 'garbage' },
      ],
    };
    const L = layoutDiagram(m);
    const boxes = [...L.frames, ...L.objects];
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(overlaps(a, b)).toBe(false);
    // refs: a, b, x (names) + list cell→2, list cell→1 (self), dict→3
    expect(L.arrows).toHaveLength(6);
    expect(L.legend.map((l) => l.kind)).toEqual(['arrow', 'changed', 'garbage', 'free']);
    // the self reference loops around the right side and stays inside the drawing
    for (const o of L.objects) expect(o.x + o.w).toBeLessThanOrEqual(L.W);
    expect(L.H).toBeGreaterThan(L.contentH);
  });

  it('wraps long sequences instead of growing without bound', () => {
    const items = Array.from({ length: 24 }, (_, i) => String(i * 1000));
    const L = layoutDiagram({ frames: [{ names: [{ name: 'xs', ref: 'L' }] }], objects: [{ id: 'L', type: 'list', indexed: true, items }] }, { compact: true });
    const o = L.objects[0];
    expect(o.w).toBeLessThanOrEqual(300);
    expect(new Set(o.cells.map((c) => c.y)).size).toBeGreaterThan(1);
  });
});

describe('MemoryDiagram adapter and SVG', () => {
  it('maps authored props and marks list/tuple cells as indexed', () => {
    expect(grid.objects[0].indexed).toBe(true);
    expect(grid.frames[0].label).toBe('Global frame');
  });

  it('describes the diagram in words', () => {
    const text = describeDiagram(grid).join(' ');
    expect(text).toContain('grid refers to list (outer)');
    expect(text).toContain('(changed)');
  });

  it('renders accessible, token-colored SVG with no hard-coded colors', () => {
    const L = layoutDiagram(grid);
    const svg = renderToStaticMarkup(createElement(MemorySvg, { layout: L, title: 'Grid alias', titleId: 't1', className: 'memdiag' }));
    expect(svg).toMatch(/^<svg[^>]*role="img"[^>]*aria-labelledby="t1"/);
    expect(svg).toContain('<title id="t1">Grid alias</title>');
    expect(svg).not.toMatch(/(fill|stroke)="#/);
    expect(svg).not.toMatch(/rgb\(|hsl\(/);
    expect(svg).toContain('var(--accent)');
    expect((svg.match(/<path d="M/g) ?? []).length).toBeGreaterThanOrEqual(8);
  });
});
