/**
 * Transaction isolation simulator: a tiny multi-version engine that runs two interleaved
 * transactions under READ UNCOMMITTED, READ COMMITTED, REPEATABLE READ (snapshot isolation)
 * or SERIALIZABLE (snapshot isolation plus a simplified serializable-snapshot-isolation check,
 * modelled on PostgreSQL's SSI). Pure and deterministic. Owner: lab-sys.
 */

export type Level = 'RU' | 'RC' | 'RR' | 'SER';
export type TxId = 'T1' | 'T2';
export type AnomalyId = 'dirty-read' | 'non-repeatable' | 'phantom' | 'lost-update' | 'write-skew';

export const LEVELS: Level[] = ['RU', 'RC', 'RR', 'SER'];
export const LEVEL_LABEL: Record<Level, string> = { RU: 'Read uncommitted', RC: 'Read committed', RR: 'Repeatable read', SER: 'Serializable' };

type Value = number | string;

interface Version {
  value: Value | null; // null = deleted
  writer: TxId | 'init';
  commitTs: number | null;
  aborted: boolean;
}

interface Tx {
  id: TxId;
  snapshot: number | null;
  status: 'active' | 'committed' | 'aborted';
  commitTs: number | null;
  reads: Set<string>;
  predReads: Set<string>;
  writes: Set<string>;
  lastRead: Map<string, Value | null>;
}

export type Op =
  | { kind: 'read'; key: string }
  | { kind: 'count'; table: string; where: (v: Value) => boolean }
  | { kind: 'write'; key: string; value: Value }
  | { kind: 'write-delta'; key: string; delta: number }
  | { kind: 'insert'; key: string; value: Value }
  | { kind: 'commit' }
  | { kind: 'rollback' };

export interface ScenarioStep {
  tx: TxId;
  sql: string;
  op: Op;
}

export interface Scenario {
  id: AnomalyId;
  title: string;
  /** What the anomaly is, in one or two sentences. */
  definition: string;
  seed: Record<string, Value>;
  steps: ScenarioStep[];
  /** Given the step results, did the anomaly happen? */
  detect: (r: StepResult[]) => boolean;
  /** Text describing what the learner should look at in the results. */
  watch: string;
}

export interface StepResult {
  tx: TxId;
  sql: string;
  /** Human-readable outcome. */
  text: string;
  /** Raw value for reads/counts. */
  value?: Value | null | number;
  status: 'ok' | 'error' | 'skipped';
}

export interface RunResult {
  results: StepResult[];
  /** Committed state after the run. */
  final: Record<string, Value | null>;
}

const tableOf = (key: string) => key.split(':')[0]!;

export function runScenario(sc: Scenario, level: Level, upto = sc.steps.length): RunResult {
  let clock = 1;
  const db = new Map<string, Version[]>();
  for (const [k, v] of Object.entries(sc.seed)) db.set(k, [{ value: v, writer: 'init', commitTs: 0, aborted: false }]);
  const txs: Record<TxId, Tx> = {
    T1: newTx('T1'),
    T2: newTx('T2'),
  };
  const results: StepResult[] = [];

  const visible = (tx: Tx, key: string): Value | null | undefined => {
    const versions = db.get(key);
    if (!versions) return undefined;
    for (let i = versions.length - 1; i >= 0; i--) {
      const v = versions[i]!;
      if (v.aborted) continue;
      if (v.writer === tx.id) return v.value;
      if (level === 'RU') return v.value;
      if (v.commitTs === null) continue;
      if (level === 'RC') return v.value;
      if (tx.snapshot !== null && v.commitTs <= tx.snapshot) return v.value;
    }
    return undefined;
  };

  const takeSnapshot = (tx: Tx) => {
    if (tx.snapshot === null) tx.snapshot = clock - 1;
  };

  const write = (tx: Tx, key: string, value: Value): StepResult | null => {
    const versions = db.get(key) ?? [];
    const other = versions.find((v) => !v.aborted && v.commitTs === null && v.writer !== tx.id);
    if (other) return { tx: tx.id, sql: '', text: `waits: ${other.writer} holds an uncommitted change to this row`, status: 'error' };
    if (level === 'RR' || level === 'SER') {
      const latest = [...versions].reverse().find((v) => !v.aborted && v.commitTs !== null);
      if (latest && tx.snapshot !== null && latest.commitTs! > tx.snapshot && latest.writer !== tx.id) {
        tx.status = 'aborted';
        markAborted(tx);
        return { tx: tx.id, sql: '', text: 'ERROR: could not serialize access due to concurrent update. Transaction aborted; the application must retry.', status: 'error' };
      }
    }
    const own = versions.find((v) => v.writer === tx.id && v.commitTs === null && !v.aborted);
    if (own) own.value = value;
    else versions.push({ value, writer: tx.id, commitTs: null, aborted: false });
    db.set(key, versions);
    tx.writes.add(key);
    return null;
  };

  const markAborted = (tx: Tx) => {
    for (const versions of db.values()) for (const v of versions) if (v.writer === tx.id && v.commitTs === null) v.aborted = true;
  };

  sc.steps.slice(0, upto).forEach((st) => {
    const tx = txs[st.tx];
    const base = { tx: st.tx, sql: st.sql };
    if (tx.status !== 'active') {
      results.push({ ...base, text: `skipped: ${st.tx} already ${tx.status}`, status: 'skipped' });
      return;
    }
    const op = st.op;
    switch (op.kind) {
      case 'read': {
        takeSnapshot(tx);
        const v = visible(tx, op.key) ?? null;
        tx.reads.add(op.key);
        tx.lastRead.set(op.key, v);
        results.push({ ...base, text: v === null ? 'no row' : `→ ${v}`, value: v, status: 'ok' });
        return;
      }
      case 'count': {
        takeSnapshot(tx);
        let n = 0;
        for (const key of db.keys()) {
          if (tableOf(key) !== op.table) continue;
          const v = visible(tx, key);
          if (v !== undefined && v !== null && op.where(v)) n++;
        }
        tx.predReads.add(op.table);
        results.push({ ...base, text: `→ ${n}`, value: n, status: 'ok' });
        return;
      }
      case 'write':
      case 'insert':
      case 'write-delta': {
        takeSnapshot(tx);
        let value: Value;
        if (op.kind === 'write-delta') {
          const prev = tx.lastRead.get(op.key);
          value = Number(prev ?? 0) + op.delta;
        } else value = op.value;
        const err = write(tx, op.key, value);
        if (err) results.push({ ...err, ...base });
        else results.push({ ...base, text: op.kind === 'insert' ? '1 row inserted' : `row now ${value} (uncommitted)`, status: 'ok' });
        return;
      }
      case 'rollback': {
        tx.status = 'aborted';
        markAborted(tx);
        results.push({ ...base, text: 'rolled back: its changes are discarded', status: 'ok' });
        return;
      }
      case 'commit': {
        if (level === 'SER' && dangerous(tx, txs)) {
          tx.status = 'aborted';
          markAborted(tx);
          results.push({ ...base, text: 'ERROR: could not serialize access due to read/write dependencies among transactions. Aborted; retry.', status: 'error' });
          return;
        }
        const ts = clock++;
        for (const versions of db.values()) for (const v of versions) if (v.writer === tx.id && v.commitTs === null && !v.aborted) v.commitTs = ts;
        tx.status = 'committed';
        tx.commitTs = ts;
        results.push({ ...base, text: 'committed', status: 'ok' });
        return;
      }
    }
  });

  const final: Record<string, Value | null> = {};
  for (const [k, versions] of db) {
    const latest = [...versions].reverse().find((v) => !v.aborted && v.commitTs !== null);
    if (latest) final[k] = latest.value;
  }
  return { results, final };
}

function newTx(id: TxId): Tx {
  return { id, snapshot: null, status: 'active', commitTs: null, reads: new Set(), predReads: new Set(), writes: new Set(), lastRead: new Map() };
}

/** Simplified SSI: T read something a concurrent committed U overwrote, and U read something T wrote. */
function dangerous(t: Tx, txs: Record<TxId, Tx>): boolean {
  const u = txs[t.id === 'T1' ? 'T2' : 'T1'];
  if (u.status !== 'committed' || u.commitTs === null || t.snapshot === null || u.commitTs <= t.snapshot) return false;
  const readsOf = (x: Tx, key: string) => x.reads.has(key) || x.predReads.has(tableOf(key));
  const tReadUWrote = [...u.writes].some((k) => readsOf(t, k));
  const uReadTWrote = [...t.writes].some((k) => readsOf(u, k));
  return tReadUWrote && uReadTWrote;
}

/* ------------------------------------------------------------------ scenarios */

const onCall = (v: Value) => v === 'on';
const isEng = (v: Value) => v === 'eng';

export const SCENARIOS: Scenario[] = [
  {
    id: 'dirty-read',
    title: 'Dirty read',
    definition: 'A transaction reads a change that another transaction has not committed, and that change is later rolled back. It acted on data that never existed.',
    seed: { 'accounts:1': 100 },
    steps: [
      { tx: 'T1', sql: 'UPDATE accounts SET balance = 200 WHERE id = 1', op: { kind: 'write', key: 'accounts:1', value: 200 } },
      { tx: 'T2', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T1', sql: 'ROLLBACK', op: { kind: 'rollback' } },
      { tx: 'T2', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T2', sql: 'COMMIT', op: { kind: 'commit' } },
    ],
    detect: (r) => r[1]?.value === 200,
    watch: 'Does T2 ever see 200, a balance that was rolled back?',
  },
  {
    id: 'non-repeatable',
    title: 'Non-repeatable read',
    definition: 'A transaction reads the same row twice and gets different values, because another transaction committed an update in between.',
    seed: { 'accounts:1': 100 },
    steps: [
      { tx: 'T2', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T1', sql: 'UPDATE accounts SET balance = 200 WHERE id = 1', op: { kind: 'write', key: 'accounts:1', value: 200 } },
      { tx: 'T1', sql: 'COMMIT', op: { kind: 'commit' } },
      { tx: 'T2', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T2', sql: 'COMMIT', op: { kind: 'commit' } },
    ],
    detect: (r) => r[0]?.value !== undefined && r[3]?.value !== undefined && r[0].value !== r[3].value,
    watch: 'Do T2\'s two identical SELECTs return the same balance?',
  },
  {
    id: 'phantom',
    title: 'Phantom read',
    definition: 'A transaction runs the same query (a predicate, not one row) twice and the set of matching rows changes, because another transaction inserted a row.',
    seed: { 'employees:ann': 'eng', 'employees:bo': 'eng', 'employees:cy': 'sales' },
    steps: [
      { tx: 'T2', sql: "SELECT count(*) FROM employees WHERE dept = 'eng'", op: { kind: 'count', table: 'employees', where: isEng } },
      { tx: 'T1', sql: "INSERT INTO employees VALUES ('dee', 'eng')", op: { kind: 'insert', key: 'employees:dee', value: 'eng' } },
      { tx: 'T1', sql: 'COMMIT', op: { kind: 'commit' } },
      { tx: 'T2', sql: "SELECT count(*) FROM employees WHERE dept = 'eng'", op: { kind: 'count', table: 'employees', where: isEng } },
      { tx: 'T2', sql: 'COMMIT', op: { kind: 'commit' } },
    ],
    detect: (r) => r[0]?.value !== r[3]?.value,
    watch: 'Does the count change between T2\'s two queries?',
  },
  {
    id: 'lost-update',
    title: 'Lost update',
    definition: 'Two transactions read the same value, compute a new one in the application and write it back. The second write silently overwrites the first.',
    seed: { 'accounts:1': 100 },
    steps: [
      { tx: 'T1', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T2', sql: 'SELECT balance FROM accounts WHERE id = 1', op: { kind: 'read', key: 'accounts:1' } },
      { tx: 'T1', sql: 'UPDATE accounts SET balance = <read> + 10 WHERE id = 1', op: { kind: 'write-delta', key: 'accounts:1', delta: 10 } },
      { tx: 'T1', sql: 'COMMIT', op: { kind: 'commit' } },
      { tx: 'T2', sql: 'UPDATE accounts SET balance = <read> + 20 WHERE id = 1', op: { kind: 'write-delta', key: 'accounts:1', delta: 20 } },
      { tx: 'T2', sql: 'COMMIT', op: { kind: 'commit' } },
    ],
    detect: (r) => r[4]?.status === 'ok' && r[5]?.status === 'ok',
    watch: 'Two deposits of 10 and 20 should leave 130. What is the final balance?',
  },
  {
    id: 'write-skew',
    title: 'Write skew',
    definition: 'Two transactions read an overlapping set of rows, check a rule ("at least one doctor on call"), then each update a different row. Each is fine alone; together they break the rule.',
    seed: { 'doctors:alice': 'on', 'doctors:bob': 'on' },
    steps: [
      { tx: 'T1', sql: 'SELECT count(*) FROM doctors WHERE on_call', op: { kind: 'count', table: 'doctors', where: onCall } },
      { tx: 'T2', sql: 'SELECT count(*) FROM doctors WHERE on_call', op: { kind: 'count', table: 'doctors', where: onCall } },
      { tx: 'T1', sql: "UPDATE doctors SET on_call = off WHERE name = 'alice'", op: { kind: 'write', key: 'doctors:alice', value: 'off' } },
      { tx: 'T2', sql: "UPDATE doctors SET on_call = off WHERE name = 'bob'", op: { kind: 'write', key: 'doctors:bob', value: 'off' } },
      { tx: 'T1', sql: 'COMMIT', op: { kind: 'commit' } },
      { tx: 'T2', sql: 'COMMIT', op: { kind: 'commit' } },
    ],
    detect: (r) => r[4]?.status === 'ok' && r[5]?.status === 'ok',
    watch: 'Both saw 2 doctors on call and each took one off. How many are on call at the end?',
  },
];

/** SQL-standard table: may the anomaly occur at this level? (Write skew is not named by the standard.) */
export const STANDARD: Record<AnomalyId, Record<Level, boolean>> = {
  'dirty-read': { RU: true, RC: false, RR: false, SER: false },
  'non-repeatable': { RU: true, RC: true, RR: false, SER: false },
  phantom: { RU: true, RC: true, RR: true, SER: false },
  'lost-update': { RU: true, RC: true, RR: false, SER: false },
  'write-skew': { RU: true, RC: true, RR: true, SER: false },
};

export function scenarioById(id: AnomalyId): Scenario {
  return SCENARIOS.find((s) => s.id === id)!;
}

/** Did the anomaly actually happen in this engine at this level? */
export function anomalyOccurs(id: AnomalyId, level: Level): boolean {
  const sc = scenarioById(id);
  return sc.detect(runScenario(sc, level).results);
}
