/**
 * Runnable code cell island (```python run, ```sql run, ```ts run and <RunnableCell>).
 * OWNER: runners — keeps the default export and RunnableCellIslandProps (src/contracts/islands.ts).
 *
 *   - Python runs in Pyodide inside a Web Worker, loaded lazily from the self-hosted runtime
 *     folder on the first Run; output streams; input() works; Stop and a 10 s timeout.
 *   - SQL runs in sql.js (worker) against a fresh copy of the seed database named by `setup`.
 *   - TypeScript is transpiled by Sucrase and runs in a worker.
 *   - After a run the output is compared with the ```output block (unless `nocheck`), with a
 *     line diff on mismatch and a plain-language explanation of errors.
 *   - Edit makes the code editable in place (Ctrl/Cmd+Enter runs); Reset restores it.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, Loader2, Pencil, Play, RotateCcw, Square, X } from 'lucide-react';
import type { RunnableCellIslandProps } from '../../contracts/islands';
import { outputsMatch } from '../../lib/runners/compare';
import { formatSqlResults } from '../../lib/runners/sqlformat';
import { encodeSnippet, fileNameFor } from '../../lib/runners/share';
import { siteBaseFrom } from '../../lib/runners/paths';
import CodeEditor from './editor/CodeEditor';
import Console from './Console';
import DiffView from './DiffView';
import { printedText, useRunner } from './useRunner';
import './runners.css';

const LANG_LABEL = { python: 'Python', sql: 'SQL', ts: 'TypeScript' } as const;

export default function RunnableCell({ lang, code, expected, setup, seed, title, nocheck, children, runtimeBase, cellId, lessonId }: RunnableCellIslandProps) {
  const { state, run, stop, submitInput, clear } = useRunner(runtimeBase);
  const [editing, setEditing] = useState(false);
  const [source, setSource] = useState(code);
  const [showDiff, setShowDiff] = useState(false);
  // Server-rendered buttons stay disabled until the island hydrates, so an early click is
  // never silently lost (client:visible hydrates when the cell scrolls into view).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const edited = source !== code;
  const file = fileNameFor(title, lang);
  const label = LANG_LABEL[lang];
  const busy = state.phase === 'loading' || state.phase === 'running' || state.phase === 'input';

  const start = useCallback(() => {
    setShowDiff(false);
    void run({ lang, files: [{ name: file, content: source }], entry: file, seed, setup });
  }, [run, lang, file, source, seed, setup]);

  const actual = useMemo(() => {
    if (lang === 'sql') {
      const sql = state.result?.sql;
      if (!sql) return '';
      return sql.error ? `Error: ${sql.error}` : formatSqlResults(sql.sets);
    }
    return printedText(state.chunks);
  }, [lang, state.result, state.chunks]);

  const finished = state.phase === 'done' && state.result !== null;
  const stoppedEarly = finished && ['timeout', 'stopped', 'unavailable'].includes(state.result!.status);
  const compared = finished && !stoppedEarly && expected !== undefined && !nocheck && !edited;
  const matches = compared && outputsMatch(expected ?? '', actual);
  const errorLine = state.result?.error?.file === file ? state.result.error.line : null;

  const playgroundHref = `${siteBaseFrom(runtimeBase)}playground/#${encodeSnippet({ lang, code: source, name: file, setup, from: lessonId })}`;

  let statusText: string;
  if (state.phase === 'loading') statusText = lang === 'python' ? 'Loading Python (first run only)…' : `Loading the ${label} runtime…`;
  else if (state.phase === 'running') statusText = 'Running…';
  else if (state.phase === 'input') statusText = 'Waiting for input';
  else if (state.result?.status === 'timeout') statusText = 'Stopped: time limit';
  else if (state.result?.status === 'stopped') statusText = 'Stopped';
  else if (state.result?.status === 'unavailable') statusText = 'Runtime unavailable';
  else if (state.result?.status === 'error' || state.result?.status === 'exit') statusText = 'Output (finished with an error)';
  else statusText = 'Output';

  const liveSummary = finished
    ? `${statusText}.${compared ? (matches ? ' Matches the expected output.' : ' Differs from the expected output.') : ''}`
    : state.phase === 'input'
      ? `The program is asking for input${state.prompt ? `: ${state.prompt}` : ''}.`
      : '';

  return (
    <div className="runnable rc not-prose" data-phase={state.phase} data-cell={cellId} data-lang={lang}>
      <div className="runnable-bar">
        <span className="runnable-label">
          <span className="badge badge-outline">{label}</span>
          {title && <span className="code-title rc-title">{title}</span>}
          {setup && (
            <span className="code-chip" title={lang === 'sql' ? 'Seed database' : 'Setup module'}>
              {lang === 'sql' ? `db: ${setup}` : `setup: ${setup}`}
            </span>
          )}
        </span>
        <span className="rc-actions">
          {editing && edited && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSource(code)} title="Restore the original code" aria-label="Reset code">
              <RotateCcw size={13} aria-hidden /> <span className="rc-hide-xs">Reset</span>
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={editing} disabled={!hydrated} onClick={() => setEditing((v) => !v)} title={editing ? 'Stop editing' : 'Edit this code'} aria-label={editing ? 'Done editing' : `Edit ${label} code`}>
            {editing ? <Check size={13} aria-hidden /> : <Pencil size={13} aria-hidden />}
            <span className="rc-hide-xs">{editing ? 'Done' : 'Edit'}</span>
          </button>
          <a className="icon-btn icon-btn-sm" href={playgroundHref} title="Open in the playground" aria-label="Open in the playground">
            <ExternalLink size={14} aria-hidden />
          </a>
          {busy ? (
            <button type="button" className="btn btn-secondary btn-sm rc-run" onClick={stop}>
              <Square size={12} aria-hidden /> Stop
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm rc-run" onClick={start} disabled={!hydrated} aria-label={`Run ${label} code${title ? ` (${title})` : ''}`}>
              <Play size={13} aria-hidden /> Run
            </button>
          )}
        </span>
      </div>

      <div className="runnable-code">
        {editing ? (
          <CodeEditor value={source} onChange={setSource} lang={lang} label={`${label} code${title ? `, ${title}` : ''}`} onRun={start} errorLine={errorLine} className="rc-editor" autoFocus />
        ) : edited ? (
          <CodeEditor value={source} onChange={setSource} lang={lang} label={`${label} code (edited)`} readOnly errorLine={errorLine} className="rc-editor" />
        ) : (
          children
        )}
      </div>

      {expected !== undefined && (
        <div className="runnable-pane rc-expected">
          <div className="runnable-pane-head">
            <span>
              Expected output
              {nocheck && <span className="rc-head-note"> · varies between runs</span>}
              {edited && !nocheck && <span className="rc-head-note"> · for the original code</span>}
            </span>
          </div>
          <pre className="console rc-pre">{expected || ' '}</pre>
        </div>
      )}

      <div className="runnable-pane rc-output" hidden={state.phase === 'idle'}>
        <div className="runnable-pane-head">
          <span className="rc-status">
            {(state.phase === 'loading' || state.phase === 'running') && <Loader2 size={12} className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {statusText}
          </span>
          <span className="rc-head-right">
            {compared &&
              (matches ? (
                <span className="badge badge-success">
                  <Check size={12} aria-hidden /> Matches expected
                </span>
              ) : (
                <button type="button" className="badge badge-warning rc-badge-btn" aria-expanded={showDiff} onClick={() => setShowDiff((v) => !v)}>
                  <X size={12} aria-hidden /> Differs · {showDiff ? 'hide' : 'show'} diff
                </button>
              ))}
            {finished && state.result!.durationMs > 0 && <span className="code-chip">{Math.max(1, Math.round(state.result!.durationMs))} ms</span>}
            {finished && (
              <button type="button" className="btn btn-ghost btn-sm rc-clear" onClick={() => (clear(), setShowDiff(false))}>
                Clear
              </button>
            )}
          </span>
        </div>
        {state.phase === 'loading' ? (
          <div className="rc-loading" aria-hidden="true">
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        ) : (
          <Console lang={lang} state={state} onSubmitInput={submitInput} />
        )}
        {showDiff && compared && !matches && <DiffView expected={expected ?? ''} actual={actual} />}
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {liveSummary}
      </span>
    </div>
  );
}
