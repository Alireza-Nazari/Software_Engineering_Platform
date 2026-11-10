/**
 * Output console shared by RunnableCell and the playground: streamed stdout/stderr, echoed
 * input, system notes, the input() prompt row, SQL result tables and a friendly explanation
 * of the error. Owner: runners.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { CornerDownLeft, Lightbulb } from 'lucide-react';
import type { RunLang, RunResult, SqlResultSet } from '../../lib/runners/types';
import { explainJsError, explainPythonError, explainSqlError, type ErrorHint } from '../../lib/runners/errors';
import { formatSqlValue } from '../../lib/runners/sqlformat';
import type { RunnerState } from './useRunner';

export function errorHintFor(lang: RunLang, state: RunnerState): ErrorHint | null {
  const r = state.result;
  if (!r) return null;
  if (lang === 'python' && r.error) return explainPythonError(r.error.type, r.error.message);
  if (lang === 'sql' && r.sql?.error) return explainSqlError(r.sql.error);
  if (lang === 'ts' && r.status === 'error') {
    const line = state.chunks.find((c) => c.stream === 'stderr' && c.text.startsWith('Uncaught'));
    return line ? explainJsError(line.text) : null;
  }
  return null;
}

export function ErrorExplanation({ hint }: { hint: ErrorHint }) {
  return (
    <div className="rc-hint" role="note">
      <Lightbulb size={14} aria-hidden className="rc-hint-icon" />
      <div>
        <p className="rc-hint-title">{hint.title}</p>
        <p className="rc-hint-body">{hint.hint}</p>
      </div>
    </div>
  );
}

export function SqlTables({ sets, rowsModified }: { sets: SqlResultSet[]; rowsModified: number }) {
  if (!sets.length) {
    return <p className="rc-sql-empty">{rowsModified > 0 ? `Done. ${rowsModified} row${rowsModified === 1 ? '' : 's'} changed.` : 'Done. The statements returned no rows.'}</p>;
  }
  return (
    <div className="rc-sql">
      {sets.map((s, i) => (
        <div key={i} className="rc-sql-set">
          <div className="rc-sql-scroll" tabIndex={0} role="region" aria-label={`Result ${i + 1}: ${s.values.length} row${s.values.length === 1 ? '' : 's'}`}>
            <table className="rc-table">
              <thead>
                <tr>
                  {s.columns.map((c, j) => (
                    <th key={j} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.values.map((row, r) => (
                  <tr key={r}>
                    {row.map((v, j) => (
                      <td key={j} data-null={v === null || undefined} data-num={typeof v === 'number' || undefined}>
                        {formatSqlValue(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rc-sql-count">
            {s.values.length} row{s.values.length === 1 ? '' : 's'}
          </p>
        </div>
      ))}
      {rowsModified > 0 && <p className="rc-sql-count">{rowsModified} row{rowsModified === 1 ? '' : 's'} changed</p>}
    </div>
  );
}

interface ConsoleProps {
  lang: RunLang;
  state: RunnerState;
  onSubmitInput: (line: string) => void;
  /** Placeholder when nothing has been printed. */
  emptyText?: string;
  /** Focus the input row when a prompt appears (true in the playground and after Run). */
  autoFocusInput?: boolean;
  className?: string;
}

export default function Console({ lang, state, onSubmitInput, emptyText = '(no output)', autoFocusInput = true, className }: ConsoleProps) {
  const [line, setLine] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const r: RunResult | null = state.result;

  useEffect(() => {
    if (state.phase === 'input' && autoFocusInput) inputRef.current?.focus({ preventScroll: true });
  }, [state.phase, autoFocusInput]);

  // Keep the newest output in view while streaming, unless the learner scrolled up.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    if (nearBottom || state.phase === 'input') el.scrollTop = el.scrollHeight;
  }, [state.chunks, state.phase]);

  const submit = (e: { preventDefault(): void }) => {
    e.preventDefault();
    onSubmitInput(line);
    setLine('');
  };

  const sql = lang === 'sql' ? r?.sql : undefined;
  const hasText = state.chunks.length > 0;
  const hint = errorHintFor(lang, state);

  return (
    <div className={`rc-console${className ? ` ${className}` : ''}`}>
      <div ref={scroller} className="rc-console-scroll">
        {hasText && (
          <pre className="rc-out">
            {state.chunks.map((c, i) => (
              <span key={i} data-stream={c.stream}>
                {c.stream === 'system' ? `${c.text}\n` : c.text}
              </span>
            ))}
          </pre>
        )}
        {sql && !sql.error && <SqlTables sets={sql.sets} rowsModified={sql.rowsModified} />}
        {sql?.error && (
          <pre className="rc-out">
            <span data-stream="stderr">Error: {sql.error}</span>
          </pre>
        )}
        {state.phase === 'done' && !hasText && !sql && <p className="rc-empty">{emptyText}</p>}
        {state.phase === 'input' && (
          <form className="rc-input" onSubmit={submit}>
            <label htmlFor={inputId} className="rc-input-label">
              {state.prompt ? (
                <>
                  <span className="sr-only">Input requested: </span>
                  {state.prompt.trim() || 'Input'}
                </>
              ) : (
                'The program is waiting for input'
              )}
            </label>
            <div className="rc-input-row">
              <input
                ref={inputRef}
                id={inputId}
                className="input rc-input-field"
                value={line}
                onChange={(e) => setLine(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Type a line and press Enter"
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                <CornerDownLeft size={13} aria-hidden /> Send
              </button>
            </div>
          </form>
        )}
      </div>
      {hint && state.phase === 'done' && <ErrorExplanation hint={hint} />}
    </div>
  );
}
