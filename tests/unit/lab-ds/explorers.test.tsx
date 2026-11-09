/**
 * Every lab-ds explorer: valid registry meta, and server-renders (the island's first paint)
 * with default props and with typical MDX props, exposing labelled controls.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { EXPLORER_CATEGORIES, type ExplorerModule } from '../../../src/contracts/explorer';
import { getExplorerMeta, getPublicExplorers } from '../../../src/lib/registries/explorers';

const modules = import.meta.glob<ExplorerModule>('../../../src/components/explorers/*/index.tsx', { eager: true });
const OURS = ['stepper', 'big-o', 'binary', 'hash-table', 'dynamic-array', 'linked-list', 'stack-queue', 'bst', 'heap', 'trie', 'union-find', 'graph', 'sorting', 'binary-search'];

const PROPS: Record<string, Record<string, unknown>> = {
  stepper: { code: 'x = 1\nprint(x)', steps: [{ title: 'Assign', line: 1, vars: { x: 1 } }, { title: 'Print', line: 2, output: '1' }] },
  'big-o': { curves: ['n', 'n2'], maxN: 1000, scale: 'log' },
  binary: { mode: 'float', value: 5, width: 16, signed: false },
  'hash-table': { strategy: 'probing', buckets: 11, keys: [1, 12, 23] },
  'dynamic-array': { capacity: 2, growth: 'cpython', items: [1, 2] },
  'linked-list': { values: [1, 2], doubly: true },
  'stack-queue': { mode: 'deque', items: [1, 2, 3] },
  bst: { keys: [5, 3, 8] },
  heap: { kind: 'max', values: [1, 9, 4] },
  trie: { words: ['tea', 'ten', 'to'] },
  'union-find': { n: 6, unions: [[0, 1]] },
  graph: { directed: true, weighted: false },
  sorting: { algo: 'quick', values: [5, 1, 4] },
  'binary-search': { values: [1, 3, 5, 7], target: 5, variant: 'lower' },
};

function mod(id: string): ExplorerModule {
  const m = modules[`../../../src/components/explorers/${id}/index.tsx`];
  if (!m) throw new Error(`missing explorer ${id}`);
  return m;
}

describe('lab-ds explorer registry entries', () => {
  it('registers all fourteen explorers with valid meta', () => {
    for (const id of OURS) {
      const meta = getExplorerMeta(id);
      expect(meta, id).toBeDefined();
      expect(meta!.owner).toBe('lab-ds');
      expect(EXPLORER_CATEGORIES).toContain(meta!.category);
      expect(meta!.summary.length).toBeGreaterThan(40);
      expect(meta!.summary).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
      expect(meta!.height).toBeGreaterThan(300);
      for (const l of meta!.lessons ?? []) expect(l).toMatch(/^s\d\/[a-z0-9-]+\/[a-z0-9-]+$/);
    }
    const pub = getPublicExplorers().map((m) => m.id);
    for (const id of OURS) expect(pub).toContain(id);
  });
});

describe('lab-ds explorers render', () => {
  for (const id of OURS) {
    it(`${id} renders with defaults and with MDX props`, () => {
      const { default: C, meta } = mod(id);
      for (const initial of [{}, PROPS[id] ?? {}]) {
        const html = renderToString(createElement(C, { initial, standalone: true }));
        expect(html).toContain('class="lab lab-standalone"');
        expect(html).toContain('aria-label="Step controls"');
        expect(html).toContain('aria-live="polite"');
        // Every text input and select has an associated label.
        const inputs = html.match(/<(input|select)\b[^>]*>/g) ?? [];
        for (const tag of inputs) {
          if (/type="(checkbox|range)"/.test(tag) && !/id="/.test(tag)) continue;
          expect(tag, `${meta.id}: ${tag}`).toMatch(/id="|aria-label="/);
        }
        // No hard-coded colours in markup.
        expect(html).not.toMatch(/#[0-9a-fA-F]{6}\b|rgb\(/);
      }
    });
  }
});
