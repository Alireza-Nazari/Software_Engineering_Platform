/**
 * Disjoint-set union (union-find) with optional path compression and union by rank.
 * Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export interface DSU {
  parent: number[];
  rank: number[];
  compress: boolean;
  byRank: boolean;
  /** Total parent-pointer hops made by every find so far (the cost the optimizations cut). */
  hops: number;
}

export const DSU_MAX = 16;

export function createDSU(n = 10, compress = true, byRank = true): DSU {
  const k = Math.max(2, Math.min(DSU_MAX, n));
  return { parent: Array.from({ length: k }, (_, i) => i), rank: Array.from({ length: k }, () => 0), compress, byRank, hops: 0 };
}

export function rootOf(d: DSU, x: number): number {
  let r = x;
  while (d.parent[r] !== r) r = d.parent[r]!;
  return r;
}

export function sets(d: DSU): number[][] {
  const by = new Map<number, number[]>();
  d.parent.forEach((_, i) => {
    const r = rootOf(d, i);
    by.set(r, [...(by.get(r) ?? []), i]);
  });
  return [...by.values()];
}

/** Find with recorded steps. Mutates s (compression). Returns the root. */
function findSteps(s: DSU, rec: Recorder<DSU>, x: number, extra: Record<string, Mark> = {}): number {
  const path: number[] = [x];
  let c = x;
  rec.add(`find(${x}): follow parent pointers until a node is its own parent.`, { marks: { ...extra, [x]: 'active' } });
  while (s.parent[c] !== c) {
    c = s.parent[c]!;
    s.hops++;
    path.push(c);
    rec.add(`parent → ${c}${s.parent[c] === c ? ` (${c} is its own parent: the root)` : ''}.`, { marks: { ...extra, ...Object.fromEntries(path.slice(0, -1).map((p) => [p, 'path' as Mark])), [c]: 'active' } });
  }
  const root = c;
  if (s.compress && path.length > 2) {
    for (const p of path.slice(0, -2)) s.parent[p] = root;
    rec.add(`Path compression: point ${path.slice(0, -2).join(', ')} directly at root ${root}.`, {
      detail: 'Later finds on these nodes take one hop. Combined with union by rank, the amortized cost per operation is O(α(n)): at most 4 for any realistic n.',
      tone: 'info',
      marks: { ...extra, [root]: 'found', ...Object.fromEntries(path.slice(0, -2).map((p) => [p, 'new' as Mark])) },
    });
  } else {
    rec.add(`Root of ${x} is ${root}${path.length > 1 ? ` (${path.length - 1} hop${path.length > 2 ? 's' : ''})` : ''}.`, { marks: { ...extra, [root]: 'found' } });
  }
  return root;
}

export function find(src: DSU, x: number): Op<DSU> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  findSteps(s, rec, x);
  return rec.op(`find ${x}`);
}

export function union(src: DSU, a: number, b: number): Op<DSU> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const ra = findSteps(s, rec, a);
  const rb = findSteps(s, rec, b, { [ra]: 'found' });
  if (ra === rb) {
    rec.add(`${a} and ${b} already share root ${ra}: they are in the same set. Nothing to do.`, { tone: 'info', marks: { [ra]: 'found' } });
    return rec.op(`union ${a} ${b}`);
  }
  let child = rb;
  let par = ra;
  if (s.byRank) {
    if (s.rank[ra]! < s.rank[rb]!) {
      child = ra;
      par = rb;
    }
    rec.add(`Union by rank: rank(${ra}) = ${s.rank[ra]}, rank(${rb}) = ${s.rank[rb]}. Hang the shorter tree (${child}) under the taller (${par}).`, {
      detail: 'Attaching the smaller-rank root below the larger keeps trees O(log n) tall even without compression.',
      marks: { [par]: 'found', [child]: 'compare' },
    });
  } else {
    rec.add(`Naive union: make ${child} a child of ${par}, whatever their heights.`, { detail: 'Without union by rank a sequence of unions can build a chain, and find degrades to O(n).', marks: { [par]: 'found', [child]: 'compare' } });
  }
  s.parent[child] = par;
  if (s.byRank && s.rank[child] === s.rank[par]) {
    s.rank[par]!++;
    rec.add(`Both ranks were equal, so rank(${par}) grows to ${s.rank[par]}. ${a} and ${b} are now connected.`, { tone: 'success', marks: { [par]: 'found', [child]: 'new' } });
  } else {
    rec.add(`parent[${child}] = ${par}. ${a} and ${b} are now in the same set.`, { tone: 'success', marks: { [par]: 'found', [child]: 'new' } });
  }
  return rec.op(`union ${a} ${b}`);
}

export function connected(src: DSU, a: number, b: number): Op<DSU> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const ra = findSteps(s, rec, a);
  const rb = findSteps(s, rec, b, { [ra]: 'found' });
  rec.add(ra === rb ? `Same root (${ra}): ${a} and ${b} are connected.` : `Different roots (${ra} and ${rb}): ${a} and ${b} are in different sets.`, { tone: ra === rb ? 'success' : 'danger', marks: { [ra]: 'found', [rb]: ra === rb ? 'found' : 'removed' } });
  return rec.op(`connected ${a} ${b}`);
}
