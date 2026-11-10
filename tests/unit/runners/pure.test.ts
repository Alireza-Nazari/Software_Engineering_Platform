import { describe, expect, it } from 'vitest';
import { describeFirstDifference, diffOutput, normalizeOutput, outputsMatch } from '../../../src/lib/runners/compare';
import { explainJsError, explainPythonError, explainSqlError } from '../../../src/lib/runners/errors';
import { formatSqlResults, formatSqlTable, formatSqlValue } from '../../../src/lib/runners/sqlformat';
import { formatLogArgs, inspect } from '../../../src/lib/runners/inspect';
import { decodeSnippet, encodeSnippet, fileNameFor, langOfFile } from '../../../src/lib/runners/share';
import { seedsBaseFrom, siteBaseFrom } from '../../../src/lib/runners/paths';

describe('compare', () => {
  it('ignores trailing whitespace, CRLF and trailing blank lines only', () => {
    expect(outputsMatch('a\nb\n', 'a  \r\nb\n\n\n')).toBe(true);
    expect(outputsMatch(' a', 'a')).toBe(false);
    expect(outputsMatch('a\n\nb', 'a\nb')).toBe(false);
    expect(normalizeOutput('\n\nx\t\n')).toBe('x');
  });

  it('diffs line by line with missing / extra lines', () => {
    const d = diffOutput('1\n2\n3', '1\n3\n4');
    expect(d.map((l) => `${l.kind}:${l.text}`)).toEqual(['same:1', 'missing:2', 'same:3', 'extra:4']);
    expect(diffOutput('', 'x')).toEqual([{ kind: 'extra', text: 'x', actualLine: 1 }]);
  });

  it('describes the first difference', () => {
    expect(describeFirstDifference('a\nb', 'a\nc')).toBe('Line 2: expected `b`, got `c`');
    expect(describeFirstDifference('a', 'a\nz')).toBe('Line 2: extra output `z`');
    expect(describeFirstDifference('a', 'a')).toBeNull();
  });
});

describe('error hints', () => {
  it('explains common Python errors with the name involved', () => {
    expect(explainPythonError('NameError', "name 'pritn' is not defined")?.title).toContain('pritn');
    expect(explainPythonError('TypeError', "'NoneType' object is not subscriptable")?.hint).toMatch(/indexing/);
    expect(explainPythonError('SyntaxError', "'(' was never closed")?.hint).toMatch(/never closed/);
    expect(explainPythonError('ModuleNotFoundError', "No module named 'numpy'")?.hint).toMatch(/standard library/);
    expect(explainPythonError('MadeUpError', 'x')).toBeNull();
  });
  it('explains SQLite and JavaScript errors', () => {
    expect(explainSqlError('no such table: users')?.title).toContain('users');
    expect(explainSqlError('near "FORM": syntax error')?.title).toContain('FORM');
    expect(explainSqlError('something else')).toBeNull();
    expect(explainJsError('Uncaught ReferenceError: foo is not defined')?.title).toMatch(/name/);
  });
});

describe('sql formatting', () => {
  it('formats values like the browser and verify-code', () => {
    expect(formatSqlValue(null)).toBe('NULL');
    expect(formatSqlValue(3)).toBe('3');
    expect(formatSqlValue(2.5)).toBe('2.5');
    expect(formatSqlValue(new Uint8Array([10, 255]))).toBe("x'0aff'");
  });
  it('pads columns and separates result sets with a blank line', () => {
    const t = formatSqlTable(['id', 'name'], [
      [1, 'Ada'],
      [10, null],
    ]);
    expect(t).toBe('id | name\n---+-----\n1  | Ada\n10 | NULL');
    expect(formatSqlResults([{ columns: ['a'], values: [[1]] }, { columns: ['b'], values: [] }])).toBe('a\n-\n1\n\nb\n-');
  });
});

describe('inspect (Node-like console output)', () => {
  it('formats primitives, arrays, objects and collections', () => {
    expect(inspect('top')).toBe('top');
    expect(inspect(['a', 1, null, undefined])).toBe("[ 'a', 1, null, undefined ]");
    expect(inspect({ a: 1, 'b-c': [true] })).toBe("{ a: 1, 'b-c': [ true ] }");
    expect(inspect([])).toBe('[]');
    expect(inspect({})).toBe('{}');
    expect(inspect(new Map([['k', 1]]))).toBe("Map(1) { 'k' => 1 }");
    expect(inspect(new Set([1, 2]))).toBe('Set(2) { 1, 2 }');
    expect(inspect(function named() {})).toBe('[Function: named]');
    expect(inspect(-0)).toBe('-0');
    expect(inspect(10n)).toBe('10n');
    class Point {
      constructor(
        public x = 1,
        public y = 2,
      ) {}
    }
    expect(inspect(new Point())).toBe('Point { x: 1, y: 2 }');
  });
  it('limits depth and detects cycles', () => {
    expect(inspect({ a: { b: { c: { d: 1 } } } })).toBe('{ a: { b: { c: [Object] } } }');
    const o: Record<string, unknown> = { name: 'loop' };
    o.self = o;
    expect(inspect(o)).toBe("{ name: 'loop', self: [Circular] }");
  });
  it('breaks long collections over several lines', () => {
    const s = inspect({ alpha: 'a'.repeat(30), beta: 'b'.repeat(30), gamma: 3 });
    expect(s.split('\n')).toHaveLength(5);
  });
  it('supports printf-style format strings', () => {
    expect(formatLogArgs(['%s has %d items (%i%%)', 'cart', 3, 42.9])).toBe('cart has 3 items (42%)');
    expect(formatLogArgs(['x', { a: 1 }])).toBe('x { a: 1 }');
  });
});

describe('share / file names / paths', () => {
  it('round-trips a snippet through the URL fragment (unicode safe)', () => {
    const hash = `#${encodeSnippet({ lang: 'python', code: 'print("héllo ✓")\n', name: 'a.py', from: 's1/basics/x' })}`;
    expect(hash.slice('#open='.length)).not.toMatch(/[+/=]/);
    expect(decodeSnippet(hash)).toEqual({ lang: 'python', code: 'print("héllo ✓")\n', name: 'a.py', setup: undefined, from: 's1/basics/x' });
    expect(decodeSnippet('#open=!!!')).toBeNull();
    expect(decodeSnippet('#nothing')).toBeNull();
  });
  it('derives safe file names', () => {
    expect(fileNameFor('two_names.py', 'python')).toBe('two_names.py');
    expect(fileNameFor('Aliasing demo', 'python')).toBe('aliasing_demo.py');
    expect(fileNameFor(undefined, 'sql')).toBe('query.sql');
    expect(fileNameFor('app.py', 'ts')).toBe('app.ts');
    expect(langOfFile('x.mjs')).toBe('ts');
    expect(langOfFile('x.txt')).toBeNull();
  });
  it('derives seeds and site base from the runtime base', () => {
    expect(seedsBaseFrom('/runtimes/')).toBe('/seeds/');
    expect(seedsBaseFrom('/academy/runtimes/')).toBe('/academy/seeds/');
    expect(siteBaseFrom('./runtimes/')).toBe('./');
  });
});
