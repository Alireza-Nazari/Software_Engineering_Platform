/**
 * Replication-lag model: a leader applies writes immediately and ships them to two followers
 * that apply them after a fixed lag. A client writes, then reads through a routing policy.
 * Detects read-your-writes and monotonic-reads violations. Pure. Owner: lab-sys.
 */

export type Replica = 'leader' | 'f1' | 'f2';
export type Policy = 'round-robin' | 'leader' | 'sticky' | 'sync';

export interface Lags {
  f1: number;
  f2: number;
}

export interface Write {
  id: number;
  /** Time the client sends the write (ms). */
  t: number;
  value: string;
}

export const WRITES: Write[] = [
  { id: 1, t: 0, value: 'Ana' },
  { id: 2, t: 500, value: 'Ana Silva' },
];

/** Times at which the same client reads its profile name. */
export const READS = [150, 650, 900, 1250];

export type Event =
  | { kind: 'write'; t: number; write: Write; ackAt: number }
  | { kind: 'apply'; t: number; replica: 'f1' | 'f2'; write: Write }
  | { kind: 'read'; t: number; replica: Replica; seen: Write | null; latestOwn: Write | null; stale: boolean; nonMonotonic: boolean };

export const POLICY_LABEL: Record<Policy, string> = {
  'round-robin': 'Any follower',
  leader: 'Leader after write',
  sticky: 'Sticky follower',
  sync: 'Synchronous replication',
};

/** When the client's write is acknowledged and when each write reaches each replica. */
function timing(w: Write, lags: Lags, policy: Policy) {
  const f1 = w.t + lags.f1;
  const f2 = w.t + lags.f2;
  const ackAt = policy === 'sync' ? Math.max(f1, f2) : w.t;
  return { f1, f2, ackAt };
}

export function routeRead(policy: Policy, i: number): Replica {
  switch (policy) {
    case 'round-robin':
    case 'sync':
      return i % 2 === 0 ? 'f1' : 'f2';
    case 'leader':
      return 'leader';
    case 'sticky':
      return 'f2';
  }
}

export function simulate(lags: Lags, policy: Policy): Event[] {
  const events: Event[] = [];
  const applied: Record<Replica, { at: number; write: Write }[]> = { leader: [], f1: [], f2: [] };
  // A client cannot start the next action before its previous write is acknowledged.
  let clock = 0;
  const writes = WRITES.map((w) => {
    const start = Math.max(w.t, clock);
    const ww = { ...w, t: start };
    const tm = timing(ww, lags, policy);
    clock = tm.ackAt;
    return { w: ww, tm };
  });
  for (const { w, tm } of writes) {
    events.push({ kind: 'write', t: w.t, write: w, ackAt: tm.ackAt });
    applied.leader.push({ at: w.t, write: w });
    applied.f1.push({ at: tm.f1, write: w });
    applied.f2.push({ at: tm.f2, write: w });
    events.push({ kind: 'apply', t: tm.f1, replica: 'f1', write: w });
    events.push({ kind: 'apply', t: tm.f2, replica: 'f2', write: w });
  }
  let lastSeenId = 0;
  READS.forEach((rt0, i) => {
    // reads are shifted if a synchronous write had not been acknowledged yet
    const prior = writes.filter((x) => x.w.t <= rt0);
    const rt = Math.max(rt0, ...prior.map((x) => x.tm.ackAt));
    const replica = routeRead(policy, i);
    const visible = applied[replica].filter((a) => a.at <= rt).map((a) => a.write);
    const seen = visible.length ? visible.reduce((a, b) => (b.id > a.id ? b : a)) : null;
    const own = writes.filter((x) => x.tm.ackAt <= rt).map((x) => x.w);
    const latestOwn = own.length ? own.reduce((a, b) => (b.id > a.id ? b : a)) : null;
    const seenId = seen?.id ?? 0;
    const stale = latestOwn !== null && seenId < latestOwn.id;
    const nonMonotonic = seenId < lastSeenId;
    lastSeenId = Math.max(lastSeenId, seenId);
    events.push({ kind: 'read', t: rt, replica, seen, latestOwn, stale, nonMonotonic });
  });
  return events.sort((a, b) => a.t - b.t || order(a) - order(b));
}

function order(e: Event) {
  return e.kind === 'write' ? 0 : e.kind === 'apply' ? 1 : 2;
}

export function summary(events: Event[]) {
  const reads = events.filter((e): e is Extract<Event, { kind: 'read' }> => e.kind === 'read');
  const writes = events.filter((e): e is Extract<Event, { kind: 'write' }> => e.kind === 'write');
  return {
    staleReads: reads.filter((r) => r.stale).length,
    nonMonotonic: reads.filter((r) => r.nonMonotonic).length,
    reads: reads.length,
    maxWriteLatency: Math.max(0, ...writes.map((w) => w.ackAt - w.t)),
    leaderReads: reads.filter((r) => r.replica === 'leader').length,
  };
}
