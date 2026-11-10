/**
 * Growth functions for the Big-O plotter. Values are computed as log10 so 2^n and n! never
 * overflow, and formatted for people. Pure. Owner: lab-ds.
 */
import type { Frame, Op } from './trace';

export type CurveId = 'c1' | 'log' | 'n' | 'nlogn' | 'n2' | 'n3' | 'exp' | 'fact';

export interface Curve {
  id: CurveId;
  label: string;
  /** Python-flavoured example of an operation with this cost. */
  example: string;
  /** log10 of the number of basic steps for input size n (n ≥ 1). */
  log10: (n: number) => number;
  /** Stage token used as the categorical color (validated for color-vision distinctness). */
  color: number;
  dash?: string;
}

function log10Factorial(n: number): number {
  let s = 0;
  for (let k = 2; k <= n; k++) s += Math.log10(k);
  return s;
}

export const CURVES: Curve[] = [
  { id: 'c1', label: 'O(1)', example: 'd[key], a[i], len(a)', log10: () => 0, color: 9, dash: '2 4' },
  { id: 'log', label: 'O(log n)', example: 'binary search, bisect, heap push', log10: (n) => Math.log10(Math.max(1, Math.log2(Math.max(2, n)))), color: 0 },
  { id: 'n', label: 'O(n)', example: 'x in a_list, sum(a), one loop', log10: (n) => Math.log10(n), color: 1 },
  { id: 'nlogn', label: 'O(n log n)', example: 'sorted(a), merge sort, heapq n pushes', log10: (n) => Math.log10(n * Math.max(1, Math.log2(Math.max(2, n)))), color: 4, dash: '6 3' },
  { id: 'n2', label: 'O(n²)', example: 'nested loops over a, bubble sort', log10: (n) => 2 * Math.log10(n), color: 6 },
  { id: 'n3', label: 'O(n³)', example: 'naive matrix multiplication', log10: (n) => 3 * Math.log10(n), color: 3, dash: '1 3' },
  { id: 'exp', label: 'O(2ⁿ)', example: 'all subsets, naive recursive fib', log10: (n) => n * Math.log10(2), color: 5, dash: '8 3 2 3' },
  { id: 'fact', label: 'O(n!)', example: 'all permutations (brute-force TSP)', log10: (n) => log10Factorial(Math.floor(n)), color: 8, dash: '3 2' },
];

export const CURVE_BY_ID = Object.fromEntries(CURVES.map((c) => [c.id, c])) as Record<CurveId, Curve>;

/** "1,024", "1.1 × 10^15" etc. from a log10 value. */
export function formatCount(log10v: number): string {
  if (log10v < 6) return Math.round(10 ** log10v).toLocaleString('en-US');
  const e = Math.floor(log10v);
  const m = 10 ** (log10v - e);
  return `${m.toFixed(1)} × 10${superscript(e)}`;
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
export function superscript(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUP[c] ?? c)
    .join('');
}

/** Human time for 10^log10v steps at `rate` steps per second (default 10^8, a rough figure for simple compiled steps; Python is ~10–100× slower). */
export function formatTime(log10v: number, rate = 1e8): string {
  const sec = log10v - Math.log10(rate);
  if (sec < -6) return '< 1 µs';
  if (sec < -3) return `${Math.round(10 ** (sec + 6))} µs`;
  if (sec < 0) return `${Math.round(10 ** (sec + 3))} ms`;
  if (sec < Math.log10(120)) return `${(10 ** sec).toFixed(1)} s`;
  if (sec < Math.log10(7200)) return `${Math.round(10 ** sec / 60)} min`;
  if (sec < Math.log10(172800)) return `${Math.round(10 ** sec / 3600)} h`;
  if (sec < Math.log10(3.15e7 * 2)) return `${Math.round(10 ** sec / 86400)} days`;
  const years = sec - Math.log10(3.15e7);
  if (years < 6) return `${formatCount(years)} years`;
  return `${formatCount(years)} years (the universe is ~1.4 × 10¹⁰ years old)`;
}

export interface BigOState {
  n: number;
  maxN: number;
  enabled: CurveId[];
  scale: 'linear' | 'log';
}

/** Ratio f(2n) / f(n) as text: what doubling the input does to each curve. */
export function doublingFactor(c: Curve, n: number): string {
  const d = c.log10(2 * n) - c.log10(n);
  const r = 10 ** d;
  if (d > 6) return `× ${formatCount(d)}`;
  return `× ${r < 10 ? r.toFixed(r < 1.05 ? 2 : 1) : Math.round(r).toLocaleString('en-US')}`;
}

/** Doubling walk: n = 1, 2, 4, … up to maxN, one frame each. */
export function doublingWalk(base: BigOState): Op<BigOState> {
  const frames: Frame<BigOState>[] = [];
  for (let n = 1; n <= base.maxN; n *= 2) {
    const shown = CURVES.filter((c) => base.enabled.includes(c.id));
    const parts = shown.map((c) => `${c.label} ${formatCount(c.log10(n))}`).join(' · ');
    frames.push({
      state: { ...base, n },
      title: `n = ${n.toLocaleString('en-US')}: ${parts}`,
      detail:
        n === 1
          ? 'Start small: at n = 1 every curve is about the same. Differences appear only as n grows.'
          : `Doubling n multiplied O(n) by 2, O(n²) by 4, O(n log n) by a bit more than 2, O(log n) by a factor close to 1, and squared the work of O(2ⁿ) (${formatCount(CURVE_BY_ID.exp.log10(n))} steps).`,
      tone: n >= 32 ? 'warning' : 'info',
    });
  }
  return { label: 'double n', frames };
}
