import { describe, expect, it } from 'vitest';
import { dedent, indent, newline, smartBackspace, toggleComment, type EditState } from '../../../src/components/runners/editor/editing';
import { highlightToHtml, tokenize } from '../../../src/components/runners/editor/highlight';

/** "|" marks the caret, "[" "]" a selection. */
function st(text: string): EditState {
  const start = text.includes('[') ? text.indexOf('[') : text.indexOf('|');
  const clean = text.replace(/[[\]|]/g, '');
  const end = text.includes(']') ? text.indexOf(']') - 1 : start;
  return { value: clean, start, end };
}
function show(s: EditState): string {
  if (s.start === s.end) return s.value.slice(0, s.start) + '|' + s.value.slice(s.start);
  return s.value.slice(0, s.start) + '[' + s.value.slice(s.start, s.end) + ']' + s.value.slice(s.end);
}

describe('editing commands', () => {
  it('Tab inserts spaces to the next indent stop', () => {
    expect(show(indent(st('|x'), 'python'))).toBe('    |x');
    expect(show(indent(st('ab|'), 'python'))).toBe('ab  |');
    expect(show(indent(st('|x'), 'ts'))).toBe('  |x');
  });
  it('Tab / Shift+Tab indent and dedent every selected line', () => {
    expect(show(indent(st('[a\nb]'), 'python'))).toBe('    [a\n    b]');
    expect(show(dedent(st('    [a\n  b]'), 'python'))).toBe('[a\nb]');
    expect(dedent(st('|x'), 'python').value).toBe('x');
  });
  it('Enter keeps indentation, indents after a colon and dedents after return', () => {
    expect(show(newline(st('def f():|'), 'python'))).toBe('def f():\n    |');
    expect(show(newline(st('    x = 1|'), 'python'))).toBe('    x = 1\n    |');
    expect(show(newline(st('    return x|'), 'python'))).toBe('    return x\n|');
    expect(show(newline(st('# note:|'), 'python'))).toBe('# note:\n|');
  });
  it('Enter between brackets opens an indented block', () => {
    expect(show(newline(st('f(|)'), 'ts'))).toBe('f(\n  |\n)');
    expect(show(newline(st('if (x) {|}'), 'ts'))).toBe('if (x) {\n  |\n}');
  });
  it('Backspace in leading spaces removes one indent level', () => {
    expect(show(smartBackspace(st('        |x'), 'python')!)).toBe('    |x');
    expect(show(smartBackspace(st('      |'), 'python')!)).toBe('    |');
    expect(smartBackspace(st('a  |'), 'python')).toBeNull();
  });
  it('toggles line comments at the common indentation', () => {
    expect(toggleComment(st('[x = 1\n    y = 2]'), 'python').value).toBe('# x = 1\n#     y = 2');
    expect(toggleComment(st('[    a\n    b]'), 'python').value).toBe('    # a\n    # b');
    expect(toggleComment(st('[# a\n# b]'), 'python').value).toBe('a\nb');
    expect(toggleComment(st('SELECT 1;|'), 'sql').value).toBe('-- SELECT 1;');
  });
});

describe('highlighter', () => {
  it('classifies Python tokens', () => {
    const kinds = tokenize('def greet(name):\n    return f"hi {name}"  # note\n', 'python').filter((t) => t.kind !== 'plain');
    expect(kinds.map((t) => `${t.kind}:${t.text}`)).toEqual(['kw:def', 'fn:greet', 'kw:return', 'str:f"hi {name}"', 'com:# note']);
  });
  it('handles triple-quoted strings across lines and numbers', () => {
    const t = tokenize('x = """a\nb"""\ny = 1_000.5e3', 'python');
    expect(t.find((k) => k.kind === 'str')?.text).toBe('"""a\nb"""');
    expect(t.find((k) => k.kind === 'num')?.text).toBe('1_000.5e3');
  });
  it('is case-insensitive for SQL keywords and knows functions', () => {
    const t = tokenize("select COUNT(*) from t where name = 'x' -- c", 'sql').filter((k) => k.kind !== 'plain');
    expect(t.map((k) => k.kind)).toEqual(['kw', 'fn', 'kw', 'kw', 'str', 'com']);
  });
  it('escapes HTML and never loses characters', () => {
    const src = 'if (a < b && c > "<d>") { console.log(`x`) }\n';
    const html = highlightToHtml(src, 'ts');
    expect(html).not.toContain('<d>');
    const text = html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    expect(text).toBe(`${src} `);
  });
  it('tokenizes unterminated strings without throwing', () => {
    expect(() => tokenize('x = "abc\nprint(1)', 'python')).not.toThrow();
    expect(tokenize("'abc", 'sql').map((t) => t.text).join('')).toBe("'abc");
  });
});
