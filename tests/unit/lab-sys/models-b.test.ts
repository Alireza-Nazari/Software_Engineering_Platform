/** Unit tests for lab-sys explorer models (databases, distributed, architecture). Owner: lab-sys. */
import { describe, expect, it } from 'vitest';
import { plan, explainText, type IndexId } from '../../../src/components/explorers/query-plan/model';
import * as M from '../../../src/components/explorers/mvcc/model';
import { assign, buildRing, fnv1a, imbalance, loads, makeKeys, moved, NODE_NAMES, ownerOnRing } from '../../../src/components/explorers/consistent-hashing/model';
import { arrivalsBetween, fresh, simulate as simulateBucket, take } from '../../../src/components/explorers/token-bucket/model';
import { simulate as simulateRepl, summary } from '../../../src/components/explorers/replication-lag/model';
import { crash, currentLeader, initRaft, restart, tick, type RaftState } from '../../../src/components/explorers/raft/model';
import { estimate, PRESETS as EST } from '../../../src/components/explorers/estimation-calculator/model';
import { STYLES, mayDepend, styleById } from '../../../src/components/explorers/architecture-layers/model';

const ALL: Record<IndexId, boolean> = { users_email_idx: true, orders_status_idx: true, orders_user_id_idx: true, orders_created_at_idx: true };
const NONE: Record<IndexId, boolean> = { users_email_idx: false, orders_status_idx: false, orders_user_id_idx: false, orders_created_at_idx: false };

describe('query-plan model', () => {
  it('uses the unique index for a point lookup only when it exists', () => {
    expect(plan({ query: 'point', users: 1e5, selectivity: 0, indexes: ALL }).chosen.label).toBe('Index scan');
    expect(plan({ query: 'point', users: 1e5, selectivity: 0, indexes: NONE }).chosen.label).toBe('Sequential scan');
  });
  it('moves from index to bitmap to sequential scan as selectivity grows', () => {
    const at = (sel: number) => plan({ query: 'range', users: 1e5, selectivity: sel, indexes: ALL }).chosen.label;
    expect(at(0.000005)).toBe('Index scan');
    expect(at(0.01)).toBe('Bitmap scan');
    expect(at(1)).toBe('Sequential scan');
  });
  it('prefers a nested loop for few outer rows and a hash join for many', () => {
    expect(plan({ query: 'join', users: 1e5, selectivity: 0.0005, indexes: ALL }).chosen.label).toBe('Nested loop + index');
    expect(plan({ query: 'join', users: 1e5, selectivity: 0.5, indexes: ALL }).chosen.label).toBe('Hash join');
    expect(plan({ query: 'join', users: 1e5, selectivity: 0.0005, indexes: NONE }).chosen.label).toBe('Hash join');
  });
  it('reads the created_at index backwards for top-N', () => {
    const r = plan({ query: 'topn', users: 1e6, selectivity: 0, indexes: ALL });
    expect(r.chosen.label).toBe('Index scan backward');
    expect(explainText(r.chosen.plan)).toContain('Limit');
  });
});

describe('mvcc model', () => {
  it('hides uncommitted updates and keeps old snapshots stable', () => {
    let s = M.initialState();
    s = M.begin(s).state; // 101
    s = M.begin(s).state; // 102
    s = M.update(s, 101, 'alice', 80).state;
    expect(M.visibleRows(s, 102).find((t) => t.key === 'alice')!.value).toBe(100);
    expect(M.visibleRows(s, 101).find((t) => t.key === 'alice')!.value).toBe(80);
    s = M.commit(s, 101).state;
    expect(M.visibleRows(s, 102).find((t) => t.key === 'alice')!.value).toBe(100);
    expect(M.visibleRows(s, null).find((t) => t.key === 'alice')!.value).toBe(80);
    // the old version is still needed by 102, so vacuum keeps it
    expect(M.vacuum(s).state.tuples).toHaveLength(3);
    s = M.commit(s, 102).state;
    expect(M.vacuum(s).state.tuples).toHaveLength(2);
  });
  it('rejects a write-write conflict', () => {
    let s = M.initialState();
    s = M.begin(s).state;
    s = M.begin(s).state;
    s = M.update(s, 101, 'bob', 1).state;
    const r = M.update(s, 102, 'bob', 2);
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/BLOCKED/);
    s = M.commit(s, 101).state;
    expect(M.update(s, 102, 'bob', 2).message).toMatch(/serialize/);
  });
  it('rolls back inserts and lets vacuum remove them', () => {
    let s = M.begin(M.initialState()).state;
    s = M.insert(s, 101, 'carol', 5).state;
    s = M.abort(s, 101).state;
    expect(M.visibleRows(s, null).map((t) => t.key)).toEqual(['alice', 'bob']);
    expect(M.vacuum(s).state.tuples).toHaveLength(2);
  });
});

describe('consistent-hashing model', () => {
  it('hashes deterministically and finds the clockwise owner', () => {
    expect(fnv1a('a')).toBe(fnv1a('a'));
    expect(fnv1a('a')).not.toBe(fnv1a('b'));
    const ring = buildRing(['A', 'B'], 1);
    const last = ring.at(-1)!;
    expect(ownerOnRing(ring, last.pos + 1)).toEqual(ring[0]); // wraps around
  });
  it('moves far fewer keys than mod N when a server is added', () => {
    const keys = makeKeys(400);
    const before = assign(NODE_NAMES.slice(0, 4), 50, keys);
    const after = assign(NODE_NAMES.slice(0, 5), 50, keys);
    const ringMoved = moved(before.ring, after.ring);
    const modMoved = moved(before.modN, after.modN);
    expect(ringMoved).toBeLessThan(400 * 0.35);
    expect(modMoved).toBeGreaterThan(400 * 0.6);
    // keys only move to the new server
    for (const k of Object.keys(after.ring)) if (before.ring[k] !== after.ring[k]) expect(after.ring[k]).toBe('E');
  });
  it('balances better with more virtual nodes', () => {
    const keys = makeKeys(400);
    const nodes = NODE_NAMES.slice(0, 4);
    expect(imbalance(loads(nodes, assign(nodes, 100, keys).ring))).toBeLessThan(imbalance(loads(nodes, assign(nodes, 1, keys).ring)));
  });
});

describe('token-bucket model', () => {
  it('allows a burst up to capacity, then the refill rate', () => {
    const p = { capacity: 5, rate: 1 };
    const burst = simulateBucket(p, Array(8).fill(0));
    expect(burst.allowed).toBe(5);
    expect(burst.rejected).toBe(3);
    const d = take({ tokens: 0, last: 0 }, p, 0);
    expect(d.allowed).toBe(false);
    expect(d.retryAfterMs).toBe(1000);
    expect(take(fresh(p), p, 0).bucket.tokens).toBe(4);
  });
  it('limits long-run throughput to the rate', () => {
    const p = { capacity: 10, rate: 2 };
    const arr = arrivalsBetween('steady', 10, 0, 60_000);
    const r = simulateBucket(p, arr);
    expect(r.allowed).toBeGreaterThanOrEqual(2 * 60);
    expect(r.allowed).toBeLessThanOrEqual(2 * 60 + 10 + 1);
  });
  it('generates arrivals without duplicates across windows', () => {
    const a = [...arrivalsBetween('bursty', 3, 0, 4000), ...arrivalsBetween('bursty', 3, 4000, 8000)];
    expect(new Set(a).size).toBe(a.length);
    expect(arrivalsBetween('manual', 3, 0, 1000)).toEqual([]);
  });
});

describe('replication-lag model', () => {
  it('shows stale and non-monotonic reads with any-follower routing', () => {
    const s = summary(simulateRepl({ f1: 100, f2: 800 }, 'round-robin'));
    expect(s.staleReads).toBeGreaterThan(0);
    expect(s.nonMonotonic).toBeGreaterThan(0);
  });
  it('sticky is monotonic, leader and sync are fresh', () => {
    expect(summary(simulateRepl({ f1: 100, f2: 800 }, 'sticky')).nonMonotonic).toBe(0);
    expect(summary(simulateRepl({ f1: 100, f2: 800 }, 'leader')).staleReads).toBe(0);
    const sync = summary(simulateRepl({ f1: 100, f2: 800 }, 'sync'));
    expect(sync.staleReads).toBe(0);
    expect(sync.maxWriteLatency).toBe(800);
  });
  it('has no anomalies without lag', () => {
    const s = summary(simulateRepl({ f1: 0, f2: 0 }, 'round-robin'));
    expect(s.staleReads + s.nonMonotonic).toBe(0);
  });
});

describe('raft model', () => {
  const safe = (s: RaftState) => Object.values(s.leaders).every((ids) => ids.length === 1);
  it('elects exactly one leader and keeps election safety', () => {
    for (const seed of [1, 42, 99, 1234, 777]) {
      const s = tick(initRaft(5, seed), 1500);
      expect(s.nodes.filter((n) => n.role === 'leader')).toHaveLength(1);
      expect(safe(s)).toBe(true);
    }
  });
  it('re-elects after the leader crashes, in a higher term', () => {
    let s = tick(initRaft(5, 7), 1000);
    const old = currentLeader(s)!;
    s = crash(s, old.id);
    s = tick(s, 1500);
    const nu = currentLeader(s)!;
    expect(nu.id).not.toBe(old.id);
    expect(nu.term).toBeGreaterThan(old.term);
    expect(safe(s)).toBe(true);
    s = tick(restart(s, old.id), 500);
    expect(s.nodes.find((n) => n.id === old.id)!.role).toBe('follower');
  });
  it('cannot elect a leader without a majority', () => {
    let s = tick(initRaft(5, 3), 1000);
    for (const id of [1, 2, 3]) s = crash(s, id);
    s = tick(s, 3000);
    expect(s.nodes.filter((n) => n.up && n.role === 'leader')).toHaveLength(0);
  });
});

describe('estimation-calculator model', () => {
  it('computes QPS, storage and servers', () => {
    const e = estimate({ dau: 86_400_000, actionsPerUser: 1, readsPerWrite: 1, peakFactor: 2, objectBytes: 1000, retentionYears: 1, replication: 3, perServerQps: 100 });
    expect(e.avgQps).toBe(1000);
    expect(e.writeQps).toBe(500);
    expect(e.peakQps).toBe(2000);
    expect(e.storagePerDay).toBe(43_200_000 * 1000);
    expect(e.storageTotal).toBe(43_200_000 * 1000 * 365 * 3);
    expect(e.servers).toBe(20);
  });
  it('presets give finite results', () => {
    for (const p of EST) expect(Number.isFinite(estimate(p.input).storageTotal)).toBe(true);
  });
});

describe('architecture-layers model', () => {
  it('encodes the dependency rule', () => {
    const clean = styleById('clean');
    expect(mayDepend(clean, 'ctrl', 'ent')).toBe(true);
    expect(mayDepend(clean, 'ent', 'ctrl')).toBe(false);
    expect(mayDepend(clean, 'uc', 'sqlgw')).toBe(false);
    expect(mayDepend(clean, 'sqlgw', 'gw')).toBe(true);
    const hex = styleById('hexagonal');
    expect(mayDepend(hex, 'core', 'pg')).toBe(false);
    expect(mayDepend(hex, 'pg', 'outRepo')).toBe(true);
  });
  it('has consistent diagram data', () => {
    for (const s of STYLES) {
      const ids = new Set(s.nodes.map((n) => n.id));
      for (const [a, b] of s.deps) expect(ids.has(a) && ids.has(b)).toBe(true);
      for (const f of s.flow) expect(ids.has(f.from) && ids.has(f.to)).toBe(true);
      for (const n of s.nodes) {
        expect(n.x - n.w / 2).toBeGreaterThanOrEqual(0);
        expect(n.x + n.w / 2).toBeLessThanOrEqual(600);
      }
    }
  });
});
