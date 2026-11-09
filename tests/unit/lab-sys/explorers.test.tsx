/**
 * Registry contract and server-render smoke tests for every lab-sys explorer: meta is valid,
 * the default export renders (embedded and standalone) with explanatory text, accessible
 * names, no emoji and no inline styles other than custom properties. Owner: lab-sys.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import type { ExplorerModule } from '../../../src/contracts/explorer';

const modules = import.meta.glob<ExplorerModule>('../../../src/components/explorers/*/index.tsx', { eager: true });

const OURS = ['tcp-handshake', 'tls-handshake', 'dns', 'http-request', 'process-lifecycle', 'race-condition', 'memory-hierarchy', 'isolation-levels', 'query-plan', 'mvcc', 'consistent-hashing', 'token-bucket', 'replication-lag', 'raft', 'estimation-calculator', 'architecture-layers'];
const CATEGORIES = new Set(['systems', 'networking', 'databases', 'architecture', 'distributed']);

function mod(id: string): ExplorerModule {
  const m = modules[`../../../src/components/explorers/${id}/index.tsx`];
  if (!m) throw new Error(`missing explorer ${id}`);
  return m;
}

describe('lab-sys explorers', () => {
  it.each(OURS)('%s has valid meta', (id) => {
    const { meta } = mod(id);
    expect(meta.id).toBe(id);
    expect(meta.owner).toBe('lab-sys');
    expect(CATEGORIES.has(meta.category)).toBe(true);
    expect(meta.title.length).toBeGreaterThan(3);
    expect(meta.summary.length).toBeGreaterThan(30);
    expect(meta.stage).toBeGreaterThanOrEqual(0);
    expect(meta.stage).toBeLessThanOrEqual(9);
  });

  it.each(OURS)('%s renders embedded and standalone', (id) => {
    const { default: C } = mod(id);
    for (const standalone of [false, true]) {
      const html = renderToString(createElement(C, { initial: {}, standalone }));
      expect(html).toContain('class="lsx"');
      expect(html).toMatch(/aria-label="[^"]+"/);
      expect(html).toContain('lsx-lead');
      // no emoji (pictographic code points)
      expect(/\p{Extended_Pictographic}/u.test(html)).toBe(false);
      // inline styles only for custom properties
      for (const m of html.matchAll(/style="([^"]*)"/g)) {
        for (const decl of m[1]!.split(';').filter(Boolean)) expect(decl.trim().startsWith('--')).toBe(true);
      }
      // every button has an accessible name
      for (const b of html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
        const named = /aria-label="[^"]+"/.test(b[1]!) || b[2]!.replace(/<[^>]+>/g, '').trim().length > 0;
        expect(named).toBe(true);
      }
    }
  });

  it('accepts bad initial props without crashing', () => {
    for (const id of OURS) {
      const { default: C } = mod(id);
      expect(() => renderToString(createElement(C, { initial: { scenario: 42, mode: 'nope', step: 'x', preset: null, query: 'bad', style: 7 } }))).not.toThrow();
    }
  });
});
