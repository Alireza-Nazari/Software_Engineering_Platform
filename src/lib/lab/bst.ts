/**
 * Binary search tree: insert, search, delete (leaf / one child / two children via the in-order
 * successor) and the four traversals. Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export interface BNode {
  k: number;
  l: number | null;
  r: number | null;
}

export interface BST {
  nodes: Record<number, BNode>;
  root: number | null;
  seq: number;
  /** Output of the current traversal (shown under the tree). */
  out: number[];
}

export const BST_MAX = 31;

export function createBST(keys: number[] = []): BST {
  const t: BST = { nodes: {}, root: null, seq: 0, out: [] };
  for (const k of keys) rawInsert(t, k);
  return t;
}

function rawInsert(t: BST, k: number) {
  if (Object.keys(t.nodes).length >= BST_MAX) return;
  if (t.root === null) {
    t.root = ++t.seq;
    t.nodes[t.root] = { k, l: null, r: null };
    return;
  }
  let c = t.root;
  for (;;) {
    const n = t.nodes[c]!;
    if (k === n.k) return;
    const side = k < n.k ? 'l' : 'r';
    const nx = n[side];
    if (nx === null) {
      const id = ++t.seq;
      t.nodes[id] = { k, l: null, r: null };
      n[side] = id;
      return;
    }
    c = nx;
  }
}

export function size(t: BST): number {
  return Object.keys(t.nodes).length;
}

export function height(t: BST, id: number | null = t.root): number {
  if (id === null) return 0;
  const n = t.nodes[id]!;
  return 1 + Math.max(height(t, n.l), height(t, n.r));
}

export function inorder(t: BST, id: number | null = t.root, acc: number[] = []): number[] {
  if (id === null) return acc;
  const n = t.nodes[id]!;
  inorder(t, n.l, acc);
  acc.push(n.k);
  inorder(t, n.r, acc);
  return acc;
}

export function isValidBST(t: BST): boolean {
  const xs = inorder(t);
  return xs.every((x, i) => i === 0 || xs[i - 1]! < x);
}

export function insert(src: BST, k: number): Op<BST> {
  const s = clone(src);
  s.out = [];
  const rec = new Recorder(() => clone(s));
  if (size(s) >= BST_MAX) {
    rec.add(`The explorer keeps at most ${BST_MAX} nodes so the tree stays readable.`, { tone: 'danger' });
    return rec.op(`insert ${k}`);
  }
  if (s.root === null) {
    s.root = ++s.seq;
    s.nodes[s.root] = { k, l: null, r: null };
    rec.add(`The tree is empty: ${k} becomes the root.`, { tone: 'success', marks: { [s.root]: 'new' } });
    return rec.op(`insert ${k}`);
  }
  let c = s.root;
  const path: Record<string, Mark> = {};
  for (;;) {
    const n = s.nodes[c]!;
    if (k === n.k) {
      rec.add(`${k} is already in the tree. A set-like BST stores each key once.`, { tone: 'info', marks: { ...path, [c]: 'found' } });
      return rec.op(`insert ${k}`);
    }
    const side = k < n.k ? 'l' : 'r';
    rec.add(`${k} ${k < n.k ? '<' : '>'} ${n.k}: go ${side === 'l' ? 'left' : 'right'}.`, { marks: { ...path, [c]: 'compare' } });
    path[c] = 'path';
    const nx = n[side];
    if (nx === null) {
      const id = ++s.seq;
      s.nodes[id] = { k, l: null, r: null };
      n[side] = id;
      rec.add(`The ${side === 'l' ? 'left' : 'right'} child of ${n.k} is empty: attach ${k} there.`, { detail: `Cost = depth of the new node (${Object.keys(path).length}). Inserting sorted keys makes every node a right child: the tree degenerates into a list with O(n) height.`, tone: 'success', marks: { ...path, [id]: 'new' } });
      return rec.op(`insert ${k}`);
    }
    c = nx;
  }
}

export function search(src: BST, k: number): Op<BST> {
  const s = clone(src);
  s.out = [];
  const rec = new Recorder(() => clone(s));
  let c = s.root;
  const path: Record<string, Mark> = {};
  let steps = 0;
  while (c !== null) {
    const n = s.nodes[c]!;
    steps++;
    if (n.k === k) {
      rec.add(`Found ${k} after ${steps} comparison${steps > 1 ? 's' : ''}.`, { detail: 'Each comparison discards a whole subtree, so a balanced tree needs about log₂(n) of them.', tone: 'success', marks: { ...path, [c]: 'found' } });
      return rec.op(`search ${k}`);
    }
    rec.add(`${k} ${k < n.k ? '<' : '>'} ${n.k}: the key can only be in the ${k < n.k ? 'left' : 'right'} subtree.`, { marks: { ...path, [c]: 'compare' } });
    path[c] = 'path';
    c = k < n.k ? n.l : n.r;
  }
  rec.add(`Fell off the tree at an empty child: ${k} is not present (${steps} comparisons).`, { tone: 'danger', marks: path });
  return rec.op(`search ${k}`);
}

export function remove(src: BST, k: number): Op<BST> {
  const s = clone(src);
  s.out = [];
  const rec = new Recorder(() => clone(s));
  let parent: number | null = null;
  let c = s.root;
  const path: Record<string, Mark> = {};
  while (c !== null && s.nodes[c]!.k !== k) {
    const n = s.nodes[c]!;
    rec.add(`${k} ${k < n.k ? '<' : '>'} ${n.k}: go ${k < n.k ? 'left' : 'right'}.`, { marks: { ...path, [c]: 'compare' } });
    path[c] = 'path';
    parent = c;
    c = k < n.k ? n.l : n.r;
  }
  if (c === null) {
    rec.add(`${k} is not in the tree: nothing to delete.`, { tone: 'danger', marks: path });
    return rec.op(`delete ${k}`);
  }
  const target = c;
  const n = s.nodes[target]!;
  const replaceChild = (p: number | null, old: number, nu: number | null) => {
    if (p === null) s.root = nu;
    else if (s.nodes[p]!.l === old) s.nodes[p]!.l = nu;
    else s.nodes[p]!.r = nu;
  };
  if (n.l === null || n.r === null) {
    const child = n.l ?? n.r;
    rec.add(child === null ? `Found ${k}. Case 1, a leaf: simply detach it.` : `Found ${k}. Case 2, one child: its child ${s.nodes[child]!.k} takes its place.`, {
      marks: { ...path, [target]: 'removed', ...(child !== null ? { [child]: 'active' } : {}) },
      tone: 'info',
    });
    replaceChild(parent, target, child);
    delete s.nodes[target];
    rec.add(`Deleted ${k}. The in-order sequence is still sorted, so the tree is still a valid BST.`, { tone: 'success', marks: child !== null ? { [child]: 'active' } : {} });
    return rec.op(`delete ${k}`);
  }
  rec.add(`Found ${k}. Case 3, two children: replace it with its in-order successor (the smallest key in the right subtree).`, { marks: { ...path, [target]: 'removed' }, tone: 'info' });
  let sp = target;
  let sc = n.r;
  const walk: Record<string, Mark> = {};
  while (s.nodes[sc]!.l !== null) {
    rec.add(`Successor search: ${s.nodes[sc]!.k} has a left child, go left.`, { marks: { [target]: 'removed', ...walk, [sc]: 'compare' } });
    walk[sc] = 'path';
    sp = sc;
    sc = s.nodes[sc]!.l!;
  }
  const succ = s.nodes[sc]!;
  rec.add(`${succ.k} has no left child: it is the successor.`, { marks: { [target]: 'removed', ...walk, [sc]: 'pivot' } });
  n.k = succ.k;
  rec.add(`Copy ${succ.k} into the node that held ${k}.`, { marks: { [target]: 'new', [sc]: 'removed' } });
  if (sp === target) s.nodes[sp]!.r = succ.r;
  else s.nodes[sp]!.l = succ.r;
  delete s.nodes[sc];
  rec.add(`Remove the successor's old node (it had at most a right child, so this is case 1 or 2). Done.`, { tone: 'success', marks: { [target]: 'new' } });
  return rec.op(`delete ${k}`);
}

export type Traversal = 'inorder' | 'preorder' | 'postorder' | 'level';

export const TRAVERSAL_LABEL: Record<Traversal, string> = {
  inorder: 'In-order (left, node, right)',
  preorder: 'Pre-order (node, left, right)',
  postorder: 'Post-order (left, right, node)',
  level: 'Level-order (breadth-first)',
};

export function traverse(src: BST, kind: Traversal): Op<BST> {
  const s = clone(src);
  s.out = [];
  const rec = new Recorder(() => clone(s));
  const done: Record<string, Mark> = {};
  const visit = (id: number) => {
    s.out.push(s.nodes[id]!.k);
    done[id] = 'visited';
    rec.add(`Visit ${s.nodes[id]!.k}.`, { marks: { ...done, [id]: 'found' } });
  };
  if (s.root === null) {
    rec.add('The tree is empty: nothing to visit.', { tone: 'danger' });
    return rec.op(kind);
  }
  rec.add(`${TRAVERSAL_LABEL[kind]}.`, { detail: kind === 'inorder' ? 'On a BST, in-order yields the keys in sorted order.' : kind === 'preorder' ? 'Pre-order copies a tree: inserting keys in this order rebuilds the same shape.' : kind === 'postorder' ? 'Post-order handles children before parents: used to delete or evaluate a tree.' : 'Level-order uses a queue and visits the tree one depth at a time.' });
  if (kind === 'level') {
    const q: number[] = [s.root];
    while (q.length) {
      const id = q.shift()!;
      visit(id);
      const n = s.nodes[id]!;
      if (n.l !== null) q.push(n.l);
      if (n.r !== null) q.push(n.r);
    }
  } else {
    const go = (id: number | null) => {
      if (id === null) return;
      const n = s.nodes[id]!;
      if (kind === 'preorder') visit(id);
      go(n.l);
      if (kind === 'inorder') visit(id);
      go(n.r);
      if (kind === 'postorder') visit(id);
    };
    go(s.root);
  }
  rec.add(`Done: ${s.out.join(', ')}. Every node visited once: O(n).`, { tone: 'success', marks: done });
  return rec.op(kind);
}
