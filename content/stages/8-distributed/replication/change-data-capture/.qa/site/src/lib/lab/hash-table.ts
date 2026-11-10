/**
 * Hash table with separate chaining or open addressing (linear probing, tombstones), load
 * factor and resizing. Integer keys, h(k) = k mod m (CPython's hash() of a small int is the int
 * itself). Pure step generators. Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export type Strategy = 'chaining' | 'probing';
export const TOMB = 'DEL' as const;
export type Slot = number | null | typeof TOMB;

export interface HashTable {
  strategy: Strategy;
  m: number;
  chains: number[][];
  slots: Slot[];
  size: number;
  /** Tombstones currently in `slots` (probing only). */
  tombs: number;
  maxLoad: number;
  resizes: number;
  autoResize: boolean;
}

export const HT_MAX_M = 32;

export function createTable(strategy: Strategy = 'chaining', m = 7, keys: number[] = [], autoResize = true): HashTable {
  let t: HashTable = {
    strategy,
    m,
    chains: Array.from({ length: m }, () => []),
    slots: Array.from({ length: m }, () => null),
    size: 0,
    tombs: 0,
    maxLoad: strategy === 'chaining' ? 1 : 2 / 3,
    resizes: 0,
    autoResize,
  };
  for (const k of keys) t = rawInsert(t, k);
  return t;
}

export function hashOf(k: number, m: number): number {
  return ((k % m) + m) % m;
}

export function load(t: HashTable): number {
  return t.size / t.m;
}

/** Insert without recording (used to build tables and to rehash). */
function rawInsert(src: HashTable, k: number): HashTable {
  const t = src;
  const h = hashOf(k, t.m);
  if (t.strategy === 'chaining') {
    if (!t.chains[h]!.includes(k)) {
      t.chains[h]!.push(k);
      t.size++;
    }
    return t;
  }
  for (let i = 0; i < t.m; i++) {
    const j = (h + i) % t.m;
    const s = t.slots[j];
    if (s === k) return t;
    if (s === null || s === TOMB) {
      if (s === TOMB) t.tombs--;
      t.slots[j] = k;
      t.size++;
      return t;
    }
  }
  return t;
}

export function keys(t: HashTable): number[] {
  return t.strategy === 'chaining' ? t.chains.flat() : (t.slots.filter((s) => typeof s === 'number') as number[]);
}

function nextM(m: number): number {
  // Keep m odd-ish and small: double plus one (7 → 15 → 31), capped.
  return Math.min(HT_MAX_M, m * 2 + 1);
}

function resize(s: HashTable, rec: Recorder<HashTable>) {
  const old = keys(s);
  const newM = nextM(s.m);
  rec.add(`Load factor ${load(s).toFixed(2)} is above ${s.maxLoad.toFixed(2)}: grow from ${s.m} to ${newM} buckets.`, {
    detail: 'Every key must be rehashed, because its bucket depends on m. This costs O(n) once, and keeps chains (or probe runs) short, so operations stay O(1) on average.',
    tone: 'warning',
  });
  s.m = newM;
  s.chains = Array.from({ length: newM }, () => []);
  s.slots = Array.from({ length: newM }, () => null);
  s.size = 0;
  s.tombs = 0;
  s.resizes++;
  for (const k of old) {
    rawInsert(s, k);
    const h = hashOf(k, newM);
    if (old.length <= 10) rec.add(`Rehash ${k}: ${k} mod ${newM} = ${h}.`, { marks: { [`b:${h}`]: 'new' } });
  }
  if (old.length > 10) rec.add(`Rehashed all ${old.length} keys into ${newM} buckets.`, { tone: 'info' });
  rec.add(`Resize done. Load factor is now ${load(s).toFixed(2)}.`, { tone: 'success' });
}

function hashStep(s: HashTable, rec: Recorder<HashTable>, k: number, verb: string) {
  const h = hashOf(k, s.m);
  rec.add(`${verb}(${k}): hash(${k}) mod ${s.m} = ${h}.`, { detail: 'The hash picks the bucket directly; that is why lookups do not scan the whole table.', marks: { [`b:${h}`]: 'active' } });
  return h;
}

export function insert(src: HashTable, k: number): Op<HashTable> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const h = hashStep(s, rec, k, 'insert');
  if (s.strategy === 'chaining') {
    const chain = s.chains[h]!;
    for (let j = 0; j < chain.length; j++) {
      if (chain[j] === k) {
        rec.add(`${k} is already in bucket ${h}: a set keeps one copy (a dict would overwrite the value).`, { tone: 'info', marks: { [`b:${h}`]: 'active', [`e:${h}:${j}`]: 'found' } });
        return rec.op(`insert ${k}`);
      }
      rec.add(`Collision: bucket ${h} already holds ${chain[j]}. Compare: ${chain[j]} ≠ ${k}.`, { marks: { [`b:${h}`]: 'active', [`e:${h}:${j}`]: 'compare' } });
    }
    chain.push(k);
    s.size++;
    rec.add(`Append ${k} to the chain of bucket ${h} (length ${chain.length}).`, { tone: 'success', marks: { [`b:${h}`]: 'active', [`e:${h}:${chain.length - 1}`]: 'new' } });
  } else {
    let firstTomb = -1;
    let placed = false;
    for (let i = 0; i < s.m; i++) {
      const j = (h + i) % s.m;
      const slot = s.slots[j];
      if (slot === k) {
        rec.add(`Slot ${j} already holds ${k}: nothing to insert.`, { tone: 'info', marks: { [`b:${j}`]: 'found' } });
        return rec.op(`insert ${k}`);
      }
      if (slot === TOMB) {
        if (firstTomb < 0) firstTomb = j;
        rec.add(`Slot ${j} is a tombstone (a deleted key). Remember it, but keep probing: ${k} might be further along.`, { marks: { [`b:${j}`]: 'compare' } });
        continue;
      }
      if (slot === null) {
        const target = firstTomb >= 0 ? firstTomb : j;
        if (s.slots[target] === TOMB) s.tombs--;
        s.slots[target] = k;
        s.size++;
        rec.add(firstTomb >= 0 ? `Slot ${j} is empty, so ${k} is absent. Reuse the first tombstone at slot ${target}.` : `Slot ${j} is empty: store ${k} there${i ? ` after ${i} probe${i > 1 ? 's' : ''}` : ''}.`, {
          tone: 'success',
          marks: { [`b:${target}`]: 'new' },
        });
        placed = true;
        break;
      }
      rec.add(`Collision: slot ${j} holds ${slot}. Linear probing tries the next slot, ${(j + 1) % s.m}.`, { detail: 'Runs of occupied slots grow and merge (primary clustering), which is why open addressing keeps the load factor lower.', marks: { [`b:${j}`]: 'compare' } });
    }
    if (!placed) {
      if (firstTomb >= 0) {
        s.slots[firstTomb] = k;
        s.tombs--;
        s.size++;
        rec.add(`No empty slot, but a tombstone at ${firstTomb} can be reused.`, { tone: 'success', marks: { [`b:${firstTomb}`]: 'new' } });
      } else {
        rec.add('Every slot is occupied: the table must grow before it can accept another key.', { tone: 'danger' });
        if (s.autoResize && s.m < HT_MAX_M) {
          resize(s, rec);
          rawInsert(s, k);
          rec.add(`Insert ${k} into the bigger table at slot ${s.slots.indexOf(k)}.`, { tone: 'success', marks: { [`b:${s.slots.indexOf(k)}`]: 'new' } });
        }
        return rec.op(`insert ${k}`);
      }
    }
  }
  if (s.autoResize && load(s) > s.maxLoad && s.m < HT_MAX_M) resize(s, rec);
  return rec.op(`insert ${k}`);
}

export function search(src: HashTable, k: number): Op<HashTable> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const h = hashStep(s, rec, k, 'lookup');
  if (s.strategy === 'chaining') {
    const chain = s.chains[h]!;
    for (let j = 0; j < chain.length; j++) {
      if (chain[j] === k) {
        rec.add(`Found ${k} in bucket ${h} after ${j + 1} comparison${j ? 's' : ''}.`, { tone: 'success', marks: { [`b:${h}`]: 'active', [`e:${h}:${j}`]: 'found' } });
        return rec.op(`lookup ${k}`);
      }
      rec.add(`${chain[j]} ≠ ${k}: next entry in the chain.`, { marks: { [`b:${h}`]: 'active', [`e:${h}:${j}`]: 'compare' } });
    }
    rec.add(`End of chain: ${k} is not in the table (KeyError for a dict, False for "in").`, { tone: 'danger', marks: { [`b:${h}`]: 'active' } });
    return rec.op(`lookup ${k}`);
  }
  for (let i = 0; i < s.m; i++) {
    const j = (h + i) % s.m;
    const slot = s.slots[j];
    if (slot === k) {
      rec.add(`Found ${k} at slot ${j} after ${i + 1} probe${i ? 's' : ''}.`, { tone: 'success', marks: { [`b:${j}`]: 'found' } });
      return rec.op(`lookup ${k}`);
    }
    if (slot === null) {
      rec.add(`Slot ${j} is empty: ${k} would have been placed here or earlier, so it is absent.`, { tone: 'danger', marks: { [`b:${j}`]: 'active' } });
      return rec.op(`lookup ${k}`);
    }
    rec.add(slot === TOMB ? `Slot ${j} is a tombstone: keep probing (do not stop at deleted slots).` : `Slot ${j} holds ${slot} ≠ ${k}: probe slot ${(j + 1) % s.m}.`, { marks: { [`b:${j}`]: 'compare' } });
  }
  rec.add(`Probed every slot: ${k} is absent.`, { tone: 'danger' });
  return rec.op(`lookup ${k}`);
}

export function remove(src: HashTable, k: number): Op<HashTable> {
  const s = clone(src);
  const rec = new Recorder(() => clone(s));
  const h = hashStep(s, rec, k, 'delete');
  if (s.strategy === 'chaining') {
    const chain = s.chains[h]!;
    const j = chain.indexOf(k);
    chain.forEach((v, i) => {
      if (i < (j < 0 ? chain.length : j)) rec.add(`${v} ≠ ${k}: next entry.`, { marks: { [`b:${h}`]: 'active', [`e:${h}:${i}`]: 'compare' } });
    });
    if (j < 0) {
      rec.add(`${k} is not in bucket ${h}: nothing to delete (KeyError).`, { tone: 'danger' });
      return rec.op(`delete ${k}`);
    }
    rec.add(`Found ${k}. Unlink it from the chain.`, { marks: { [`b:${h}`]: 'active', [`e:${h}:${j}`]: 'removed' } });
    chain.splice(j, 1);
    s.size--;
    rec.add(`Deleted. Size ${s.size}, load factor ${load(s).toFixed(2)}.`, { tone: 'success' });
    return rec.op(`delete ${k}`);
  }
  for (let i = 0; i < s.m; i++) {
    const j = (h + i) % s.m;
    const slot = s.slots[j];
    if (slot === k) {
      rec.add(`Found ${k} at slot ${j}.`, { marks: { [`b:${j}`]: 'removed' } });
      s.slots[j] = TOMB;
      s.size--;
      s.tombs++;
      rec.add(`Replace it with a tombstone, not an empty slot.`, {
        detail: 'If the slot became empty, a later lookup for a key that probed past it would stop early and wrongly report "absent". Tombstones are cleared at the next resize.',
        tone: 'success',
        marks: { [`b:${j}`]: 'visited' },
      });
      return rec.op(`delete ${k}`);
    }
    if (slot === null) {
      rec.add(`Slot ${j} is empty: ${k} is not in the table.`, { tone: 'danger', marks: { [`b:${j}`]: 'active' } });
      return rec.op(`delete ${k}`);
    }
    rec.add(`Slot ${j} holds ${slot === TOMB ? 'a tombstone' : slot}: keep probing.`, { marks: { [`b:${j}`]: 'compare' } });
  }
  rec.add(`${k} is not in the table.`, { tone: 'danger' });
  return rec.op(`delete ${k}`);
}

export type { Mark };
