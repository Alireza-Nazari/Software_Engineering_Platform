/**
 * Singly / doubly linked list with explicit node ids and pointers. Pure step generators.
 * Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export interface LLNode {
  v: number;
  next: number | null;
  prev: number | null;
}

export interface LinkedList {
  doubly: boolean;
  nodes: Record<number, LLNode>;
  head: number | null;
  tail: number | null;
  size: number;
  seq: number;
  /** A node drawn off the chain: being inserted (above) or just unlinked (below). */
  float: { id: number; at: number; row: 'above' | 'below' } | null;
}

export const LL_MAX = 12;

export function createList(values: number[] = [], doubly = false): LinkedList {
  const l: LinkedList = { doubly, nodes: {}, head: null, tail: null, size: 0, seq: 0, float: null };
  for (const v of values.slice(0, LL_MAX)) {
    const id = ++l.seq;
    l.nodes[id] = { v, next: null, prev: l.tail };
    if (l.tail !== null) l.nodes[l.tail]!.next = id;
    else l.head = id;
    l.tail = id;
    l.size++;
  }
  return l;
}

/** Node ids in chain order from head. */
export function order(l: LinkedList): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (let c = l.head; c !== null && !seen.has(c); c = l.nodes[c]?.next ?? null) {
    seen.add(c);
    out.push(c);
  }
  return out;
}

export function values(l: LinkedList): number[] {
  return order(l).map((id) => l.nodes[id]!.v);
}

const m = (id: number | null, mark: Mark): Record<string, Mark> => (id === null ? {} : { [id]: mark });

function walkTo(s: LinkedList, rec: Recorder<LinkedList>, index: number, extra: Record<string, Mark> = {}): number | null {
  let cur = s.head;
  for (let i = 0; i < index && cur !== null; i++) {
    rec.add(`cur is node ${i} (value ${s.nodes[cur]!.v}). Follow its next pointer.`, {
      detail: 'A linked list has no addresses to compute: reaching position i means following i pointers, O(i).',
      marks: { ...extra, ...m(cur, 'active') },
      pointers: { cur },
    });
    cur = s.nodes[cur]!.next;
  }
  return cur;
}

export function insertAt(src: LinkedList, index: number, v: number): Op<LinkedList> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const label = `insert ${index} ${v}`;
  if (s.size >= LL_MAX) {
    rec.add(`The explorer keeps at most ${LL_MAX} nodes so the chain fits on screen.`, { tone: 'danger' });
    return rec.op(label);
  }
  const i = Math.max(0, Math.min(index, s.size));
  const id = ++s.seq;
  s.nodes[id] = { v, next: null, prev: null };
  s.float = { id, at: i, row: 'above' };
  rec.add(`Allocate a new node holding ${v}. It is not linked to anything yet.`, { marks: m(id, 'new') });

  if (i === 0) {
    s.nodes[id]!.next = s.head;
    rec.add(s.head === null ? 'The list is empty, so new.next = None.' : `Point new.next at the current head (${s.nodes[s.head]!.v}).`, { marks: m(id, 'new') });
    if (s.doubly && s.head !== null) {
      s.nodes[s.head]!.prev = id;
      rec.add(`Doubly linked: the old head's prev now points back at the new node.`, { marks: { ...m(id, 'new'), ...m(s.head, 'active') } });
    }
    s.head = id;
    if (s.tail === null) s.tail = id;
    s.float = null;
    s.size++;
    rec.add(`Move head to the new node. Inserting at the front is O(1): no traversal, no shifting.`, { tone: 'success', marks: m(id, 'new') });
    return rec.op(`push front ${v}`);
  }

  let prev: number;
  if (i === s.size && s.tail !== null) {
    prev = s.tail;
    rec.add(`Insert at the end: the tail pointer gives us the last node (${s.nodes[prev]!.v}) directly, without walking.`, { marks: { ...m(id, 'new'), ...m(prev, 'active') }, pointers: { tail: prev } });
  } else {
    prev = walkTo(s, rec, i - 1, m(id, 'new'))!;
    rec.add(`Stop at node ${i - 1} (value ${s.nodes[prev]!.v}): the new node goes right after it.`, { marks: { ...m(id, 'new'), ...m(prev, 'active') }, pointers: { cur: prev } });
  }
  const after = s.nodes[prev]!.next;
  s.nodes[id]!.next = after;
  rec.add(after === null ? 'new.next = None (it becomes the last node).' : `First link new.next to ${s.nodes[after]!.v}, so the rest of the list is never lost.`, {
    detail: 'Order matters: overwrite prev.next first and the rest of the chain becomes unreachable.',
    marks: { ...m(id, 'new'), ...m(prev, 'active') },
  });
  if (s.doubly) {
    s.nodes[id]!.prev = prev;
    if (after !== null) s.nodes[after]!.prev = id;
  }
  s.nodes[prev]!.next = id;
  s.float = null;
  s.size++;
  if (after === null) s.tail = id;
  rec.add(`Then point ${s.nodes[prev]!.v}.next at the new node.${s.doubly ? ' Fix the two prev pointers as well.' : ''} Done: ${s.size} nodes.`, { tone: 'success', marks: m(id, 'new') });
  return rec.op(i === s.size - 1 ? `push back ${v}` : label);
}

export function removeValue(src: LinkedList, v: number): Op<LinkedList> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  let prev: number | null = null;
  let cur = s.head;
  let i = 0;
  while (cur !== null && s.nodes[cur]!.v !== v) {
    rec.add(`Node ${i} holds ${s.nodes[cur]!.v}, not ${v}. Move on.`, { marks: { ...m(cur, 'compare'), ...m(prev, 'visited') }, pointers: { cur } });
    prev = cur;
    cur = s.nodes[cur]!.next;
    i++;
  }
  if (cur === null) {
    rec.add(`Reached None: ${v} is not in the list (list.remove would raise ValueError).`, { tone: 'danger' });
    return rec.op(`remove ${v}`);
  }
  rec.add(`Found ${v} at position ${i}.`, { marks: { ...m(cur, 'removed'), ...m(prev, 'active') }, tone: 'info' });
  const next = s.nodes[cur]!.next;
  if (prev === null) s.head = next;
  else s.nodes[prev]!.next = next;
  if (s.doubly && next !== null) s.nodes[next]!.prev = prev;
  if (s.tail === cur) s.tail = prev;
  s.float = { id: cur, at: i, row: 'below' };
  s.size--;
  rec.add(prev === null ? `Bypass it: head now points at ${next === null ? 'None' : s.nodes[next]!.v}.` : `Bypass it: ${s.nodes[prev]!.v}.next now skips to ${next === null ? 'None' : s.nodes[next]!.v}.`, {
    detail: s.doubly ? 'In a doubly linked list the next node’s prev is fixed too, and given a node you can unlink it in O(1) without searching for its predecessor.' : 'The unlink itself is O(1); finding the node (and its predecessor) was the O(n) part.',
    marks: { ...m(cur, 'removed'), ...m(prev, 'active') },
  });
  delete s.nodes[cur];
  s.float = null;
  rec.add(`Nothing references the old node any more, so the garbage collector can reclaim it. ${s.size} nodes left.`, { tone: 'success' });
  return rec.op(`remove ${v}`);
}

export function search(src: LinkedList, v: number): Op<LinkedList> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  let cur = s.head;
  let i = 0;
  const seen: Record<string, Mark> = {};
  while (cur !== null) {
    if (s.nodes[cur]!.v === v) {
      rec.add(`Node ${i} holds ${v}: found after ${i + 1} comparison${i ? 's' : ''}.`, { tone: 'success', marks: { ...seen, ...m(cur, 'found') }, pointers: { cur } });
      return rec.op(`search ${v}`);
    }
    rec.add(`Node ${i} holds ${s.nodes[cur]!.v}, not ${v}. Follow next.`, { marks: { ...seen, ...m(cur, 'compare') }, pointers: { cur } });
    seen[cur] = 'visited';
    cur = s.nodes[cur]!.next;
    i++;
  }
  rec.add(`Reached None after ${i} comparisons: ${v} is not in the list. Search is O(n).`, { tone: 'danger', marks: seen });
  return rec.op(`search ${v}`);
}

export function reverse(src: LinkedList): Op<LinkedList> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  if (s.doubly) {
    // Swap next/prev on every node.
    for (const id of order(s)) {
      const n = s.nodes[id]!;
      [n.next, n.prev] = [n.prev, n.next];
    }
    [s.head, s.tail] = [s.tail, s.head];
    rec.add('Doubly linked: swap next and prev on every node, then swap head and tail. O(n).', { tone: 'success' });
    return rec.op('reverse');
  }
  let prev: number | null = null;
  let cur = s.head;
  const oldHead = s.head;
  rec.add('Reverse in place with three pointers: prev = None, cur = head.', { marks: m(cur, 'active'), pointers: { cur: cur ?? 'None' } });
  // Detach as we go: the drawing follows head, so show progress through the "done" marks.
  const done: Record<string, Mark> = {};
  while (cur !== null) {
    const nxt: number | null = s.nodes[cur]!.next;
    s.nodes[cur]!.next = prev;
    done[cur] = 'sorted';
    prev = cur;
    cur = nxt;
    s.head = prev;
    rec.add(`Save next, point ${s.nodes[prev]!.v}.next back at the previous node, advance.`, {
      detail: 'The reversed part now starts at head; the rest is reachable only through the saved next pointer (shown below).',
      marks: { ...done, ...m(cur, 'active') },
      pointers: { cur: cur ?? 'None' },
    });
    if (cur !== null) s.float = null;
  }
  s.tail = oldHead;
  rec.add('cur is None: prev is the new head. Every pointer flipped once, O(n) time, O(1) extra space.', { tone: 'success' });
  return rec.op('reverse');
}

/** Ids reachable from cur onwards during a singly-linked reverse (for the "rest" row). */
export function restFrom(l: LinkedList, start: number | null): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (let c = start; c !== null && !seen.has(c) && l.nodes[c]; c = l.nodes[c]!.next) {
    seen.add(c);
    out.push(c);
  }
  return out;
}
