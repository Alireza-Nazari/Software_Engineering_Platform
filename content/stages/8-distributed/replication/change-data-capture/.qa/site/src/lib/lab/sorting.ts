/**
 * Sorting algorithm traces: bubble, selection, insertion, merge, quick (Lomuto) and heap sort.
 * Each frame carries the array, counters and the pseudo-code line being executed.
 * Pure step generators. Owner: lab-ds.
 */
import { Recorder, type Mark, type Op } from './trace';

export type SortAlgo = 'bubble' | 'selection' | 'insertion' | 'merge' | 'quick' | 'heap';

export interface SortState {
  a: number[];
  /** Merge sort's temporary buffer (null = unused slot). */
  aux: (number | null)[] | null;
  comparisons: number;
  writes: number;
}

export const SORT_MAX = 16;

export const ALGO_INFO: Record<SortAlgo, { label: string; best: string; average: string; worst: string; space: string; stable: boolean; code: string[] }> = {
  bubble: {
    label: 'Bubble',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    code: ['for end in range(n - 1, 0, -1):', '    swapped = False', '    for i in range(end):', '        if a[i] > a[i + 1]:', '            a[i], a[i + 1] = a[i + 1], a[i]', '            swapped = True', '    if not swapped: break'],
  },
  selection: {
    label: 'Selection',
    best: 'O(n²)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    code: ['for i in range(n - 1):', '    m = i', '    for j in range(i + 1, n):', '        if a[j] < a[m]:', '            m = j', '    a[i], a[m] = a[m], a[i]'],
  },
  insertion: {
    label: 'Insertion',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    code: ['for i in range(1, n):', '    key = a[i]', '    j = i - 1', '    while j >= 0 and a[j] > key:', '        a[j + 1] = a[j]', '        j -= 1', '    a[j + 1] = key'],
  },
  merge: {
    label: 'Merge',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    code: ['def sort(lo, hi):', '    if hi - lo <= 1: return', '    mid = (lo + hi) // 2', '    sort(lo, mid); sort(mid, hi)', '    merge a[lo:mid] and a[mid:hi] into tmp', '        take the smaller head (left on ties)', '    copy tmp back into a[lo:hi]'],
  },
  quick: {
    label: 'Quick',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n²)',
    space: 'O(log n)',
    stable: false,
    code: ['def sort(lo, hi):', '    if lo >= hi: return', '    pivot = a[hi]; i = lo', '    for j in range(lo, hi):', '        if a[j] < pivot:', '            a[i], a[j] = a[j], a[i]; i += 1', '    a[i], a[hi] = a[hi], a[i]', '    sort(lo, i - 1); sort(i + 1, hi)'],
  },
  heap: {
    label: 'Heap',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(1)',
    stable: false,
    code: ['build a max-heap in a (heapify)', 'for end in range(n - 1, 0, -1):', '    a[0], a[end] = a[end], a[0]', '    sift_down(0, end)'],
  },
};

export function isSorted(a: number[]): boolean {
  return a.every((v, i) => i === 0 || a[i - 1]! <= v);
}

export function sortTrace(algo: SortAlgo, input: number[]): Op<SortState> {
  const s: SortState = { a: input.slice(0, SORT_MAX), aux: null, comparisons: 0, writes: 0 };
  const rec = new Recorder<SortState>(() => ({ a: [...s.a], aux: s.aux ? [...s.aux] : null, comparisons: s.comparisons, writes: s.writes }));
  const n = s.a.length;
  const done: Record<string, Mark> = {};
  const fixed = (i: number) => (done[i] = 'sorted');
  const cmp = (i: number, j: number) => {
    s.comparisons++;
    return s.a[i]! - s.a[j]!;
  };
  const swap = (i: number, j: number) => {
    [s.a[i], s.a[j]] = [s.a[j]!, s.a[i]!];
    s.writes += i === j ? 0 : 2;
  };
  const add = (title: string, marks: Record<string, Mark>, line?: number, detail?: string) => rec.add(title, { marks: { ...done, ...marks }, line, detail });

  rec.add(`${ALGO_INFO[algo].label} sort on ${n} values.`, { detail: algo === 'merge' ? 'Divide in halves until single elements, then merge sorted halves back together.' : algo === 'quick' ? 'Pick a pivot, move smaller values left of it, then sort each side.' : algo === 'heap' ? 'Turn the array into a max-heap, then repeatedly move the max to the end.' : undefined });

  if (algo === 'bubble') {
    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) {
        const c = cmp(i, i + 1);
        add(`Compare a[${i}] = ${s.a[i]} with a[${i + 1}] = ${s.a[i + 1]}.`, { [i]: 'compare', [i + 1]: 'compare' }, 4);
        if (c > 0) {
          swap(i, i + 1);
          swapped = true;
          add(`${s.a[i + 1]} > ${s.a[i]}: swap. The larger value bubbles right.`, { [i]: 'active', [i + 1]: 'active' }, 5);
        }
      }
      fixed(end);
      if (!swapped) {
        for (let k = 0; k < end; k++) fixed(k);
        add('No swaps in this pass: the array is sorted, stop early.', {}, 7, 'This early exit is why bubble sort is O(n) on already-sorted input.');
        break;
      }
      add(`Pass done: ${s.a[end]} is in its final place at index ${end}.`, {}, 1);
    }
    fixed(0);
  } else if (algo === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      add(`Find the minimum of a[${i}..${n - 1}]. Start with m = ${i} (${s.a[i]}).`, { [i]: 'pivot' }, 2);
      for (let j = i + 1; j < n; j++) {
        const c = cmp(j, m);
        add(`Compare a[${j}] = ${s.a[j]} with current minimum ${s.a[m]}.`, { [m]: 'pivot', [j]: 'compare' }, 4);
        if (c < 0) {
          m = j;
          add(`New minimum ${s.a[m]} at index ${m}.`, { [m]: 'pivot' }, 5);
        }
      }
      swap(i, m);
      fixed(i);
      add(m === i ? `${s.a[i]} is already in place.` : `Swap it into index ${i}. Exactly one swap per pass, but always n²/2 comparisons.`, { [i]: 'active', ...(m !== i ? { [m]: 'active' } : {}) }, 6);
    }
    fixed(n - 1);
  } else if (algo === 'insertion') {
    fixed(0);
    for (let i = 1; i < n; i++) {
      const key = s.a[i]!;
      add(`Take key = ${key} from index ${i}; a[0..${i - 1}] is already sorted.`, { [i]: 'pivot' }, 2);
      let j = i - 1;
      while (j >= 0) {
        s.comparisons++;
        add(`Compare ${s.a[j]} with key ${key}.`, { [j]: 'compare', [j + 1]: 'pivot' }, 4);
        if (s.a[j]! <= key) break;
        s.a[j + 1] = s.a[j]!;
        s.a[j] = key;
        s.writes++;
        add(`${s.a[j + 1]} > ${key}: shift it right.`, { [j + 1]: 'active', [j]: 'pivot' }, 5);
        j--;
      }
      s.writes++;
      for (let k = 0; k <= i; k++) fixed(k);
      add(`Place ${key} at index ${j + 1}. The prefix a[0..${i}] is sorted.`, { [j + 1]: 'new' }, 7, i === 1 ? 'Nearly sorted input needs few shifts: insertion sort is O(n + inversions). Timsort uses it for short runs.' : undefined);
    }
  } else if (algo === 'merge') {
    s.aux = Array.from({ length: n }, () => null);
    const sort = (lo: number, hi: number) => {
      if (hi - lo <= 1) return;
      const mid = (lo + hi) >> 1;
      add(`Split a[${lo}..${hi - 1}] at ${mid}.`, Object.fromEntries(range(lo, hi).map((k) => [k, 'path' as Mark])), 3);
      sort(lo, mid);
      sort(mid, hi);
      let i = lo;
      let j = mid;
      let k = lo;
      add(`Merge sorted halves a[${lo}..${mid - 1}] and a[${mid}..${hi - 1}].`, Object.fromEntries([...range(lo, mid).map((x) => [x, 'compare' as Mark]), ...range(mid, hi).map((x) => [x, 'pivot' as Mark])]), 5);
      while (i < mid || j < hi) {
        let from: number;
        if (j >= hi || (i < mid && (s.comparisons++, s.a[i]! <= s.a[j]!))) from = i++;
        else from = j++;
        s.aux![k] = s.a[from]!;
        s.writes++;
        add(`Take ${s.a[from]} from the ${from < mid ? 'left' : 'right'} half into tmp[${k}].`, { [from]: 'active' }, 6);
        k++;
      }
      for (let x = lo; x < hi; x++) {
        s.a[x] = s.aux![x]!;
        s.aux![x] = null;
        s.writes++;
      }
      if (lo === 0 && hi === n) for (let x = 0; x < n; x++) fixed(x);
      add(`Copy back: a[${lo}..${hi - 1}] is now sorted.`, Object.fromEntries(range(lo, hi).map((x) => [x, 'new' as Mark])), 7);
    };
    sort(0, n);
    s.aux = null;
  } else if (algo === 'quick') {
    const sort = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        fixed(lo);
        return;
      }
      const pivot = s.a[hi]!;
      let i = lo;
      add(`Partition a[${lo}..${hi}] around pivot ${pivot} (the last element).`, { [hi]: 'pivot' }, 3);
      for (let j = lo; j < hi; j++) {
        s.comparisons++;
        add(`Is a[${j}] = ${s.a[j]} < ${pivot}?`, { [hi]: 'pivot', [j]: 'compare', [i]: 'active' }, 5);
        if (s.a[j]! < pivot) {
          swap(i, j);
          add(`Yes: swap it into the "smaller" region at index ${i}.`, { [hi]: 'pivot', [i]: 'active', [j]: 'active' }, 6);
          i++;
        }
      }
      swap(i, hi);
      fixed(i);
      add(`Put the pivot at index ${i}: everything left is smaller, everything right is not. It never moves again.`, { [i]: 'pivot' }, 7, 'Always picking the last element makes sorted input the worst case (O(n²)); real implementations pick a random or median-of-three pivot.');
      sort(lo, i - 1);
      sort(i + 1, hi);
    };
    sort(0, n - 1);
  } else {
    const sift = (start: number, end: number) => {
      let r = start;
      for (;;) {
        const l = 2 * r + 1;
        if (l >= end) return;
        let c = l;
        if (l + 1 < end && cmp(l + 1, l) > 0) c = l + 1;
        add(`Sift down ${s.a[r]}: larger child is ${s.a[c]}.`, { [r]: 'active', [c]: 'compare' }, 4);
        if (cmp(c, r) <= 0) return;
        swap(r, c);
        add(`Swap ${s.a[r]} up, ${s.a[c]} down.`, { [r]: 'active', [c]: 'active' }, 4);
        r = c;
      }
    };
    for (let i = (n >> 1) - 1; i >= 0; i--) sift(i, n);
    add(`Max-heap built: the maximum ${s.a[0]} is at index 0.`, { 0: 'pivot' }, 1);
    for (let end = n - 1; end > 0; end--) {
      swap(0, end);
      fixed(end);
      add(`Move max ${s.a[end]} to index ${end}; the heap shrinks by one.`, { [end]: 'sorted' }, 3);
      sift(0, end);
    }
    fixed(0);
  }
  for (let x = 0; x < n; x++) done[x] = 'sorted';
  rec.add(`Sorted with ${s.comparisons} comparisons and ${s.writes} writes.`, { tone: 'success', marks: { ...done } });
  return rec.op(`${algo} sort`);
}

function range(lo: number, hi: number): number[] {
  return Array.from({ length: Math.max(0, hi - lo) }, (_, i) => lo + i);
}
