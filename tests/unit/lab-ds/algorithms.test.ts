import { describe, expect, it } from 'vitest';
import { finalState, randomInts } from '../../../src/lib/lab/trace';
import { ALGO_INFO, isSorted, sortTrace, type SortAlgo } from '../../../src/lib/lab/sorting';
import { binarySearch, bisectLeft, bisectRight, linearComparisons } from '../../../src/lib/lab/binary-search';
import * as G from '../../../src/lib/lab/graph';
import { CURVES, CURVE_BY_ID, doublingWalk, formatCount, formatTime } from '../../../src/lib/lab/big-o';
import * as B from '../../../src/lib/lab/binary';
import { defaultSteps, toOp, validateSteps, DEFAULT_CODE } from '../../../src/lib/lab/stepper';
import { circleLayout, layoutBinary, layoutForest, trim } from '../../../src/lib/lab/svg';
import { groupByCategory, haystack, matches, matchesQuery, parseFilter, serializeFilter } from '../../../src/lib/lab/gallery';
import type { ExplorerMeta } from '../../../src/contracts/explorer';

describe('sorting traces', () => {
  const algos = Object.keys(ALGO_INFO) as SortAlgo[];
  for (const algo of algos) {
    it(`${algo} sorts random, reversed, sorted and duplicate-heavy input`, () => {
      for (const input of [randomInts(12, 0, 99, 3), [9, 8, 7, 6, 5, 4, 3, 2, 1], [1, 2, 3, 4, 5], [3, 1, 3, 1, 2, 2], [7], []]) {
        const op = sortTrace(algo, input);
        const end = finalState(op);
        expect(end.a).toEqual([...input].sort((a, b) => a - b));
        expect(isSorted(end.a)).toBe(true);
        for (const f of op.frames) {
          expect(f.title.length).toBeGreaterThan(3);
          if (f.line !== undefined) expect(f.line).toBeLessThanOrEqual(ALGO_INFO[algo].code.length);
        }
      }
    });
  }
  it('counts work the way the theory predicts', () => {
    const sorted = Array.from({ length: 10 }, (_, i) => i);
    expect(finalState(sortTrace('bubble', sorted)).comparisons).toBe(9); // early exit
    expect(finalState(sortTrace('insertion', sorted)).comparisons).toBe(9);
    expect(finalState(sortTrace('selection', sorted)).comparisons).toBe(45); // always n(n-1)/2
  });
});

describe('binary search', () => {
  const a = [2, 5, 8, 12, 16, 23, 38, 38, 56, 72, 91];
  it('agrees with bisect semantics', () => {
    for (let t = 0; t < 100; t++) {
      const lower = finalState(binarySearch(a, t, 'lower'));
      const upper = finalState(binarySearch(a, t, 'upper'));
      expect(lower.result).toBe(bisectLeft(a, t));
      expect(upper.result).toBe(bisectRight(a, t));
      const exact = finalState(binarySearch(a, t, 'exact'));
      if (a.includes(t)) expect(a[exact.result!]).toBe(t);
      else expect(exact.result).toBeNull();
      expect(exact.comparisons).toBeLessThanOrEqual(Math.floor(Math.log2(a.length)) + 1);
    }
    expect(bisectRight(a, 38) - bisectLeft(a, 38)).toBe(2);
    expect(linearComparisons(a, 91, 'exact')).toBe(11);
  });
});

describe('graph', () => {
  const sample = () =>
    G.createGraph(
      ['A', 'B', 'C', 'D', 'E'],
      [
        ['A', 'B', 4],
        ['A', 'C', 1],
        ['C', 'B', 2],
        ['B', 'D', 5],
        ['C', 'D', 8],
        ['D', 'E', 3],
      ],
      false,
      true,
    );
  it('BFS gives fewest-edge distances and DFS visits everything reachable once', () => {
    const b = finalState(G.bfs(sample(), 'A'));
    expect(b.dist).toEqual({ A: 0, B: 1, C: 1, D: 2, E: 3 });
    expect(b.order).toEqual(['A', 'B', 'C', 'D', 'E']);
    const d = finalState(G.dfs(sample(), 'A'));
    expect(new Set(d.order).size).toBe(5);
    expect(d.order[0]).toBe('A');
    expect(d.order).toEqual(['A', 'B', 'C', 'D', 'E']);
  });
  it('Dijkstra matches brute-force shortest paths', () => {
    const g = sample();
    const dj = finalState(G.dijkstra(g, 'A'));
    expect(dj.dist).toEqual({ A: 0, B: 3, C: 1, D: 8, E: 11 });
    // Bellman-Ford as an independent check
    const dist: Record<string, number> = Object.fromEntries(g.vertices.map((v) => [v, Infinity]));
    dist.A = 0;
    for (let i = 0; i < g.vertices.length; i++)
      for (const e of g.edges) {
        if (dist[e.u]! + e.w < dist[e.v]!) dist[e.v] = dist[e.u]! + e.w;
        if (dist[e.v]! + e.w < dist[e.u]!) dist[e.u] = dist[e.v]! + e.w;
      }
    expect(dj.dist).toEqual(dist);
  });
  it('edits vertices and edges', () => {
    let g = sample();
    g = finalState(G.addVertex(g));
    expect(g.vertices).toContain('F');
    expect(g.pos.F).toBeDefined();
    g = finalState(G.addEdge(g, 'E', 'F', 2));
    expect(G.neighbours(g, 'F').map((n) => n.v)).toEqual(['E']);
    g = finalState(G.removeVertex(g, 'E'));
    expect(g.edges.some((e) => e.u === 'E' || e.v === 'E')).toBe(false);
    g = finalState(G.removeEdge(g, 'A', 'B'));
    expect(G.neighbours(g, 'A').map((n) => n.v)).toEqual(['C']);
    const directed = G.createGraph(['A', 'B'], [['A', 'B']], true);
    expect(G.neighbours(directed, 'B')).toEqual([]);
  });
});

describe('big-o', () => {
  it('computes growth in log space and formats it', () => {
    expect(CURVE_BY_ID.n2.log10(1000)).toBeCloseTo(6);
    expect(CURVE_BY_ID.exp.log10(10)).toBeCloseTo(Math.log10(1024));
    expect(CURVE_BY_ID.fact.log10(5)).toBeCloseTo(Math.log10(120));
    expect(formatCount(Math.log10(1024))).toBe('1,024');
    expect(formatCount(15)).toBe('1.0 × 10¹⁵');
    expect(formatTime(8)).toBe('1.0 s');
    expect(formatTime(CURVE_BY_ID.exp.log10(64))).toMatch(/years/);
    const walk = doublingWalk({ n: 1, maxN: 64, enabled: ['n', 'n2'], scale: 'linear' });
    expect(walk.frames.map((f) => f.state.n)).toEqual([1, 2, 4, 8, 16, 32, 64]);
    expect(CURVES.length).toBe(8);
  });
});

describe('number representation', () => {
  it('converts and interprets bits', () => {
    expect(B.bitsOf(-6, 8).join('')).toBe('11111010');
    expect(B.unsignedOf(B.bitsOf(-6, 8))).toBe(250);
    expect(B.signedOf(B.bitsOf(-6, 8))).toBe(-6);
    expect(B.toBase(255, 16, 8)).toBe('FF');
    expect(B.toBase(5, 2, 8)).toBe('00000101');
    expect(B.parseIn('0xff', 10).value).toBe(255);
    expect(B.parseIn('1012', 2).error).toBeDefined();
    expect(B.range(8, true)).toEqual([-128, 127]);
    expect(B.fits(128, 8, true)).toBe(false);
  });
  it('traces division and negation correctly', () => {
    const div = B.divisionTrace(13, 8, false);
    expect(finalState(div).bits.join('')).toBe('00001101');
    expect(finalState(div).remainders).toEqual([1, 0, 1, 1]);
    const neg = B.negateTrace(B.intState(6, 8, true));
    expect(B.signedOf(finalState(neg).bits)).toBe(-6);
    const min = B.negateTrace(B.intState(-128, 8, true));
    expect(B.signedOf(finalState(min).bits)).toBe(-128);
  });
  it('splits float32 into IEEE 754 fields', () => {
    const one = B.float32Parts(1);
    expect(one.sign).toBe(0);
    expect(one.exponent).toBe(127);
    expect(one.mantissa).toBe(0);
    const p = B.float32Parts(0.1);
    expect(p.stored).not.toBe(0.1);
    expect(p.stored).toBeCloseTo(0.1, 7);
    expect(B.float32Parts(-2.5).sign).toBe(1);
    expect(B.float32Parts(Infinity).kind).toBe('infinity');
    expect(B.float32Parts(NaN).kind).toBe('nan');
    expect(B.float32Parts(1e-40).kind).toBe('subnormal');
    expect(B.float32FromBits(B.float32Parts(-2.5).bits)).toBe(-2.5);
  });
});

describe('stepper', () => {
  it('builds a consistent default trace and validates author steps', () => {
    const steps = defaultSteps([3, 9, 4, 12, 7]);
    const op = toOp(steps);
    expect(op.frames.at(-1)!.state.output).toBe('12');
    for (const f of op.frames) if (f.line) expect(f.line).toBeLessThanOrEqual(DEFAULT_CODE.length);
    expect(op.frames[2]!.state.changed).toContain('i');
    expect(validateSteps([{ title: 'ok' }]).error).toBeUndefined();
    expect(validateSteps([{ nope: 1 }]).error).toMatch(/title/);
    expect(validateSteps([]).error).toBeDefined();
  });
});

describe('layout helpers', () => {
  it('binary layout keeps in-order x and depth y', () => {
    const tree: Record<number, [number | null, number | null]> = { 1: [2, 3], 2: [null, 4], 3: [null, null], 4: [null, null] };
    const { pos, width, depth } = layoutBinary<number>(1, (k) => tree[k]![0], (k) => tree[k]![1]);
    expect(width).toBe(4);
    expect(depth).toBe(3);
    expect(pos.get(2)!.x).toBeLessThan(pos.get(4)!.x);
    expect(pos.get(4)!.x).toBeLessThan(pos.get(1)!.x);
  });
  it('forest layout centres parents over children', () => {
    const kids: Record<string, string[]> = { r: ['a', 'b'], a: [], b: [], s: [] };
    const { pos } = layoutForest(['r', 's'], (k) => kids[k]!);
    expect(pos.get('r')!.x).toBe((pos.get('a')!.x + pos.get('b')!.x) / 2);
    expect(pos.get('s')!.x).toBeGreaterThan(pos.get('b')!.x);
  });
  it('circle layout and trimming', () => {
    const pts = circleLayout(4, 0, 0, 10);
    expect(pts[0]!.y).toBeCloseTo(-10);
    const [p, q] = trim({ x: 0, y: 0 }, { x: 10, y: 0 }, 2, 3);
    expect(p.x).toBeCloseTo(2);
    expect(q.x).toBeCloseTo(7);
  });
});

describe('gallery filtering', () => {
  const m = (id: string, category: ExplorerMeta['category'], tags: string[] = []): ExplorerMeta => ({ id, title: id.replace(/-/g, ' '), summary: `about ${id}`, category, stage: 2, tags, owner: 'lab-ds' });
  const all = [m('heap', 'data-structures', ['priority queue']), m('graph', 'algorithms', ['BFS', 'Dijkstra']), m('binary', 'systems', ["two's complement"])];
  it('matches words by prefix across title, tags and category', () => {
    expect(matchesQuery(haystack(all[1]!), 'dijk')).toBe(true);
    expect(matchesQuery(haystack(all[0]!), 'priority que')).toBe(true);
    expect(matchesQuery(haystack(all[0]!), 'trie')).toBe(false);
    expect(matches(all[2]!, { q: 'two', category: 'all' })).toBe(true);
    expect(matches(all[2]!, { q: '', category: 'algorithms' })).toBe(false);
  });
  it('groups in canonical category order and round-trips the URL', () => {
    expect(groupByCategory(all).map((g) => g.category)).toEqual(['data-structures', 'algorithms', 'systems']);
    const f = parseFilter('?category=algorithms&q=bfs');
    expect(f).toEqual({ q: 'bfs', category: 'algorithms' });
    expect(serializeFilter(f)).toBe('?category=algorithms&q=bfs');
    expect(parseFilter('?category=nope').category).toBe('all');
    expect(serializeFilter({ q: ' ', category: 'all' })).toBe('');
  });
});
