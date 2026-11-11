/**
 * Binary search on a sorted list with half-open bounds [lo, hi), in three variants: exact
 * match, lower bound (bisect_left) and upper bound (bisect_right). Pure step generators.
 * Owner: lab-ds.
 */
import { Recorder, type Mark, type Op } from './trace';

export type BSVariant = 'exact' | 'lower' | 'upper';

export interface BSState {
  a: number[];
  lo: number;
  hi: number;
  mid: number | null;
  result: number | null;
  comparisons: number;
}

export const BS_CODE: Record<BSVariant, string[]> = {
  exact: ['lo, hi = 0, len(a)', 'while lo < hi:', '    mid = (lo + hi) // 2', '    if a[mid] == target: return mid', '    if a[mid] < target: lo = mid + 1', '    else: hi = mid', 'return -1'],
  lower: ['lo, hi = 0, len(a)          # bisect_left', 'while lo < hi:', '    mid = (lo + hi) // 2', '    if a[mid] < target:', '        lo = mid + 1', '    else: hi = mid', 'return lo'],
  upper: ['lo, hi = 0, len(a)          # bisect_right', 'while lo < hi:', '    mid = (lo + hi) // 2', '    if a[mid] <= target:', '        lo = mid + 1', '    else: hi = mid', 'return lo'],
};

export function bisectLeft(a: number[], t: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid]! < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function bisectRight(a: number[], t: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid]! <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function binarySearch(input: number[], t: number, variant: BSVariant): Op<BSState> {
  const a = [...input].sort((x, y) => x - y);
  const s: BSState = { a, lo: 0, hi: a.length, mid: null, result: null, comparisons: 0 };
  const rec = new Recorder<BSState>(() => ({ ...s, a: [...s.a] }));
  const outside = (): Record<string, Mark> => Object.fromEntries(a.map((_, i) => [i, 'muted' as Mark]).filter(([i]) => (i as number) < s.lo || (i as number) >= s.hi));
  const name = variant === 'exact' ? 'search' : variant === 'lower' ? 'bisect_left' : 'bisect_right';
  rec.add(`${name}(a, ${t}): the answer lies in [lo, hi) = [0, ${a.length}).`, { line: 1, detail: 'The list must be sorted. Half-open bounds: lo is included, hi is not, exactly like Python slices and range().' });
  while (s.lo < s.hi) {
    s.mid = (s.lo + s.hi) >> 1;
    const v = a[s.mid]!;
    rec.add(`mid = (${s.lo} + ${s.hi}) // 2 = ${s.mid}; a[mid] = ${v}.`, { line: 3, marks: { ...outside(), [s.mid]: 'compare' } });
    s.comparisons++;
    if (variant === 'exact' && v === t) {
      s.result = s.mid;
      rec.add(`a[${s.mid}] == ${t}: found at index ${s.mid} after ${s.comparisons} comparison${s.comparisons > 1 ? 's' : ''}.`, { line: 4, tone: 'success', marks: { ...outside(), [s.mid]: 'found' } });
      return rec.op(`${name} ${t}`);
    }
    const goRight = variant === 'upper' ? v <= t : v < t;
    if (goRight) {
      const old = s.lo;
      s.lo = s.mid + 1;
      rec.add(`${v} ${variant === 'upper' ? '≤' : '<'} ${t}: the answer is right of mid. lo = ${s.mid} + 1 = ${s.lo}, discarding ${s.lo - old} element${s.lo - old === 1 ? '' : 's'}.`, { line: variant === 'exact' ? 5 : 5, marks: outside() });
    } else {
      const old = s.hi;
      s.hi = s.mid;
      rec.add(`${v} ${variant === 'upper' ? '>' : '≥'} ${t}: the answer is at mid or left of it. hi = ${s.hi}, discarding ${old - s.hi} element${old - s.hi === 1 ? '' : 's'}.`, { line: 6, marks: outside() });
    }
  }
  s.mid = null;
  if (variant === 'exact') {
    rec.add(`lo == hi: the range is empty, so ${t} is not in the list (${s.comparisons} comparisons).`, { line: 7, tone: 'danger', marks: outside() });
  } else {
    s.result = s.lo;
    rec.add(`lo == hi == ${s.lo}: ${variant === 'lower' ? `the first index whose value is ≥ ${t}` : `the first index whose value is > ${t}`}. Inserting ${t} there keeps the list sorted.`, {
      line: 7,
      tone: 'success',
      detail: variant === 'lower' ? `bisect_right would give ${bisectRight(a, t)}; the difference counts how many ${t}s are present.` : `bisect_left would give ${bisectLeft(a, t)}; the difference counts how many ${t}s are present.`,
      marks: s.lo < a.length ? { [s.lo]: 'found' } : {},
    });
  }
  return rec.op(`${name} ${t}`);
}

/** Comparisons a linear scan would make for the same question. */
export function linearComparisons(a: number[], t: number, variant: BSVariant): number {
  const sorted = [...a].sort((x, y) => x - y);
  const i = variant === 'upper' ? sorted.findIndex((v) => v > t) : variant === 'lower' ? sorted.findIndex((v) => v >= t) : sorted.indexOf(t);
  return i < 0 ? sorted.length : i + 1;
}
