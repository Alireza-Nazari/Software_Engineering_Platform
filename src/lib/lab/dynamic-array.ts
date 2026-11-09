/**
 * Dynamic array (Python list-like) with visible resizing. Pure step generators.
 * Owner: lab-ds.
 */
import { Recorder, clone, type Op } from './trace';

export type Growth = 'double' | 'half' | 'cpython';

export interface DynArray {
  cap: number;
  items: number[];
  /** New buffer while a resize is in progress (null slots not yet copied). */
  next: (number | null)[] | null;
  growth: Growth;
  shrink: boolean;
  /** Element copies caused by resizes so far. */
  copies: number;
  /** Element writes caused by appends/inserts (not counting copies). */
  writes: number;
  appends: number;
}

export const MAX_CAP = 64;

export function createArray(cap = 4, growth: Growth = 'double', items: number[] = [], shrink = true): DynArray {
  const c = Math.max(1, cap, items.length);
  return { cap: c, items: [...items], next: null, growth, shrink, copies: 0, writes: 0, appends: 0 };
}

/** Capacity after growing to hold `need` items. */
export function grownCapacity(cap: number, need: number, growth: Growth): number {
  if (growth === 'double') return Math.max(need, cap * 2);
  if (growth === 'half') return Math.max(need, Math.ceil(cap * 1.5));
  // CPython list_resize (Objects/listobject.c): new_allocated = (newsize + (newsize >> 3) + 6) & ~3
  return Math.max(need, (need + (need >> 3) + 6) & ~3);
}

export const GROWTH_LABEL: Record<Growth, string> = {
  double: '×2',
  half: '×1.5',
  cpython: 'CPython',
};

function resize(s: DynArray, rec: Recorder<DynArray>, newCap: number, why: string) {
  const oldCap = s.cap;
  s.next = Array.from({ length: newCap }, () => null);
  rec.add(`${why} Allocate a new buffer with capacity ${newCap}.`, {
    detail: `The old buffer cannot grow in place: memory after it may belong to something else. Every element must move, so this step costs O(n) where n = ${s.items.length}.`,
    tone: 'warning',
    marks: Object.fromEntries(s.items.map((_, i) => [`a:${i}`, 'compare' as const])),
  });
  const n = s.items.length;
  const detailed = n <= 12;
  for (let i = 0; i < n; i++) {
    s.next[i] = s.items[i]!;
    s.copies++;
    if (detailed || i === n - 1) {
      rec.add(detailed ? `Copy element ${s.items[i]} from slot ${i} to the new buffer.` : `Copy all ${n} elements to the new buffer.`, {
        detail: `${s.copies} element copies so far across all resizes.`,
        marks: detailed ? { [`a:${i}`]: 'active', [`b:${i}`]: 'new' } : Object.fromEntries(s.items.map((_, j) => [`b:${j}`, 'new' as const])),
      });
    }
  }
  s.cap = newCap;
  s.next = null;
  rec.add(`Release the old buffer (capacity ${oldCap}); the array now points at the new one.`, { tone: 'info' });
}

export function append(src: DynArray, value: number): Op<DynArray> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const n = s.items.length;
  rec.add(`append(${value}): length ${n}, capacity ${s.cap}.`, { marks: n < s.cap ? { [`a:${n}`]: 'active' } : {} });
  if (n === s.cap) {
    const newCap = Math.min(MAX_CAP, grownCapacity(s.cap, n + 1, s.growth));
    if (newCap <= s.cap) {
      rec.add(`The explorer caps capacity at ${MAX_CAP} so the drawing stays readable.`, { tone: 'danger' });
      return rec.op(`append ${value}`);
    }
    resize(s, rec, newCap, 'The array is full.');
  }
  s.items.push(value);
  s.writes++;
  s.appends++;
  rec.add(`Write ${value} into slot ${n}. Length is now ${s.items.length}.`, {
    detail: `Appends so far: ${s.appends}; element copies from resizing: ${s.copies}. Total work per append ≈ ${((s.copies + s.writes) / s.appends).toFixed(2)} writes, which stays bounded by a constant: amortized O(1).`,
    tone: 'success',
    marks: { [`a:${n}`]: 'new' },
  });
  return rec.op(`append ${value}`);
}

export function pop(src: DynArray): Op<DynArray> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const n = s.items.length;
  if (n === 0) {
    rec.add('pop() on an empty list raises IndexError: there is nothing to remove.', { tone: 'danger' });
    return rec.op('pop');
  }
  rec.add(`pop(): read the last element ${s.items[n - 1]} at slot ${n - 1}.`, { marks: { [`a:${n - 1}`]: 'removed' } });
  const v = s.items.pop()!;
  rec.add(`Return ${v}. Length is now ${s.items.length}; nothing else moves, so pop() from the end is O(1).`, { tone: 'success' });
  if (s.shrink && s.cap > 4 && s.items.length <= s.cap / 4) {
    const newCap = Math.max(4, Math.floor(s.cap / 2));
    resize(s, rec, newCap, `Only ${s.items.length} of ${s.cap} slots are used (≤ 1/4).`);
  }
  return rec.op('pop');
}

export function insertAt(src: DynArray, index: number, value: number): Op<DynArray> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const n = s.items.length;
  const i = Math.max(0, Math.min(index, n));
  rec.add(`insert(${i}, ${value}): every element from slot ${i} onwards must shift one place right.`, {
    detail: i < index ? `Index ${index} is past the end, so Python inserts at the end (slot ${n}).` : `That is ${n - i} moves: O(n - i), O(n) in the worst case (inserting at the front).`,
    marks: Object.fromEntries(Array.from({ length: n - i }, (_, k) => [`a:${i + k}`, 'compare' as const])),
  });
  if (n === s.cap) {
    const newCap = Math.min(MAX_CAP, grownCapacity(s.cap, n + 1, s.growth));
    if (newCap <= s.cap) {
      rec.add(`The explorer caps capacity at ${MAX_CAP} so the drawing stays readable.`, { tone: 'danger' });
      return rec.op(`insert ${i} ${value}`);
    }
    resize(s, rec, newCap, 'The array is full.');
  }
  if (i < n) {
    s.items.push(s.items[n - 1]!);
    rec.add(`Shift ${s.items[n]} from slot ${n - 1} to slot ${n}.`, { marks: { [`a:${n}`]: 'active', [`a:${n - 1}`]: 'compare' } });
    for (let k = n - 1; k > i; k--) {
      s.items[k] = s.items[k - 1]!;
      rec.add(`Shift ${s.items[k]} from slot ${k - 1} to slot ${k}.`, { marks: { [`a:${k}`]: 'active', [`a:${k - 1}`]: 'compare' } });
    }
  } else s.items.push(value);
  s.items[i] = value;
  s.writes++;
  s.appends++;
  rec.add(`Write ${value} into slot ${i}. Length is now ${s.items.length}.`, { tone: 'success', marks: { [`a:${i}`]: 'new' } });
  return rec.op(`insert ${i} ${value}`);
}

export function removeAt(src: DynArray, index: number): Op<DynArray> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const n = s.items.length;
  if (index < 0 || index >= n) {
    rec.add(`del a[${index}] raises IndexError: valid indices are 0 to ${n - 1}.`, { tone: 'danger' });
    return rec.op(`del ${index}`);
  }
  rec.add(`del a[${index}]: remove ${s.items[index]} and close the gap by shifting ${n - index - 1} element(s) left.`, {
    marks: { [`a:${index}`]: 'removed' },
  });
  for (let k = index; k < n - 1; k++) {
    s.items[k] = s.items[k + 1]!;
    rec.add(`Shift ${s.items[k]} from slot ${k + 1} to slot ${k}.`, { marks: { [`a:${k}`]: 'active', [`a:${k + 1}`]: 'compare' } });
  }
  s.items.pop();
  rec.add(`Length is now ${s.items.length}. Removing from the front is the worst case: O(n).`, { tone: 'success' });
  if (s.shrink && s.cap > 4 && s.items.length <= s.cap / 4) {
    resize(s, rec, Math.max(4, Math.floor(s.cap / 2)), `Only ${s.items.length} of ${s.cap} slots are used (≤ 1/4).`);
  }
  return rec.op(`del ${index}`);
}

export function getAt(src: DynArray, index: number): Op<DynArray> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const n = s.items.length;
  if (index < 0 || index >= n) {
    rec.add(`a[${index}] raises IndexError: valid indices are 0 to ${n - 1}.`, { tone: 'danger' });
    return rec.op(`get ${index}`);
  }
  rec.add(`a[${index}]: address = base + ${index} × slot size. One multiplication and one add, no search.`, {
    detail: 'Contiguous memory is what makes indexing O(1), whatever the length.',
    tone: 'success',
    marks: { [`a:${index}`]: 'found' },
  });
  return rec.op(`get ${index}`);
}
