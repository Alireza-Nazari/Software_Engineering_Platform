/**
 * Stack, queue and deque on one circular buffer (like collections.deque's idea, simplified to
 * a single ring). Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Op } from './trace';

export type SQMode = 'stack' | 'queue' | 'deque';

export interface Ring {
  mode: SQMode;
  buf: (number | null)[];
  /** Index of the front element (queue/deque) or of the bottom (stack). */
  head: number;
  size: number;
}

export const RING_MAX = 32;

export function createRing(mode: SQMode, cap = 8, items: number[] = []): Ring {
  const c = Math.max(cap, items.length, 2);
  const buf: (number | null)[] = Array.from({ length: c }, (_, i) => items[i] ?? null);
  return { mode, buf, head: 0, size: items.length };
}

/** Logical contents from front (or bottom) to back (or top). */
export function contents(r: Ring): number[] {
  return Array.from({ length: r.size }, (_, i) => r.buf[(r.head + i) % r.buf.length]!);
}

export function tailIndex(r: Ring): number {
  return (r.head + r.size) % r.buf.length;
}

function grow(s: Ring, rec: Recorder<Ring>) {
  const items = contents(s);
  const cap = s.buf.length;
  const next = Math.min(RING_MAX, cap * 2);
  s.buf = Array.from({ length: next }, (_, i) => items[i] ?? null);
  s.head = 0;
  rec.add(`The ring is full: allocate ${next} slots and copy the ${items.length} items in logical order, front first.`, {
    detail: 'Unrolling the ring puts the front back at slot 0. One O(n) copy, amortized over the pushes that filled the buffer.',
    tone: 'warning',
  });
}

const where = (s: Ring) => (s.mode === 'stack' ? 'top' : 'back');

/** push (stack), enqueue (queue) or append (deque): write at the back. */
export function pushBack(src: Ring, v: number): Op<Ring> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const name = s.mode === 'stack' ? 'push' : s.mode === 'queue' ? 'enqueue' : 'append';
  if (s.size === s.buf.length) {
    if (s.buf.length >= RING_MAX) {
      rec.add(`The explorer keeps at most ${RING_MAX} slots so the drawing stays readable.`, { tone: 'danger' });
      return rec.op(`${name} ${v}`);
    }
    grow(s, rec);
  }
  const t = tailIndex(s);
  rec.add(`${name}(${v}): the ${where(s)} slot is index ${t}.`, {
    detail: t < s.head || (s.head > 0 && t === 0) ? 'The tail wrapped around to the start of the buffer: that is what makes it a ring.' : undefined,
    marks: { [t]: 'active' },
  });
  s.buf[t] = v;
  s.size++;
  rec.add(`Write ${v} at index ${t}; size is now ${s.size}. No other element moves: O(1).`, { tone: 'success', marks: { [t]: 'new' } });
  return rec.op(`${name} ${v}`);
}

/** appendleft (deque only): write before the front. */
export function pushFront(src: Ring, v: number): Op<Ring> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  if (s.size === s.buf.length) {
    if (s.buf.length >= RING_MAX) {
      rec.add(`The explorer keeps at most ${RING_MAX} slots.`, { tone: 'danger' });
      return rec.op(`appendleft ${v}`);
    }
    grow(s, rec);
  }
  const h = (s.head - 1 + s.buf.length) % s.buf.length;
  rec.add(`appendleft(${v}): step the head back one slot (with wrap-around) to index ${h}.`, { marks: { [h]: 'active' } });
  s.buf[h] = v;
  s.head = h;
  s.size++;
  rec.add(`Write ${v} at index ${h}; it is the new front. O(1), unlike list.insert(0, x).`, { tone: 'success', marks: { [h]: 'new' } });
  return rec.op(`appendleft ${v}`);
}

/** pop (stack/deque): remove from the back. */
export function popBack(src: Ring): Op<Ring> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  if (s.size === 0) {
    rec.add(`pop() on an empty ${s.mode} raises IndexError (stack underflow).`, { tone: 'danger' });
    return rec.op('pop');
  }
  const t = (s.head + s.size - 1) % s.buf.length;
  const v = s.buf[t]!;
  rec.add(`pop(): the ${where(s)} element is ${v} at index ${t}.`, { marks: { [t]: 'removed' } });
  s.buf[t] = null;
  s.size--;
  rec.add(`Return ${v}. Last in, first out. Size is now ${s.size}.`, { tone: 'success' });
  return rec.op('pop');
}

/** dequeue (queue) or popleft (deque): remove from the front. */
export function popFront(src: Ring): Op<Ring> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const name = s.mode === 'queue' ? 'dequeue' : 'popleft';
  if (s.size === 0) {
    rec.add(`${name}() on an empty ${s.mode} raises IndexError: nothing is waiting.`, { tone: 'danger' });
    return rec.op(name);
  }
  const h = s.head;
  const v = s.buf[h]!;
  rec.add(`${name}(): the front element is ${v} at index ${h}.`, { marks: { [h]: 'removed' } });
  s.buf[h] = null;
  s.head = (h + 1) % s.buf.length;
  s.size--;
  rec.add(`Return ${v} and advance the head to index ${s.head}. First in, first out, and nothing shifts: O(1).`, {
    detail: 'A plain list would have to shift every remaining element left (list.pop(0) is O(n)). The ring just moves an index.',
    tone: 'success',
  });
  return rec.op(name);
}

export function peek(src: Ring, end: 'front' | 'back'): Op<Ring> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  if (s.size === 0) {
    rec.add(`Nothing to peek at: the ${s.mode} is empty.`, { tone: 'danger' });
    return rec.op('peek');
  }
  const i = end === 'front' ? s.head : (s.head + s.size - 1) % s.buf.length;
  rec.add(`peek ${end === 'front' ? 'front' : where(s)}: ${s.buf[i]} at index ${i}, read without removing. O(1).`, { tone: 'success', marks: { [i]: 'found' } });
  return rec.op(`peek ${end}`);
}
