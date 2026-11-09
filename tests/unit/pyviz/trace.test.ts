/**
 * Runs the real tracer in Pyodide (Node build of the same runtime the browser uses) and checks
 * the semantics the visualizer teaches: binding, aliasing, mutation, calls, recursion,
 * generators, closures, exceptions, classes. Owner: pyviz.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPyodide } from 'pyodide';
import { traceProgram, type PyRuntime } from '../../../src/lib/pyviz/trace';
import { buildSteps } from '../../../src/lib/pyviz/model';
import type { RawTrace } from '../../../src/lib/pyviz/types';

let py: PyRuntime;
beforeAll(async () => {
  py = (await loadPyodide()) as unknown as PyRuntime;
}, 60_000);

const trace = (code: string, opts = {}) => traceProgram(py, code, opts);
const last = (t: RawTrace) => t.steps[t.steps.length - 1];
const localsOf = (t: RawTrace, i: number, frame = -1) => {
  const s = t.steps[i < 0 ? t.steps.length + i : i];
  const f = s.stack[frame < 0 ? s.stack.length + frame : frame];
  return Object.fromEntries(f.locals.map((l) => [l[0], l[1]]));
};

describe('tracer (Pyodide)', () => {
  it('aliasing: two names, one list object; a mutation is visible through both', async () => {
    const t = await trace('a = [1, 2]\nb = a\nb.append(3)\nprint(a)\n');
    expect(t.error).toBeNull();
    expect(t.stdout).toBe('[1, 2, 3]\n');
    const g = localsOf(t, -1);
    expect(g.a).toEqual(g.b);
    expect(g.a[0]).toBe('r');
    const obj = last(t).heap[(g.a as ['r', string])[1]];
    expect(obj).toMatchObject({ k: 'seq', t: 'list', items: [['p', 'int', '1'], ['p', 'int', '2'], ['p', 'int', '3']] });
  });

  it('rebinding moves the name; the old object loses its last reference', async () => {
    const t = await trace('a = [1]\na = [2]\nx = 0\n');
    const steps = buildSteps(t);
    const s = steps.find((v) => v.line === 3)!;
    expect(s.diagram.objects.some((o) => o.state === 'garbage')).toBe(true);
    expect(s.summary.join(' ')).toMatch(/now refers to list #\d+/);
    expect(s.summary.join(' ')).toMatch(/no references left/);
  });

  it('objects mode draws ints as heap objects (and small ints are shared)', async () => {
    const t = await trace('x = 5\ny = 5\n', { objects: true });
    const g = localsOf(t, -1);
    expect(g.x[0]).toBe('r');
    expect(g.x).toEqual(g.y);
  });

  it('calls and recursion: frames stack up, return values are recorded', async () => {
    const t = await trace('def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\nr = fact(3)\n');
    expect(Math.max(...t.steps.map((s) => s.stack.length))).toBe(4);
    const rets = t.steps.filter((s) => s.ev === 'return' && s.stack.length > 1).map((s) => s.stack[s.stack.length - 1].ret);
    expect(rets).toEqual([['p', 'int', '1'], ['p', 'int', '2'], ['p', 'int', '6']]);
    expect(localsOf(t, -1).r).toEqual(['p', 'int', '6']);
    const ids = new Set(t.steps.filter((s) => s.stack.length === 4).map((s) => s.stack.map((f) => f.id).join()));
    expect(ids.size).toBe(1);
  });

  it('generators: yield suspends, the next call resumes the same frame', async () => {
    const t = await trace('def gen():\n    yield 1\n    yield 2\ng = gen()\na = next(g)\nb = next(g)\n');
    const evs = t.steps.map((s) => s.ev);
    expect(evs.filter((e) => e === 'yield')).toHaveLength(2);
    expect(evs).toContain('resume');
    const gid = (localsOf(t, -1).g as ['r', string])[1];
    expect(last(t).heap[gid]).toMatchObject({ k: 'gen', state: 'suspended' });
    const genFrames = new Set(t.steps.flatMap((s) => s.stack.filter((f) => f.gen).map((f) => f.id)));
    expect(genFrames.size).toBe(1);
  });

  it('closures: the inner function carries its cell; the free name is marked', async () => {
    const t = await trace('def counter():\n    n = 0\n    def inc():\n        nonlocal n\n        n += 1\n        return n\n    return inc\nc = counter()\nc()\nc()\n');
    const fid = (localsOf(t, -1).c as ['r', string])[1];
    expect(last(t).heap[fid]).toMatchObject({ k: 'func', cells: [['n', ['p', 'int', '2']]] });
    const inner = t.steps.find((s) => s.stack.length === 2 && s.stack[1].name === 'inc' && s.ev === 'line')!;
    expect(inner.stack[1].locals.find((l) => l[0] === 'n')?.[2]).toBe('free');
  });

  it('exceptions: propagation through frames and the uncaught error', async () => {
    const t = await trace('def f():\n    raise ValueError("bad")\ndef g():\n    f()\ng()\n');
    const exc = t.steps.filter((s) => s.ev === 'exception');
    expect(exc.map((s) => s.stack[s.stack.length - 1].name)).toEqual(['f', 'g', '<module>']);
    expect(exc[0].exc).toEqual({ type: 'ValueError', msg: 'bad' });
    expect(t.error).toMatchObject({ type: 'ValueError', msg: 'bad', line: 2 });
  });

  it('classes and instances: attributes, methods and bases', async () => {
    const t = await trace('class A:\n    k = 1\n    def __init__(self, x):\n        self.x = x\nclass B(A):\n    pass\nb = B([1])\n');
    const h = last(t).heap;
    const g = localsOf(t, -1);
    expect(h[(g.B as ['r', string])[1]]).toMatchObject({ k: 'class', name: 'B', bases: ['A'], mro: ['B', 'A', 'object'] });
    const inst = h[(g.b as ['r', string])[1]];
    expect(inst).toMatchObject({ k: 'inst', t: 'B' });
    const a = h[(g.A as ['r', string])[1]];
    expect(a.k === 'class' && a.attrs.map((x) => x[0])).toEqual(['k', '__init__']);
    expect(t.steps.some((s) => s.stack.some((f) => f.cls))).toBe(true);
  });

  it('iterators: the iterator object shows its target and position', async () => {
    const t = await trace('xs = [10, 20]\nit = iter(xs)\nnext(it)\nz = 0\n');
    const g = localsOf(t, -1);
    expect(last(t).heap[(g.it as ['r', string])[1]]).toMatchObject({ k: 'iter', target: g.xs, index: 1 });
  });

  it('cycles terminate and dict entries are recorded', async () => {
    const t = await trace('a = []\na.append(a)\nd = {"k": a}\n');
    const g = localsOf(t, -1);
    const id = (g.a as ['r', string])[1];
    expect(last(t).heap[id]).toMatchObject({ k: 'seq', items: [['r', id]] });
    expect(last(t).heap[(g.d as ['r', string])[1]]).toMatchObject({ k: 'dict', entries: [[['p', 'str', "'k'"], ['r', id]]] });
  });

  it('stops infinite loops at the step limit and reports syntax errors', async () => {
    const t = await trace('while True:\n    pass\n', { maxSteps: 50 });
    expect(t.truncated).toBe(true);
    expect(t.steps).toHaveLength(50);
    const s = await trace('x = (\n');
    expect(s.steps).toHaveLength(0);
    expect(s.error?.type).toBe('SyntaxError');
  });

  it('input() fails with a helpful message instead of blocking', async () => {
    const t = await trace('name = input()\n');
    expect(t.error?.msg).toMatch(/input\(\) is not available/);
  });

  it('is repeatable in one interpreter (no state leaks between runs)', async () => {
    await trace('leak = 1\n');
    const t = await trace('x = 1\n');
    expect(Object.keys(localsOf(t, -1))).toEqual(['x']);
  });
});

describe('lab examples', async () => {
  const { VIZ_EXAMPLES } = await import('../../../src/lib/pyviz/examples');
  it.each(VIZ_EXAMPLES.map((e) => [e.id, e] as const))('%s runs to completion without errors', async (_id, ex) => {
    const t = await trace(ex.code, { objects: ex.objects });
    expect(t.error).toBeNull();
    expect(t.truncated).toBe(false);
    expect(t.steps.length).toBeGreaterThan(3);
    expect(t.steps.length).toBeLessThan(200);
    const steps = buildSteps(t);
    expect(steps.every((s) => s.summary.length > 0)).toBe(true);
  });
});
