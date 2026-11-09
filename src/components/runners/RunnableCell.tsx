/**
 * Runnable code cell island.
 * OWNER: runners — replace in place; keep the default export and RunnableCellIslandProps.
 *
 * Foundation minimal implementation (works offline, but simple):
 *   - Python: Pyodide from /runtimes/pyodide/ on the MAIN thread (blocks the UI while running;
 *     no timeout). The runners team moves this into a Web Worker with timeouts and stdin.
 *   - SQL: sql.js from /runtimes/sqljs/, a fresh in-memory database per run (no seed fixtures yet).
 *   - TS: Sucrase transpile, executed in a throwaway Web Worker (console.log captured).
 * Expected output (from the ```output fence) is shown and compared after a run.
 */
import { useCallback, useRef, useState } from 'react';
import { Check, Loader2, Play, RotateCcw, X } from 'lucide-react';
import type { RunnableCellIslandProps } from '../../contracts/islands';
import { loadPython } from '../../lib/runtimes/pyodide';

type Status = 'idle' | 'loading' | 'running' | 'done' | 'error';
interface Line {
  stream: 'stdout' | 'stderr';
  text: string;
}

// ------------------------------------------------------------------ runtimes (module singletons)

interface SqlJsStatic {
  Database: new () => { exec(sql: string): { columns: string[]; values: unknown[][] }[]; close(): void };
}
let sqljs: Promise<SqlJsStatic> | null = null;
function loadSql(base: string): Promise<SqlJsStatic> {
  sqljs ??= new Promise<SqlJsStatic>((resolve, reject) => {
    const w = window as unknown as { initSqlJs?: (o: { locateFile: (f: string) => string }) => Promise<SqlJsStatic> };
    const init = () => w.initSqlJs!({ locateFile: (f) => `${base}sqljs/${f}` }).then(resolve, reject);
    if (w.initSqlJs) return void init();
    const s = document.createElement('script');
    s.src = `${base}sqljs/sql-wasm.js`;
    s.onload = init;
    s.onerror = () => reject(new Error('Could not load the SQL runtime (sql-wasm.js).'));
    document.head.append(s);
  });
  sqljs.catch(() => (sqljs = null));
  return sqljs;
}

function formatTable(columns: string[], values: unknown[][]): string {
  const cells = [columns, ...values.map((r) => r.map((v) => (v === null ? 'NULL' : String(v))))];
  const widths = columns.map((_, i) => Math.max(...cells.map((r) => (r[i] as string).length)));
  const fmt = (r: string[]) => r.map((c, i) => c.padEnd(widths[i]!)).join(' | ').trimEnd();
  return [fmt(cells[0] as string[]), widths.map((w) => '-'.repeat(w)).join('-+-'), ...cells.slice(1).map((r) => fmt(r as string[]))].join('\n');
}

async function runTs(code: string): Promise<Line[]> {
  const { transform } = await import('sucrase');
  const js = transform(code, { transforms: ['typescript'] }).code;
  const src = `const out=[];const fmt=(a)=>a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ');console.log=(...a)=>out.push(['stdout',fmt(a)]);console.error=(...a)=>out.push(['stderr',fmt(a)]);onmessage=async(e)=>{try{await (new Function(e.data))();}catch(err){out.push(['stderr',String(err&&err.stack||err)]);}postMessage(out);};`;
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const worker = new Worker(url);
  try {
    return await new Promise<Line[]>((resolve) => {
      const timer = setTimeout(() => {
        worker.terminate();
        resolve([{ stream: 'stderr', text: 'Stopped after 5 s (possible infinite loop).' }]);
      }, 5000);
      worker.onmessage = (e: MessageEvent<[Line['stream'], string][]>) => {
        clearTimeout(timer);
        resolve(e.data.map(([stream, text]) => ({ stream, text })));
      };
      worker.postMessage(js);
    });
  } finally {
    worker.terminate();
    URL.revokeObjectURL(url);
  }
}

const norm = (s: string) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trim();

// ------------------------------------------------------------------ component

export default function RunnableCell({ lang, code, expected, seed, title, nocheck, children, runtimeBase }: RunnableCellIslandProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [lines, setLines] = useState<Line[]>([]);
  const [ms, setMs] = useState<number | null>(null);
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const out: Line[] = [];
    const push = (stream: Line['stream']) => (text: string) => out.push({ stream, text });
    try {
      if (lang === 'python') {
        setStatus('loading');
        const py = await loadPython(runtimeBase);
        setStatus('running');
        py.setStdout({ batched: push('stdout') });
        py.setStderr({ batched: push('stderr') });
        const t0 = performance.now();
        try {
          if (seed) await py.runPythonAsync(`import random as _r; _r.seed(${JSON.stringify(seed)})`);
          await py.runPythonAsync(code);
        } catch (err) {
          const msg = String((err as Error).message ?? err);
          const tb = msg.includes('Traceback') ? msg.slice(msg.indexOf('Traceback')) : msg;
          out.push({ stream: 'stderr', text: tb.replace(/  File "\/lib\/python[\s\S]*?(?=  File "<exec>")/, '') });
        }
        setMs(Math.round(performance.now() - t0));
      } else if (lang === 'sql') {
        setStatus('loading');
        const SQL = await loadSql(runtimeBase);
        setStatus('running');
        const t0 = performance.now();
        const db = new SQL.Database();
        try {
          const results = db.exec(code);
          for (const r of results) out.push({ stream: 'stdout', text: formatTable(r.columns, r.values) });
          if (!results.length) out.push({ stream: 'stdout', text: '(no rows)' });
        } catch (err) {
          out.push({ stream: 'stderr', text: `Error: ${(err as Error).message}` });
        } finally {
          db.close();
        }
        setMs(Math.round(performance.now() - t0));
      } else {
        setStatus('running');
        const t0 = performance.now();
        out.push(...(await runTs(code)));
        setMs(Math.round(performance.now() - t0));
      }
      setLines(out);
      setStatus('done');
    } catch (err) {
      setLines([{ stream: 'stderr', text: (err as Error).message || 'The runtime could not start.' }]);
      setStatus('error');
    } finally {
      running.current = false;
    }
  }, [lang, code, seed, runtimeBase]);

  const actual = lines.filter((l) => l.stream === 'stdout').map((l) => l.text).join('\n');
  const hasStderr = lines.some((l) => l.stream === 'stderr');
  const compared = status === 'done' && expected !== undefined && !nocheck;
  const matches = compared && norm(actual) === norm(expected ?? '') && !hasStderr;
  const busy = status === 'loading' || status === 'running';
  const langLabel = lang === 'python' ? 'Python' : lang === 'sql' ? 'SQL' : 'TypeScript';

  return (
    <div className="runnable not-prose" data-status={status}>
      <div className="runnable-bar">
        <span className="runnable-label">
          <span className="badge badge-outline">{langLabel}</span>
          {title && <span className="code-title">{title}</span>}
        </span>
        <span className="flex items-center gap-1">
          {status === 'done' && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setLines([]), setStatus('idle'), setMs(null))} aria-label="Clear output">
              <RotateCcw size={13} aria-hidden /> Clear
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={run} disabled={busy} aria-label={`Run ${langLabel} code`}>
            {busy ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={13} aria-hidden />}
            {status === 'loading' ? 'Starting…' : status === 'running' ? 'Running…' : 'Run'}
          </button>
        </span>
      </div>
      <div className="runnable-code">{children}</div>
      {expected !== undefined && (
        <div className="runnable-pane">
          <div className="runnable-pane-head">Expected output{nocheck && <span className="hint"> · varies between runs</span>}</div>
          <pre className="console">{expected}</pre>
        </div>
      )}
      <div className="runnable-pane" aria-live="polite" hidden={status === 'idle'}>
        <div className="runnable-pane-head">
          <span>{status === 'loading' ? `Loading the ${langLabel} runtime (first run only)…` : status === 'running' ? 'Running…' : 'Output'}</span>
          {status === 'done' && (
            <span className="flex items-center gap-2">
              {compared &&
                (matches ? (
                  <span className="badge badge-success">
                    <Check size={12} aria-hidden /> Matches expected
                  </span>
                ) : (
                  <span className="badge badge-warning">
                    <X size={12} aria-hidden /> Differs from expected
                  </span>
                ))}
              {ms !== null && <span className="code-chip">{ms} ms</span>}
            </span>
          )}
        </div>
        {(status === 'done' || status === 'error') &&
          (lines.length ? (
            lines.map((l, i) => (
              <pre key={i} className="console" data-stream={l.stream}>
                {l.text}
              </pre>
            ))
          ) : (
            <pre className="console text-fg-subtle">(no output)</pre>
          ))}
      </div>
    </div>
  );
}
