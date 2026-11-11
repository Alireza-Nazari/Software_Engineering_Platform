/**
 * Binary heap stored in an array (min or max): push with sift-up, pop with sift-down and
 * bottom-up heapify. Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export type HeapKind = 'min' | 'max';

export interface Heap {
  kind: HeapKind;
  a: number[];
  /** Value most recently popped (shown beside the heap). */
  out: number | null;
}

export const HEAP_MAX = 31;

export const parent = (i: number) => Math.floor((i - 1) / 2);
export const leftOf = (i: number) => 2 * i + 1;
export const rightOf = (i: number) => 2 * i + 2;

/** True when a should sit above b. */
export function before(kind: HeapKind, a: number, b: number): boolean {
  return kind === 'min' ? a < b : a > b;
}

export function isHeap(h: Heap): boolean {
  return h.a.every((v, i) => i === 0 || !before(h.kind, v, h.a[parent(i)]!));
}

export function createHeap(kind: HeapKind = 'min', values: number[] = []): Heap {
  const h: Heap = { kind, a: [], out: null };
  for (const v of values.slice(0, HEAP_MAX)) {
    h.a.push(v);
    let i = h.a.length - 1;
    while (i > 0 && before(kind, h.a[i]!, h.a[parent(i)]!)) {
      const p = parent(i);
      [h.a[i], h.a[p]] = [h.a[p]!, h.a[i]!];
      i = p;
    }
  }
  return h;
}

const word = (k: HeapKind) => (k === 'min' ? 'smaller' : 'larger');

function siftDown(s: Heap, rec: Recorder<Heap>, start: number, n = s.a.length, extra: Record<string, Mark> = {}) {
  let i = start;
  for (;;) {
    const l = leftOf(i);
    const r = rightOf(i);
    if (l >= n) {
      rec.add(`${s.a[i]} at index ${i} has no children: sift-down stops.`, { marks: { ...extra, [i]: 'found' } });
      return;
    }
    let best = l;
    if (r < n && before(s.kind, s.a[r]!, s.a[l]!)) best = r;
    rec.add(`Children of ${s.a[i]} are ${s.a[l]}${r < n ? ` and ${s.a[r]}` : ''}; the ${word(s.kind)} is ${s.a[best]}.`, { marks: { ...extra, [i]: 'active', [l]: 'compare', ...(r < n ? { [r]: 'compare' } : {}) } });
    if (!before(s.kind, s.a[best]!, s.a[i]!)) {
      rec.add(`${s.a[i]} is already ${s.kind === 'min' ? '≤' : '≥'} ${s.a[best]}: the heap property holds here, stop.`, { marks: { ...extra, [i]: 'found' } });
      return;
    }
    [s.a[i], s.a[best]] = [s.a[best]!, s.a[i]!];
    rec.add(`Swap: ${s.a[i]} moves up to index ${i}, ${s.a[best]} moves down to index ${best}.`, { marks: { ...extra, [i]: 'new', [best]: 'active' } });
    i = best;
  }
}

export function push(src: Heap, v: number): Op<Heap> {
  const s = clone(src);
  s.out = null;
  const rec = new Recorder(() => clone(s));
  if (s.a.length >= HEAP_MAX) {
    rec.add(`The explorer keeps at most ${HEAP_MAX} items (5 levels).`, { tone: 'danger' });
    return rec.op(`push ${v}`);
  }
  s.a.push(v);
  let i = s.a.length - 1;
  rec.add(`heappush(${v}): append at the end of the array, index ${i}: the next free spot in the bottom level.`, { detail: 'The tree stays complete (filled left to right), which is what lets an array store it with no pointers.', marks: { [i]: 'new' } });
  while (i > 0) {
    const p = parent(i);
    rec.add(`Compare with its parent at index (${i} − 1) // 2 = ${p}: ${s.a[i]} vs ${s.a[p]}.`, { marks: { [i]: 'active', [p]: 'compare' } });
    if (!before(s.kind, s.a[i]!, s.a[p]!)) {
      rec.add(`${s.a[i]} is not ${word(s.kind)} than its parent: the heap property holds, stop.`, { tone: 'success', marks: { [i]: 'found' } });
      return rec.op(`push ${v}`);
    }
    [s.a[i], s.a[p]] = [s.a[p]!, s.a[i]!];
    rec.add(`Swap them: ${s.a[p]} sifts up to index ${p}.`, { marks: { [p]: 'active', [i]: 'visited' } });
    i = p;
  }
  rec.add(`${s.a[0]} reached the root: it is the new ${s.kind}imum. At most log₂ n swaps.`, { tone: 'success', marks: { 0: 'found' } });
  return rec.op(`push ${v}`);
}

export function pop(src: Heap): Op<Heap> {
  const s = clone(src);
  s.out = null;
  const rec = new Recorder(() => clone(s));
  if (s.a.length === 0) {
    rec.add('heappop on an empty heap raises IndexError.', { tone: 'danger' });
    return rec.op('pop');
  }
  const top = s.a[0]!;
  rec.add(`heappop(): the ${s.kind}imum is always at the root: ${top}.`, { marks: { 0: 'removed' } });
  const last = s.a.pop()!;
  s.out = top;
  if (s.a.length === 0) {
    rec.add(`Return ${top}. The heap is now empty.`, { tone: 'success' });
    return rec.op('pop');
  }
  s.a[0] = last;
  rec.add(`Move the last item (${last}) to the root so the tree stays complete, then sift it down.`, { marks: { 0: 'active' } });
  siftDown(s, rec, 0);
  rec.add(`Returned ${top}. The heap property is restored in O(log n).`, { tone: 'success' });
  return rec.op('pop');
}

export function heapify(kind: HeapKind, values: number[]): Op<Heap> {
  const s: Heap = { kind, a: values.slice(0, HEAP_MAX), out: null };
  const rec = new Recorder(() => clone(s));
  const n = s.a.length;
  rec.add(`heapify: start from the list as given. Leaves (indices ${Math.floor(n / 2)}..${n - 1}) are already one-item heaps.`, {
    detail: 'Sift down every internal node from the last one up to the root. Most nodes are near the bottom and move little, so the total is O(n), not O(n log n).',
  });
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    rec.add(`Sift down index ${i} (${s.a[i]}).`, { marks: { [i]: 'pivot' } });
    siftDown(s, rec, i);
  }
  rec.add(`Done: a valid ${kind}-heap. The ${kind}imum ${s.a[0] ?? ''} is at index 0.`, { tone: 'success', marks: n ? { 0: 'found' } : {} });
  return rec.op('heapify');
}
