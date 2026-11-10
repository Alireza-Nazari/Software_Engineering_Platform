/**
 * Trie (prefix tree) of lowercase words: insert, search, prefix search (autocomplete) and
 * delete with pruning. Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export interface TNode {
  ch: string;
  end: boolean;
  kids: Record<string, number>;
}

export interface Trie {
  nodes: Record<number, TNode>;
  seq: number;
  /** Words found by the last prefix search. */
  matches: string[];
}

export const TRIE_MAX_NODES = 40;

export function createTrie(words: string[] = []): Trie {
  const t: Trie = { nodes: { 0: { ch: '', end: false, kids: {} } }, seq: 0, matches: [] };
  for (const w of words) {
    let c = 0;
    for (const ch of w) {
      const n = t.nodes[c]!;
      if (n.kids[ch] === undefined) {
        n.kids[ch] = ++t.seq;
        t.nodes[t.seq] = { ch, end: false, kids: {} };
      }
      c = n.kids[ch]!;
    }
    t.nodes[c]!.end = true;
  }
  return t;
}

export function validWord(w: string): string | undefined {
  if (!w) return 'Type a word first.';
  if (!/^[a-z]+$/.test(w)) return 'Use lowercase letters a–z only.';
  if (w.length > 10) return 'Keep words to 10 letters so the tree fits.';
  return undefined;
}

/** Children sorted alphabetically (for layout and listing). */
export function children(t: Trie, id: number): number[] {
  const kids = t.nodes[id]!.kids;
  return Object.keys(kids)
    .sort()
    .map((k) => kids[k]!);
}

export function words(t: Trie, id = 0, prefix = ''): string[] {
  const n = t.nodes[id]!;
  const out = n.end ? [prefix] : [];
  for (const c of children(t, id)) out.push(...words(t, c, prefix + t.nodes[c]!.ch));
  return out;
}

export function nodeCount(t: Trie): number {
  return Object.keys(t.nodes).length;
}

export function insert(src: Trie, w: string): Op<Trie> {
  const s = clone(src);
  s.matches = [];
  const rec = new Recorder(() => clone(s));
  const need = [...w].length;
  if (nodeCount(s) + need > TRIE_MAX_NODES + 1) {
    rec.add(`The explorer keeps at most ${TRIE_MAX_NODES} nodes. Delete a word first.`, { tone: 'danger' });
    return rec.op(`insert ${w}`);
  }
  let c = 0;
  const path: Record<string, Mark> = { 0: 'path' };
  rec.add(`insert("${w}"): start at the root, which stands for the empty prefix.`, { marks: { 0: 'active' } });
  [...w].forEach((ch, i) => {
    const n = s.nodes[c]!;
    if (n.kids[ch] !== undefined) {
      c = n.kids[ch]!;
      rec.add(`'${ch}' already exists below "${w.slice(0, i)}": follow it. The prefix "${w.slice(0, i + 1)}" is shared.`, { marks: { ...path, [c]: 'active' } });
    } else {
      const id = ++s.seq;
      s.nodes[id] = { ch, end: false, kids: {} };
      n.kids[ch] = id;
      c = id;
      rec.add(`No child '${ch}' below "${w.slice(0, i)}": create a node for it.`, { marks: { ...path, [c]: 'new' } });
    }
    path[c] = 'path';
  });
  if (s.nodes[c]!.end) {
    rec.add(`"${w}" was already stored (its last node is marked as a word end).`, { tone: 'info', marks: { ...path, [c]: 'found' } });
  } else {
    s.nodes[c]!.end = true;
    rec.add(`Mark the node for '${w.at(-1)}' as the end of a word. Cost: O(length of the word), independent of how many words are stored.`, { tone: 'success', marks: { ...path, [c]: 'found' } });
  }
  return rec.op(`insert ${w}`);
}

function walk(s: Trie, rec: Recorder<Trie>, w: string, verb: string): { id: number | null; path: Record<string, Mark> } {
  let c = 0;
  const path: Record<string, Mark> = { 0: 'path' };
  rec.add(`${verb}("${w}"): start at the root.`, { marks: { 0: 'active' } });
  for (let i = 0; i < w.length; i++) {
    const ch = w[i]!;
    const nx = s.nodes[c]!.kids[ch];
    if (nx === undefined) {
      rec.add(`No child '${ch}' below "${w.slice(0, i)}": no stored word starts with "${w.slice(0, i + 1)}".`, { tone: 'danger', marks: { ...path, [c]: 'compare' } });
      return { id: null, path };
    }
    c = nx;
    rec.add(`Follow '${ch}'.`, { marks: { ...path, [c]: 'active' } });
    path[c] = 'path';
  }
  return { id: c, path };
}

export function search(src: Trie, w: string): Op<Trie> {
  const s = clone(src);
  s.matches = [];
  const rec = new Recorder(() => clone(s));
  const { id, path } = walk(s, rec, w, 'search');
  if (id === null) return rec.op(`search ${w}`);
  if (s.nodes[id]!.end) rec.add(`The node is marked as a word end: "${w}" is in the trie.`, { tone: 'success', marks: { ...path, [id]: 'found' } });
  else rec.add(`The path exists but the last node is not a word end: "${w}" is only a prefix of stored words.`, { tone: 'warning', marks: { ...path, [id]: 'compare' } });
  return rec.op(`search ${w}`);
}

export function prefix(src: Trie, p: string): Op<Trie> {
  const s = clone(src);
  s.matches = [];
  const rec = new Recorder(() => clone(s));
  const { id, path } = walk(s, rec, p, 'starts_with');
  if (id === null) return rec.op(`prefix ${p}`);
  const sub: Record<string, Mark> = {};
  const collect = (n: number) => {
    sub[n] = 'visited';
    for (const c of children(s, n)) collect(c);
  };
  collect(id);
  s.matches = words(s, id, p);
  rec.add(`Every word below this node starts with "${p}". Collect them with a depth-first walk of the subtree: ${s.matches.length} match${s.matches.length === 1 ? '' : 'es'}.`, {
    detail: 'This is autocomplete: finding the prefix costs O(len(prefix)); listing results costs the size of the subtree, not of the whole dictionary.',
    tone: 'success',
    marks: { ...sub, ...path, [id]: 'found' },
  });
  return rec.op(`prefix ${p}`);
}

export function remove(src: Trie, w: string): Op<Trie> {
  const s = clone(src);
  s.matches = [];
  const rec = new Recorder(() => clone(s));
  const { id, path } = walk(s, rec, w, 'delete');
  if (id === null) return rec.op(`delete ${w}`);
  if (!s.nodes[id]!.end) {
    rec.add(`"${w}" is not stored (the node is not a word end). Nothing to delete.`, { tone: 'danger', marks: { ...path, [id]: 'compare' } });
    return rec.op(`delete ${w}`);
  }
  s.nodes[id]!.end = false;
  rec.add(`Clear the word-end mark on the last node.`, { marks: { ...path, [id]: 'removed' } });
  // Prune nodes that no longer lead to any word, bottom-up.
  const chain = [0];
  for (const ch of w) chain.push(s.nodes[chain.at(-1)!]!.kids[ch]!);
  for (let i = chain.length - 1; i > 0; i--) {
    const n = s.nodes[chain[i]!]!;
    if (n.end || Object.keys(n.kids).length > 0) {
      rec.add(`'${n.ch}' still leads to ${n.end ? 'a stored word' : 'other words'}: keep it and stop pruning.`, { tone: 'success', marks: { [chain[i]!]: 'found' } });
      return rec.op(`delete ${w}`);
    }
    const parentNode = s.nodes[chain[i - 1]!]!;
    delete parentNode.kids[n.ch];
    delete s.nodes[chain[i]!];
    rec.add(`'${n.ch}' has no children and ends no word: remove it.`, { marks: { [chain[i - 1]!]: 'active' } });
  }
  rec.add(`Pruned back to the root. "${w}" is gone and no dead branches remain.`, { tone: 'success' });
  return rec.op(`delete ${w}`);
}
