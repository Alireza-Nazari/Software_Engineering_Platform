/**
 * MVCC model in the style of PostgreSQL: every row version (tuple) carries xmin (the creating
 * transaction) and xmax (the deleting/updating one). A snapshot decides which versions a
 * transaction can see. UPDATE = mark the old version dead + insert a new version. VACUUM
 * removes versions no snapshot can see. Snapshots are taken at BEGIN (repeatable-read style).
 * Pure; every operation returns a new state. Owner: lab-sys.
 */

export interface Tuple {
  ctid: number;
  key: string;
  value: number;
  xmin: number;
  xmax: number | null;
}

export interface Snapshot {
  /** Lowest transaction id still running when the snapshot was taken. */
  xmin: number;
  /** First transaction id not yet assigned at that time. */
  xmax: number;
  /** Transactions in progress at that time. */
  xip: number[];
}

export interface Tx {
  xid: number;
  status: 'active' | 'committed' | 'aborted';
  snapshot: Snapshot;
}

export interface MvccState {
  nextXid: number;
  nextCtid: number;
  tuples: Tuple[];
  txs: Tx[];
  /** Status of transactions that existed before the explorer started. */
  bootstrapXid: number;
}

export interface OpResult {
  state: MvccState;
  ok: boolean;
  message: string;
}

export function initialState(): MvccState {
  return {
    nextXid: 101,
    nextCtid: 3,
    bootstrapXid: 100,
    tuples: [
      { ctid: 1, key: 'alice', value: 100, xmin: 100, xmax: null },
      { ctid: 2, key: 'bob', value: 50, xmin: 100, xmax: null },
    ],
    txs: [],
  };
}

export function statusOf(s: MvccState, xid: number): 'active' | 'committed' | 'aborted' {
  if (xid <= s.bootstrapXid) return 'committed';
  return s.txs.find((t) => t.xid === xid)?.status ?? 'aborted';
}

/** Is a transaction's effect visible to a snapshot? (committed and not running at snapshot time) */
function committedFor(s: MvccState, xid: number, snap: Snapshot): boolean {
  if (xid >= snap.xmax) return false;
  if (snap.xip.includes(xid)) return false;
  return statusOf(s, xid) === 'committed';
}

/** PostgreSQL-style tuple visibility for transaction `self` with snapshot `snap`. */
export function isVisible(s: MvccState, t: Tuple, self: number | null, snap: Snapshot): boolean {
  const created = t.xmin === self ? true : committedFor(s, t.xmin, snap);
  if (!created) return false;
  if (t.xmax === null) return true;
  if (t.xmax === self) return false; // we deleted it ourselves
  return !committedFor(s, t.xmax, snap);
}

/** A snapshot of "now" for readers outside any transaction. */
export function currentSnapshot(s: MvccState): Snapshot {
  const active = s.txs.filter((t) => t.status === 'active').map((t) => t.xid);
  return { xmin: active.length ? Math.min(...active) : s.nextXid, xmax: s.nextXid, xip: active };
}

export function txOf(s: MvccState, xid: number): Tx | undefined {
  return s.txs.find((t) => t.xid === xid);
}

export function visibleRows(s: MvccState, xid: number | null): Tuple[] {
  const snap = xid === null ? currentSnapshot(s) : txOf(s, xid)!.snapshot;
  return s.tuples.filter((t) => isVisible(s, t, xid, snap));
}

export function begin(s: MvccState): OpResult {
  const xid = s.nextXid;
  const snap = currentSnapshot(s);
  const tx: Tx = { xid, status: 'active', snapshot: snap };
  return { state: { ...s, nextXid: xid + 1, txs: [...s.txs, tx] }, ok: true, message: `BEGIN: transaction ${xid} starts. Its snapshot sees everything committed before it; transactions ${snap.xip.length ? snap.xip.join(', ') : '(none)'} are still running and stay invisible to it.` };
}

function requireActive(s: MvccState, xid: number): Tx | string {
  const tx = txOf(s, xid);
  if (!tx) return `Transaction ${xid} does not exist.`;
  if (tx.status !== 'active') return `Transaction ${xid} is already ${tx.status}.`;
  return tx;
}

export function insert(s: MvccState, xid: number, key: string, value: number): OpResult {
  const tx = requireActive(s, xid);
  if (typeof tx === 'string') return { state: s, ok: false, message: tx };
  if (visibleRows(s, xid).some((t) => t.key === key)) return { state: s, ok: false, message: `ERROR: a row for ${key} already exists (duplicate key).` };
  const t: Tuple = { ctid: s.nextCtid, key, value, xmin: xid, xmax: null };
  return { state: { ...s, nextCtid: s.nextCtid + 1, tuples: [...s.tuples, t] }, ok: true, message: `INSERT: new tuple (${t.ctid}) with xmin = ${xid}. Nobody else can see it until ${xid} commits.` };
}

function findTarget(s: MvccState, tx: Tx, key: string): Tuple | string {
  const t = s.tuples.find((x) => x.key === key && isVisible(s, x, tx.xid, tx.snapshot));
  if (!t) return `No visible row for ${key} in transaction ${tx.xid}'s snapshot.`;
  if (t.xmax !== null && t.xmax !== tx.xid) {
    const st = statusOf(s, t.xmax);
    if (st === 'active') return `BLOCKED: transaction ${t.xmax} is updating this row. In PostgreSQL this statement would wait for ${t.xmax} to commit or roll back.`;
    if (st === 'committed') return `ERROR: could not serialize access due to concurrent update. Transaction ${t.xmax} changed this row after ${tx.xid}'s snapshot was taken.`;
  }
  return t;
}

export function update(s: MvccState, xid: number, key: string, value: number): OpResult {
  const tx = requireActive(s, xid);
  if (typeof tx === 'string') return { state: s, ok: false, message: tx };
  const target = findTarget(s, tx, key);
  if (typeof target === 'string') return { state: s, ok: false, message: target };
  const nu: Tuple = { ctid: s.nextCtid, key, value, xmin: xid, xmax: null };
  const tuples = s.tuples.map((t) => (t.ctid === target.ctid ? { ...t, xmax: xid } : t));
  return {
    state: { ...s, nextCtid: s.nextCtid + 1, tuples: [...tuples, nu] },
    ok: true,
    message: `UPDATE does not overwrite. Old tuple (${target.ctid}) gets xmax = ${xid}; a new tuple (${nu.ctid}) is written with xmin = ${xid}. Other transactions keep seeing (${target.ctid}) until ${xid} commits.`,
  };
}

export function remove(s: MvccState, xid: number, key: string): OpResult {
  const tx = requireActive(s, xid);
  if (typeof tx === 'string') return { state: s, ok: false, message: tx };
  const target = findTarget(s, tx, key);
  if (typeof target === 'string') return { state: s, ok: false, message: target };
  return { state: { ...s, tuples: s.tuples.map((t) => (t.ctid === target.ctid ? { ...t, xmax: xid } : t)) }, ok: true, message: `DELETE only stamps xmax = ${xid} on tuple (${target.ctid}). The bytes stay on the page until VACUUM.` };
}

function finish(s: MvccState, xid: number, status: 'committed' | 'aborted'): OpResult {
  const tx = requireActive(s, xid);
  if (typeof tx === 'string') return { state: s, ok: false, message: tx };
  return {
    state: { ...s, txs: s.txs.map((t) => (t.xid === xid ? { ...t, status } : t)) },
    ok: true,
    message:
      status === 'committed'
        ? `COMMIT: ${xid} is marked committed in the commit log. Nothing on the data page changes, yet its new tuples become visible to snapshots taken from now on.`
        : `ROLLBACK: ${xid} is marked aborted. Its tuples stay on the page but are invisible to everyone; its xmax stamps are ignored. VACUUM will clean them up.`,
  };
}

export const commit = (s: MvccState, xid: number) => finish(s, xid, 'committed');
export const abort = (s: MvccState, xid: number) => finish(s, xid, 'aborted');

/** Is a tuple dead to every current and future snapshot? */
export function isDead(s: MvccState, t: Tuple): boolean {
  if (statusOf(s, t.xmin) === 'aborted') return true;
  if (t.xmax === null || statusOf(s, t.xmax) !== 'committed') return false;
  // Every running transaction must already see the deletion.
  return s.txs.filter((x) => x.status === 'active').every((x) => committedFor(s, t.xmax!, x.snapshot));
}

export function vacuum(s: MvccState): OpResult {
  const dead = s.tuples.filter((t) => isDead(s, t));
  const held = s.tuples.filter((t) => !isDead(s, t) && t.xmax !== null && statusOf(s, t.xmax) === 'committed');
  const tuples = s.tuples.filter((t) => !isDead(s, t)).map((t) => (t.xmax !== null && statusOf(s, t.xmax) === 'aborted' ? { ...t, xmax: null } : t));
  return {
    state: { ...s, tuples },
    ok: true,
    message: dead.length
      ? `VACUUM removed ${dead.length} dead tuple${dead.length > 1 ? 's' : ''} (${dead.map((t) => t.ctid).join(', ')}); the space can be reused.${held.length ? ` ${held.length} old version${held.length > 1 ? 's are' : ' is'} kept because a running transaction's snapshot can still see ${held.length > 1 ? 'them' : 'it'}.` : ''}`
      : held.length
        ? `VACUUM found old versions but must keep them: a running transaction's snapshot can still see them. Long-running transactions make tables bloat for exactly this reason.`
        : 'VACUUM found nothing to remove.',
  };
}
