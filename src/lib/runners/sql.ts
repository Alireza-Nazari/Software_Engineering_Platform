/**
 * SQL runtime client: sql.js (SQLite compiled to WebAssembly) in a classic Web Worker created
 * from a Blob, loading `${runtimeBase}sqljs/sql-wasm.js` with importScripts (self-hosted, no CDN).
 * Every run gets a fresh in-memory database: the seed script (public/seeds/<id>.sql) first,
 * then the learner's SQL. Runaway queries (e.g. an unbounded recursive CTE) are stopped by
 * terminating the worker. Owner: runners.
 */
import type { SqlRunMessage, SqlToMain } from './protocol';
import type { RunResult } from './types';
import { seedsBaseFrom } from './paths';

export const DEFAULT_SQL_TIMEOUT_MS = 5_000;

const WORKER_SOURCE = (sqlJsUrl: string, wasmBase: string) => `
let SQL = null;
const ready = (async () => {
  importScripts(${JSON.stringify(sqlJsUrl)});
  SQL = await initSqlJs({ locateFile: (f) => ${JSON.stringify(wasmBase)} + f });
})();
ready.then(() => postMessage({ type: 'ready' }), (e) => postMessage({ type: 'init-error', message: String(e && e.message || e) }));
onmessage = async (e) => {
  const m = e.data;
  if (m.type !== 'run') return;
  try { await ready; } catch { return; }
  const t0 = performance.now();
  const db = new SQL.Database();
  const sets = [];
  let error;
  let rowsModified = 0;
  try {
    if (m.seedSql) db.exec(m.seedSql);
    // Statement by statement so rows changed are counted and results keep their order.
    for (const stmt of db.iterateStatements(m.sql)) {
      const columns = stmt.getColumnNames();
      const values = [];
      while (stmt.step()) values.push(stmt.get());
      if (columns.length) sets.push({ columns, values });
      else if (/^\\s*(insert|update|delete|replace)\\b/i.test(stmt.getSQL())) rowsModified += db.getRowsModified();
      stmt.free();
    }
  } catch (err) {
    error = String(err && err.message || err);
  } finally {
    db.close();
  }
  postMessage({ type: 'done', id: m.id, sets, rowsModified, error, durationMs: performance.now() - t0 });
};
`;

const seedCache = new Map<string, Promise<string>>();
export function fetchSeed(runtimeBase: string, id: string): Promise<string> {
  if (!/^[\w-]+$/.test(id)) return Promise.reject(new Error(`Invalid seed database name "${id}"`));
  const url = `${seedsBaseFrom(runtimeBase)}${id}.sql`;
  let p = seedCache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Seed database "${id}" was not found (${r.status}).`);
      return r.text();
    });
    p.catch(() => seedCache.delete(url));
    seedCache.set(url, p);
  }
  return p;
}

export class SqlRuntime {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private url: string | null = null;
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();
  loaded = false;

  constructor(readonly runtimeBase: string) {}

  start(): Promise<void> {
    if (this.ready) return this.ready;
    const abs = (p: string) => new URL(p, globalThis.location?.href).href;
    this.url = URL.createObjectURL(new Blob([WORKER_SOURCE(abs(`${this.runtimeBase}sqljs/sql-wasm.js`), abs(`${this.runtimeBase}sqljs/`))], { type: 'text/javascript' }));
    const worker = new Worker(this.url, { name: 'sea-sql' });
    this.worker = worker;
    this.ready = new Promise<void>((resolve, reject) => {
      const onMessage = (e: MessageEvent<SqlToMain>) => {
        if (e.data.type === 'ready') {
          worker.removeEventListener('message', onMessage);
          this.loaded = true;
          resolve();
        } else if (e.data.type === 'init-error') {
          worker.removeEventListener('message', onMessage);
          reject(new Error(e.data.message));
        }
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', (e) => reject(new Error(e.message || 'The SQL worker failed to start.')), { once: true });
    });
    this.ready.catch(() => this.reset());
    return this.ready;
  }

  reset(): void {
    this.worker?.terminate();
    if (this.url) URL.revokeObjectURL(this.url);
    this.worker = null;
    this.ready = null;
    this.url = null;
    this.loaded = false;
  }

  run(sql: string, opts: { seed?: string; timeoutMs?: number; signal?: AbortSignal; onPhase?: (p: 'loading' | 'running') => void } = {}): Promise<RunResult> {
    const job = this.queue.then(() => this.runNow(sql, opts));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async runNow(sql: string, opts: { seed?: string; timeoutMs?: number; signal?: AbortSignal; onPhase?: (p: 'loading' | 'running') => void }): Promise<RunResult> {
    if (!this.loaded) opts.onPhase?.('loading');
    let seedSql: string | undefined;
    try {
      [, seedSql] = await Promise.all([this.start(), opts.seed ? fetchSeed(this.runtimeBase, opts.seed) : Promise.resolve(undefined)]);
    } catch (err) {
      return { status: 'unavailable', durationMs: 0, note: `The SQL runtime could not be loaded. ${(err as Error).message}`.trim() };
    }
    opts.onPhase?.('running');
    const worker = this.worker!;
    const id = this.nextId++;
    const timeoutMs = opts.timeoutMs ?? DEFAULT_SQL_TIMEOUT_MS;
    const t0 = performance.now();
    return new Promise<RunResult>((resolve) => {
      let done = false;
      const finish = (r: RunResult) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        opts.signal?.removeEventListener('abort', onAbort);
        resolve(r);
      };
      const halt = (status: 'timeout' | 'stopped') => {
        this.reset();
        finish({
          status,
          durationMs: performance.now() - t0,
          note: status === 'timeout' ? `Stopped after ${Math.round(timeoutMs / 1000)} s. A recursive query without a stopping condition is the usual cause.` : 'Stopped.',
        });
      };
      const onAbort = () => halt('stopped');
      const timer = setTimeout(() => halt('timeout'), timeoutMs);
      const onMessage = (e: MessageEvent<SqlToMain>) => {
        const m = e.data;
        if (m.type !== 'done' || m.id !== id) return;
        finish({
          status: m.error ? 'error' : 'ok',
          durationMs: m.durationMs,
          sql: { sets: m.sets, rowsModified: m.rowsModified, error: m.error },
        });
      };
      worker.addEventListener('message', onMessage);
      opts.signal?.addEventListener('abort', onAbort);
      const msg: SqlRunMessage = { type: 'run', id, sql, seedSql };
      worker.postMessage(msg);
    });
  }
}

const runtimes = new Map<string, SqlRuntime>();
export function getSqlRuntime(runtimeBase: string): SqlRuntime {
  let rt = runtimes.get(runtimeBase);
  if (!rt) runtimes.set(runtimeBase, (rt = new SqlRuntime(runtimeBase)));
  return rt;
}
