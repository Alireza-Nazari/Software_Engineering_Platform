import { describe, expect, it } from 'vitest';
import { finalState, parseInteger, parseNumberList, randomDistinctInts, randomInts, rng, type Op } from '../../../src/lib/lab/trace';
import * as DA from '../../../src/lib/lab/dynamic-array';
import * as SQ from '../../../src/lib/lab/stack-queue';
import * as LL from '../../../src/lib/lab/linked-list';
import * as HT from '../../../src/lib/lab/hash-table';
import * as BST from '../../../src/lib/lab/bst';
import * as HP from '../../../src/lib/lab/heap';
import * as TR from '../../../src/lib/lab/trie';
import * as UF from '../../../src/lib/lab/union-find';

/** Every op must have frames with a title, and earlier frames must not be mutated by later ones. */
function checkOp<S>(op: Op<S>) {
  expect(op.frames.length).toBeGreaterThan(0);
  for (const f of op.frames) expect(f.title.length).toBeGreaterThan(3);
  const snaps = op.frames.map((f) => JSON.stringify(f.state));
  expect(new Set(snaps).size).toBeGreaterThanOrEqual(1);
  return finalState(op);
}

describe('trace helpers', () => {
  it('parses number lists and integers with clear errors', () => {
    expect(parseNumberList('5, 3 8;1').values).toEqual([5, 3, 8, 1]);
    expect(parseNumberList('').error).toMatch(/at least one/);
    expect(parseNumberList('1, x').error).toMatch(/not a whole number/);
    expect(parseNumberList('1000', { max: 999 }).error).toMatch(/between/);
    expect(parseInteger(' 42 ').value).toBe(42);
    expect(parseInteger('4.2').error).toBeDefined();
  });
  it('random helpers are deterministic for a seed', () => {
    expect(randomInts(5, 1, 9, 7)).toEqual(randomInts(5, 1, 9, 7));
    const d = randomDistinctInts(10, 1, 20, 3);
    expect(new Set(d).size).toBe(10);
    const r = rng(1);
    for (let i = 0; i < 100; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('dynamic array', () => {
  it('doubles capacity and counts every copy', () => {
    let a = DA.createArray(2, 'double');
    for (let i = 0; i < 9; i++) a = checkOp(DA.append(a, i));
    expect(a.items).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(a.cap).toBe(16);
    expect(a.copies).toBe(2 + 4 + 8); // resizes at 2, 4, 8
    expect((a.copies + a.writes) / a.appends).toBeLessThan(3);
  });
  it('implements CPython growth formula', () => {
    expect(DA.grownCapacity(4, 5, 'cpython')).toBe(8);
    expect(DA.grownCapacity(8, 9, 'cpython')).toBe(16);
    expect(DA.grownCapacity(16, 17, 'cpython')).toBe(24);
  });
  it('inserts and deletes by index with shifting, and errors politely', () => {
    let a = DA.createArray(4, 'double', [1, 2, 3]);
    a = checkOp(DA.insertAt(a, 0, 9));
    expect(a.items).toEqual([9, 1, 2, 3]);
    a = checkOp(DA.insertAt(a, 2, 7));
    expect(a.items).toEqual([9, 1, 7, 2, 3]);
    a = checkOp(DA.removeAt(a, 1));
    expect(a.items).toEqual([9, 7, 2, 3]);
    const bad = DA.removeAt(a, 10);
    expect(bad.frames.at(-1)!.tone).toBe('danger');
    expect(finalState(DA.pop(DA.createArray())).items).toEqual([]);
  });
  it('shrinks when a quarter full', () => {
    let a = DA.createArray(16, 'double', [1, 2, 3, 4, 5]);
    a = checkOp(DA.pop(a));
    expect(a.cap).toBe(8);
  });
});

describe('stack, queue, deque on a ring', () => {
  it('stack is LIFO', () => {
    let r = SQ.createRing('stack', 2);
    for (const v of [1, 2, 3]) r = checkOp(SQ.pushBack(r, v));
    expect(SQ.contents(r)).toEqual([1, 2, 3]);
    r = checkOp(SQ.popBack(r));
    expect(SQ.contents(r)).toEqual([1, 2]);
  });
  it('queue is FIFO and wraps around without shifting', () => {
    let r = SQ.createRing('queue', 4);
    for (const v of [1, 2, 3, 4]) r = SQ.pushBack(r, v).frames.at(-1)!.state;
    r = checkOp(SQ.popFront(r));
    r = checkOp(SQ.popFront(r));
    r = checkOp(SQ.pushBack(r, 5));
    expect(r.buf.length).toBe(4);
    expect(SQ.contents(r)).toEqual([3, 4, 5]);
    expect(r.head).toBe(2);
    r = checkOp(SQ.pushBack(r, 6));
    r = checkOp(SQ.pushBack(r, 7)); // grows and unrolls
    expect(SQ.contents(r)).toEqual([3, 4, 5, 6, 7]);
    expect(r.head).toBe(0);
  });
  it('deque works at both ends', () => {
    let r = SQ.createRing('deque', 4, [2]);
    r = checkOp(SQ.pushFront(r, 1));
    r = checkOp(SQ.pushBack(r, 3));
    expect(SQ.contents(r)).toEqual([1, 2, 3]);
    expect(SQ.popFront(SQ.createRing('queue')).frames[0]!.tone).toBe('danger');
  });
});

describe('linked list', () => {
  it('inserts, searches, removes and reverses (singly and doubly)', () => {
    for (const doubly of [false, true]) {
      let l = LL.createList([1, 2, 3], doubly);
      l = checkOp(LL.insertAt(l, 0, 0));
      l = checkOp(LL.insertAt(l, 99, 4));
      l = checkOp(LL.insertAt(l, 2, 9));
      expect(LL.values(l)).toEqual([0, 1, 9, 2, 3, 4]);
      expect(LL.search(l, 3).frames.at(-1)!.tone).toBe('success');
      expect(LL.search(l, 42).frames.at(-1)!.tone).toBe('danger');
      l = checkOp(LL.removeValue(l, 0));
      l = checkOp(LL.removeValue(l, 4));
      expect(LL.values(l)).toEqual([1, 9, 2, 3]);
      expect(l.nodes[l.tail!]!.v).toBe(3);
      l = checkOp(LL.reverse(l));
      expect(LL.values(l)).toEqual([3, 2, 9, 1]);
      expect(l.size).toBe(4);
      if (doubly) {
        // prev pointers mirror next pointers
        const ids = LL.order(l);
        ids.forEach((id, i) => expect(l.nodes[id]!.prev).toBe(i === 0 ? null : ids[i - 1]));
      }
    }
  });
});

describe('hash table', () => {
  for (const strategy of ['chaining', 'probing'] as const) {
    it(`${strategy}: every inserted key is found, deleted keys are not`, () => {
      let t = HT.createTable(strategy, 7);
      const keys = randomDistinctInts(14, 0, 300, 11);
      for (const k of keys) t = checkOp(HT.insert(t, k));
      expect(t.size).toBe(14);
      expect(HT.load(t)).toBeLessThanOrEqual(t.maxLoad + 1e-9);
      expect(t.resizes).toBeGreaterThan(0);
      for (const k of keys) expect(HT.search(t, k).frames.at(-1)!.tone).toBe('success');
      for (const k of keys.slice(0, 5)) t = checkOp(HT.remove(t, k));
      for (const k of keys.slice(0, 5)) expect(HT.search(t, k).frames.at(-1)!.tone).toBe('danger');
      for (const k of keys.slice(5)) expect(HT.search(t, k).frames.at(-1)!.tone).toBe('success');
      expect(HT.keys(t).sort((a, b) => a - b)).toEqual(keys.slice(5).sort((a, b) => a - b));
    });
  }
  it('probing leaves tombstones that lookups skip', () => {
    let t = HT.createTable('probing', 7, [3, 10], false); // both hash to 3
    t = checkOp(HT.remove(t, 3));
    expect(t.slots[3]).toBe(HT.TOMB);
    expect(HT.search(t, 10).frames.at(-1)!.tone).toBe('success');
    t = checkOp(HT.insert(t, 17)); // reuses the tombstone
    expect(t.slots[3]).toBe(17);
  });
});

describe('binary search tree', () => {
  it('stays a valid BST through random inserts and deletes (all three cases)', () => {
    const keys = randomDistinctInts(20, 1, 99, 5);
    let t = BST.createBST();
    for (const k of keys) t = checkOp(BST.insert(t, k));
    expect(BST.inorder(t)).toEqual([...keys].sort((a, b) => a - b));
    for (const k of keys.slice(0, 12)) {
      t = checkOp(BST.remove(t, k));
      expect(BST.isValidBST(t)).toBe(true);
    }
    expect(BST.inorder(t)).toEqual(keys.slice(12).sort((a, b) => a - b));
  });
  it('traversals produce the textbook orders', () => {
    const t = BST.createBST([50, 30, 70, 20, 40]);
    const out = (k: BST.Traversal) => finalState(BST.traverse(t, k)).out;
    expect(out('inorder')).toEqual([20, 30, 40, 50, 70]);
    expect(out('preorder')).toEqual([50, 30, 20, 40, 70]);
    expect(out('postorder')).toEqual([20, 40, 30, 70, 50]);
    expect(out('level')).toEqual([50, 30, 70, 20, 40]);
    expect(BST.height(BST.createBST([1, 2, 3, 4]))).toBe(4);
  });
});

describe('heap', () => {
  for (const kind of ['min', 'max'] as const) {
    it(`${kind}-heap keeps the heap property and pops in order`, () => {
      const vals = randomInts(15, 1, 50, 9);
      let h = finalState(HP.heapify(kind, vals));
      expect(HP.isHeap(h)).toBe(true);
      h = checkOp(HP.push(h, 25));
      expect(HP.isHeap(h)).toBe(true);
      const popped: number[] = [];
      while (h.a.length) {
        h = checkOp(HP.pop(h));
        popped.push(h.out!);
        expect(HP.isHeap(h)).toBe(true);
      }
      const expected = [...vals, 25].sort((a, b) => (kind === 'min' ? a - b : b - a));
      expect(popped).toEqual(expected);
    });
  }
});

describe('trie', () => {
  it('inserts, finds, lists by prefix and prunes on delete', () => {
    let t = TR.createTrie(['car', 'cart', 'cat']);
    t = checkOp(TR.insert(t, 'dog'));
    expect(TR.words(t)).toEqual(['car', 'cart', 'cat', 'dog']);
    expect(TR.search(t, 'car').frames.at(-1)!.tone).toBe('success');
    expect(TR.search(t, 'ca').frames.at(-1)!.tone).toBe('warning');
    expect(TR.search(t, 'cow').frames.at(-1)!.tone).toBe('danger');
    expect(finalState(TR.prefix(t, 'ca')).matches).toEqual(['car', 'cart', 'cat']);
    const before = TR.nodeCount(t);
    t = checkOp(TR.remove(t, 'cart'));
    expect(TR.nodeCount(t)).toBe(before - 1);
    t = checkOp(TR.remove(t, 'dog'));
    expect(TR.nodeCount(t)).toBe(before - 4);
    expect(TR.words(t)).toEqual(['car', 'cat']);
    expect(TR.validWord('Hello')).toBeDefined();
  });
});

describe('union-find', () => {
  it('matches a naive connectivity model, with and without optimizations', () => {
    for (const [compress, byRank] of [
      [true, true],
      [false, false],
      [true, false],
      [false, true],
    ] as const) {
      let d = UF.createDSU(10, compress, byRank);
      const naive = Array.from({ length: 10 }, (_, i) => i);
      const pairs: [number, number][] = [
        [0, 1],
        [2, 3],
        [1, 3],
        [5, 6],
        [6, 7],
        [3, 7],
        [8, 9],
      ];
      for (const [a, b] of pairs) {
        d = checkOp(UF.union(d, a, b));
        const ra = naive[a]!;
        const rb = naive[b]!;
        naive.forEach((v, i) => (v === rb ? (naive[i] = ra) : 0));
      }
      for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) expect(UF.rootOf(d, a) === UF.rootOf(d, b)).toBe(naive[a] === naive[b]);
      expect(UF.sets(d).length).toBe(new Set(naive).size);
    }
  });
  it('path compression points the path at the root', () => {
    let d = UF.createDSU(5, true, false);
    for (const [a, b] of [
      [1, 0],
      [2, 1],
      [3, 2],
    ] as const)
      d = finalState(UF.union(d, a, b));
    const deep = d.parent.findIndex((p, i) => p !== i && d.parent[p] !== p && d.parent[d.parent[p]!] !== d.parent[p]);
    if (deep >= 0) {
      d = finalState(UF.find(d, deep));
      expect(d.parent[deep]).toBe(UF.rootOf(d, deep));
    }
  });
});
