import assert from 'node:assert/strict';
import { compile } from '@mdx-js/mdx';

export async function verifyFigures(mdx: string, dom: any) {
  await compile(mdx.replace(/^---\n[\s\S]*?\n---\n/, ''));
  const figures = [...mdx.matchAll(/<Figure\b[\s\S]*?<\/Figure>/g)].map(m => m[0]);
  assert.equal(figures.length, 8);
  for (const figure of figures) {
    assert.match(figure, /caption="[^"]+"/);
    assert.match(figure, /alt="[^"]+"/);
    assert.match(figure, /<Fragment slot="guide">/);
    for (const label of ['Components', 'How information moves', 'What each step means', 'Why it is drawn this way', 'Simplification']) {
      assert.ok(figure.includes(`**${label}.**`), `Missing ${label} guide`);
    }
  }
  const mermaid = (await import('mermaid')).default;
  const diagrams = [...mdx.matchAll(/^```mermaid[^\n]*\n([\s\S]*?)^```/gm)];
  assert.equal(diagrams.length, 4);
  for (const diagram of diagrams) await mermaid.parse(diagram[1]);
  assert.match(diagrams[2][1], /R->>R: Compare rows and onPick: props equal, skip ProductList/);
  assert.doesNotMatch(diagrams[2][1], /L-->>R/);
  const svgs = [...mdx.matchAll(/<svg[\s\S]*?<\/svg>/g)].map(m => m[0]);
  assert.equal(svgs.length, 4);
  for (const [i, [offset, first, start, end]] of [
    [0, 0, 0, 4], [33, 0, 0, 6], [3104, 94, 96, 100],
  ].entries()) {
    const document = new dom.DOMParser().parseFromString(svgs[i], 'image/svg+xml');
    assert.equal(document.querySelector('parsererror'), null);
    const viewport = document.querySelector('rect[stroke-width="3"]')!;
    assert.equal(Number(viewport.getAttribute('height')), 96);
    assert.equal(Number(viewport.getAttribute('y')), 70 + offset - first * 32);
    assert.ok(document.documentElement.textContent.includes(`[${start},${end})`));
    assert.ok(document.querySelector('pattern'));
    assert.match(document.documentElement.textContent, /overscan/);
    const visible = Array.from(document.querySelectorAll('text')).map((node: any) => node.textContent)
      .filter((text: string) => /row \d+: visible/.test(text)).map((text: string) => Number(text.match(/\d+/)![0]));
    const expected = Array.from({ length: 100 }, (_, row) => row)
      .filter(row => row * 32 < offset + 96 && (row + 1) * 32 > offset);
    assert.deepEqual(visible, expected);
    assert.equal(start, Math.max(0, Math.floor(offset / 32) - 1));
    assert.equal(end, Math.min(100, Math.ceil((offset + 96) / 32) + 1));
  }
  assert.match(svgs[3], /schematic, not a screenshot/i);
  assert.doesNotMatch(mdx, /RUN-OUTSIDE|Chrome (?:cannot launch|aborted)|sandbox/);
  console.log('MDX compiles; four Mermaid diagrams parse; eight guides and three SVG row windows pass');
}
