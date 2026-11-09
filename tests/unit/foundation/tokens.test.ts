import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTokens, STAGE_TOKENS, SEMANTIC_TOKENS } from '../../../src/lib/ui/tokens';
import { contrast, minPairwiseDeltaE, type Deficiency } from '../../../src/lib/ui/color';

const css = readFileSync(new URL('../../../src/styles/tokens.css', import.meta.url), 'utf8');
const themes = parseTokens(css);

describe.each(['light', 'dark'] as const)('%s theme tokens', (name) => {
  const t = themes[name];
  const surfaces = ['bg', 'surface', 'surface-2'];

  it('defines every neutral, semantic and stage token as hex', () => {
    for (const k of ['bg', 'surface', 'surface-2', 'surface-3', 'border', 'fg', 'fg-muted', 'fg-subtle', 'link', 'focus', ...SEMANTIC_TOKENS, ...STAGE_TOKENS]) {
      expect(t[k], k).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('body and secondary text meet WCAG AA (4.5:1) on every surface', () => {
    for (const fg of ['fg', 'fg-muted', 'fg-subtle', 'link']) {
      for (const bg of surfaces) expect(contrast(t[fg]!, t[bg]!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('semantic colors are readable as text on surfaces and on their soft backgrounds', () => {
    for (const k of SEMANTIC_TOKENS) {
      for (const bg of surfaces) expect(contrast(t[k]!, t[bg]!), `${k} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t[k]!, t[`${k}-soft`]!), `${k} on ${k}-soft`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('stage accents are text-safe (4.5:1) on bg, surface and surface-2', () => {
    for (const k of STAGE_TOKENS) for (const bg of surfaces) expect(contrast(t[k]!, t[bg]!), `${k} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it('focus ring is visible (3:1 non-text contrast) on surfaces', () => {
    for (const bg of surfaces) expect(contrast(t.focus!, t[bg]!)).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['none', 20],
    ['protanopia', 9],
    ['deuteranopia', 9],
    ['tritanopia', 9],
  ] as [Deficiency, number][])('stage accents stay distinguishable under %s (min pairwise ΔE ≥ %d)', (kind, min) => {
    const { min: got, pair } = minPairwiseDeltaE(STAGE_TOKENS.map((k) => t[k]!), kind);
    expect(got, `closest pair: stage-${pair[0]} / stage-${pair[1]}`).toBeGreaterThanOrEqual(min);
  });
});
