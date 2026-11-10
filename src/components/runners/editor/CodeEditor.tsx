/**
 * Code editor: a native <textarea> (accessible, works with every input method, screen reader
 * and mobile keyboard) layered over a syntax-highlighted mirror with line numbers.
 *
 * Keys: Tab / Shift+Tab indent and dedent (Escape first to move focus out with Tab),
 * Enter auto-indents, Backspace removes one indent level, Ctrl/Cmd+/ toggles comments,
 * Ctrl/Cmd+Enter runs, Ctrl/Cmd+Shift+Enter runs tests (when provided).
 * Edits go through execCommand('insertText') so native undo/redo keeps working.
 * CodeMirror 6 is the SPEC's choice but is not installed: docs/decisions/runners-001-editor.md.
 * Owner: runners.
 */
import { useCallback, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { RunLang } from '../../../lib/runners/types';
import { highlightToHtml } from './highlight';
import { dedent, indent, newline, smartBackspace, toggleComment, type EditState } from './editing';

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  lang: RunLang;
  /** Accessible name, e.g. "Python code, main.py". */
  label: string;
  onRun?: () => void;
  onRunTests?: () => void;
  /** 1-based line to mark as the error location. */
  errorLine?: number | null;
  readOnly?: boolean;
  /** Minimum visible lines. */
  minLines?: number;
  className?: string;
  id?: string;
  describedBy?: string;
  autoFocus?: boolean;
}

/** Splits highlighted HTML into one HTML string per line, re-opening spans across newlines. */
function toLines(html: string): string[] {
  const lines: string[] = [];
  let current = '';
  let open: string | null = null;
  const re = /(<span class="tok-[a-z]+">)|(<\/span>)|(\n)|([^<\n]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) {
      open = m[1];
      current += m[1];
    } else if (m[2]) {
      open = null;
      current += m[2];
    } else if (m[3]) {
      lines.push(open ? `${current}</span>` : current);
      current = open ?? '';
    } else current += m[4];
  }
  lines.push(current);
  return lines;
}

function applyEdit(ta: HTMLTextAreaElement, next: EditState) {
  const prev = ta.value;
  let a = 0;
  while (a < prev.length && a < next.value.length && prev[a] === next.value[a]) a++;
  let b = 0;
  while (b < prev.length - a && b < next.value.length - a && prev[prev.length - 1 - b] === next.value[next.value.length - 1 - b]) b++;
  const insert = next.value.slice(a, next.value.length - b);
  ta.focus();
  ta.setSelectionRange(a, prev.length - b);
  // execCommand keeps the native undo stack; fall back to setRangeText where unsupported.
  const exec = document.execCommand.bind(document) as (command: string, showUi?: boolean, value?: string) => boolean;
  const ok = insert ? exec('insertText', false, insert) : exec('delete');
  if (!ok || ta.value !== next.value) {
    ta.value = next.value;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  ta.setSelectionRange(next.start, next.end);
}

export default function CodeEditor({
  value,
  onChange,
  lang,
  label,
  onRun,
  onRunTests,
  errorLine,
  readOnly,
  minLines = 3,
  className,
  id,
  describedBy,
  autoFocus,
}: CodeEditorProps) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const [focused, setFocused] = useState(false);
  const [tabMovesFocus, setTabMovesFocus] = useState(false);
  const lines = useMemo(() => toLines(highlightToHtml(value, lang).replace(/ $/, '')), [value, lang]);
  const padded = lines.length < minLines ? [...lines, ...Array.from({ length: minLines - lines.length }, () => '')] : lines;

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey && onRunTests) onRunTests();
        else onRun?.();
        return;
      }
      if (e.key === 'Escape') {
        setTabMovesFocus(true);
        return;
      }
      if (readOnly) return;
      const s: EditState = { value: el.value, start: el.selectionStart, end: el.selectionEnd };
      if (e.key === 'Tab' && !mod && !e.altKey) {
        if (tabMovesFocus) return; // let the browser move focus
        e.preventDefault();
        applyEdit(el, e.shiftKey ? dedent(s, lang) : indent(s, lang));
      } else if (e.key === 'Enter' && !e.shiftKey && !mod && !e.altKey && !e.nativeEvent.isComposing) {
        e.preventDefault();
        applyEdit(el, newline(s, lang));
      } else if (e.key === 'Backspace' && !mod && !e.altKey) {
        const next = smartBackspace(s, lang);
        if (next) {
          e.preventDefault();
          applyEdit(el, next);
        }
      } else if (mod && e.key === '/') {
        e.preventDefault();
        applyEdit(el, toggleComment(s, lang));
      } else if (mod && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        applyEdit(el, e.key === ']' ? indent({ ...s, end: Math.max(s.end, s.start + 1) }, lang) : dedent(s, lang));
      } else if (tabMovesFocus) setTabMovesFocus(false);
    },
    [lang, onRun, onRunTests, readOnly, tabMovesFocus],
  );

  return (
    <div className={`ed${className ? ` ${className}` : ''}`} data-focused={focused || undefined} data-lang={lang} style={{ '--ed-digits': String(Math.max(2, String(padded.length).length)) } as CSSProperties}>
      <pre className="ed-mirror" aria-hidden="true">
        {padded.map((html, i) => (
          <div key={i} className="ed-line" data-error={errorLine === i + 1 || undefined} data-n={i + 1} dangerouslySetInnerHTML={{ __html: html || '​' }} />
        ))}
      </pre>
      <textarea
        ref={ta}
        id={id}
        className="ed-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => (setFocused(false), setTabMovesFocus(false))}
        aria-label={label}
        aria-describedby={[describedBy, hintId].filter(Boolean).join(' ')}
        aria-invalid={errorLine ? true : undefined}
        readOnly={readOnly}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        data-gramm="false"
        autoFocus={autoFocus}
      />
      <span id={hintId} className="sr-only">
        Code editor. Tab indents; press Escape, then Tab, to move focus out. Control or Command plus Enter runs the code.
      </span>
      {focused && tabMovesFocus && (
        <span className="ed-tabhint" aria-hidden="true">
          Tab moves focus
        </span>
      )}
    </div>
  );
}
