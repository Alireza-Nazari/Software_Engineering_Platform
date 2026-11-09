import { describe, expect, it } from 'vitest';
import { parseMeta } from '../../../src/lib/markdown/meta.mjs';
import { remarkRunnableCells } from '../../../src/lib/markdown/remark-runnable-cells.mjs';
import { remarkMermaid } from '../../../src/lib/markdown/remark-mermaid.mjs';
import { remarkLessonTemplate } from '../../../src/lib/markdown/remark-lesson-template.mjs';

const mdx = { path: '/x/content/stages/1-python/basics/demo/index.mdx' };
const code = (lang: string, value: string, meta: string | null = null) => ({ type: 'code', lang, meta, value });
const h2 = (text: string) => ({ type: 'heading', depth: 2, children: [{ type: 'text', value: text }] });
const attrs = (n: { attributes: { name: string; value: unknown }[] }) => Object.fromEntries(n.attributes.map((a) => [a.name, a.value]));

describe('parseMeta', () => {
  it('reads flags, quoted attributes and line ranges', () => {
    const m = parseMeta('run nocheck title="app.py" seed=42 {1,3-5}');
    expect([...m.flags]).toEqual(['run', 'nocheck']);
    expect(m.attrs).toEqual({ title: 'app.py', seed: '42' });
    expect([...m.lines]).toEqual([1, 3, 4, 5]);
  });
  it('handles empty meta', () => {
    expect(parseMeta(null).flags.size).toBe(0);
  });
});

describe('remark-runnable-cells', () => {
  it('turns ```python run + ```output into one RunnableCell with expected', () => {
    const tree = { type: 'root', children: [code('python', 'print(1)', 'run title="a.py"'), code('output', '1')] };
    remarkRunnableCells()(tree, mdx);
    expect(tree.children).toHaveLength(1);
    const n = tree.children[0] as never as { name: string; attributes: { name: string; value: unknown }[] };
    expect(n.name).toBe('RunnableCell');
    expect(attrs(n)).toMatchObject({ lang: 'python', code: 'print(1)', expected: '1', title: 'a.py' });
  });
  it('maps sql and ts aliases, keeps plain fences, records nocheck', () => {
    const tree = { type: 'root', children: [code('typescript', 'let a=1', 'run nocheck'), code('python', 'x = 1')] };
    remarkRunnableCells()(tree, mdx);
    const n = tree.children[0] as never as { attributes: { name: string; value: unknown }[] };
    expect(attrs(n)).toMatchObject({ lang: 'ts', nocheck: null });
    expect((tree.children[1] as { type: string }).type).toBe('code');
  });
  it('ignores plain .md files', () => {
    const tree = { type: 'root', children: [code('python', 'print(1)', 'run')] };
    remarkRunnableCells()(tree, { path: '/x/README.md' });
    expect((tree.children[0] as { type: string }).type).toBe('code');
  });
});

describe('remark-mermaid', () => {
  it('turns ```mermaid into <Mermaid code caption alt>', () => {
    const tree = { type: 'root', children: [code('mermaid', 'flowchart LR\n a-->b', 'caption="Flow" alt="A to B"')] };
    remarkMermaid()(tree, mdx);
    const n = tree.children[0] as never as { name: string; attributes: { name: string; value: unknown }[] };
    expect(n.name).toBe('Mermaid');
    expect(attrs(n)).toEqual({ code: 'flowchart LR\n a-->b', caption: 'Flow', alt: 'A to B' });
  });
});

describe('remark-lesson-template', () => {
  it('inserts <Objectives /> after "Why this matters"', () => {
    const tree = { type: 'root', children: [h2('Why this matters'), { type: 'paragraph', children: [] }, h2('Where it fits')] };
    remarkLessonTemplate()(tree, mdx);
    expect((tree.children[2] as never as { name: string }).name).toBe('Objectives');
  });
  it('inserts at the first H2 when section 1 is missing, once only', () => {
    const tree = { type: 'root', children: [{ type: 'paragraph', children: [] }, h2('Core explanation')] };
    remarkLessonTemplate()(tree, mdx);
    remarkLessonTemplate()(tree, mdx);
    expect(tree.children.filter((c) => (c as { name?: string }).name === 'Objectives')).toHaveLength(1);
    expect((tree.children[1] as never as { name: string }).name).toBe('Objectives');
  });
  it('only touches lesson index.mdx files', () => {
    const tree = { type: 'root', children: [h2('Why this matters')] };
    remarkLessonTemplate()(tree, { path: '/x/content/stages/1-python/stage.mdx' });
    expect(tree.children).toHaveLength(1);
  });
});
