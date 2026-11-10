/**
 * Shared UI kit for lab-ds explorers: root, toolbar fields, segmented control, step controls,
 * narration, canvas, legend, pseudo-code panel, complexity table. Tokens only (lab.css).
 * Owner: lab-ds.
 */
import { useId, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Pause, Play } from 'lucide-react';
import type { Frame, Mark } from './trace';
import type { Speed, TraceApi } from './useTrace';
import './lab.css';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ root */

export function LabRoot({ title, children, onKeyDown, standalone, className }: { title: string; children: ReactNode; onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void; standalone?: boolean; className?: string }) {
  return (
    // The group receives the step shortcuts that bubble up from its buttons; it is not itself focusable.
    <div className={cx('lab', standalone && 'lab-standalone', className)} role="group" aria-label={title} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

export function Toolbar({ children, label = 'Operations' }: { children: ReactNode; label?: string }) {
  return (
    <div className="lab-toolbar" role="group" aria-label={label}>
      {children}
    </div>
  );
}

export function ToolGroup({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="lab-toolgroup" role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  width?: 'xs' | 'sm' | 'md' | 'lg';
  hideLabel?: boolean;
};

export function Field({ label, value, onChange, onEnter, width = 'sm', hideLabel, ...rest }: FieldProps) {
  const id = useId();
  return (
    <span className={cx('lab-field', `lab-field-${width}`)}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'lab-field-label'}>
        {label}
      </label>
      <input
        id={id}
        className="input lab-input"
        value={value}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        {...rest}
      />
    </span>
  );
}

export interface SegOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

/** Single-choice segmented control built from buttons with aria-pressed (each is a Tab stop). */
export function Segmented<T extends string>({ label, value, options, onChange, hideLabel }: { label: string; value: T; options: SegOption<T>[]; onChange: (v: T) => void; hideLabel?: boolean }) {
  return (
    <span className="lab-seg-wrap">
      <span className={hideLabel ? 'sr-only' : 'lab-field-label'} id={`seg-${label.replace(/\W+/g, '-')}`}>
        {label}
      </span>
      <span className="segmented lab-seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === value} title={o.title} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </span>
    </span>
  );
}

export function ErrorText({ message }: { message?: string | null }) {
  return (
    <p className="lab-error" role="alert" hidden={!message}>
      {message}
    </p>
  );
}

/* ---------------------------------------------------------- step controls */

const SPEEDS: SegOption<Speed>[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

export function TraceControls<S>({ trace }: { trace: TraceApi<S> }) {
  const n = trace.frames.length;
  const scrubId = useId();
  return (
    <div className="lab-controls" role="group" aria-label="Step controls">
      <div className="lab-controls-buttons">
        <button type="button" className="icon-btn" onClick={trace.first} disabled={trace.atStart} aria-label="First step" title="First step (Home)">
          <ChevronsLeft size={16} aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" onClick={trace.prev} disabled={trace.atStart} aria-label="Previous step" title="Previous step (Left arrow)">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <button type="button" className="btn btn-secondary btn-sm lab-play" onClick={trace.toggle} disabled={n < 2} aria-label={trace.playing ? 'Pause' : 'Play'} title="Play or pause (P)">
          {trace.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          <span>{trace.playing ? 'Pause' : trace.atEnd && n > 1 ? 'Replay' : 'Play'}</span>
        </button>
        <button type="button" className="icon-btn" onClick={trace.next} disabled={trace.atEnd} aria-label="Next step" title="Next step (Right arrow)">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" onClick={trace.last} disabled={trace.atEnd} aria-label="Last step" title="Last step (End)">
          <ChevronsRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="lab-scrub">
        <label htmlFor={scrubId} className="lab-step-count">
          Step <strong>{trace.index + 1}</strong> of {n}
        </label>
        <input id={scrubId} type="range" className="lab-range" min={0} max={Math.max(0, n - 1)} value={trace.index} disabled={n < 2} onChange={(e) => trace.go(Number(e.target.value))} aria-valuetext={`Step ${trace.index + 1} of ${n}: ${trace.frame.title}`} />
      </div>
      <div className="lab-controls-prefs">
        <Segmented label="Speed" hideLabel value={trace.speed} options={SPEEDS} onChange={trace.setSpeed} />
        <label className="lab-check">
          <input type="checkbox" checked={trace.autoplay} onChange={(e) => trace.setAutoplay(e.target.checked)} />
          Auto-play
        </label>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- narration */

export function Narration<S>({ trace, extra }: { trace: TraceApi<S>; extra?: ReactNode }) {
  const f: Frame<S> = trace.frame;
  return (
    <div className="lab-narration" data-tone={f.tone ?? 'neutral'}>
      <div className="lab-narration-meta">
        {trace.label !== 'start' && trace.label !== 'reset' && <span className="code-chip">{trace.label}</span>}
        <span className="lab-narration-step">
          {trace.index + 1}/{trace.frames.length}
        </span>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="lab-narration-title">{f.title}</p>
        {f.detail && <p className="lab-narration-detail">{f.detail}</p>}
      </div>
      {extra}
    </div>
  );
}

/* ----------------------------------------------------------------- canvas */

export function Canvas({ label, children, className, minHeight }: { label: string; children: ReactNode; className?: string; minHeight?: number }) {
  return (
    <div className={cx('lab-canvas', className)} role="region" aria-label={label} tabIndex={0} data-lab-scroll="" style={minHeight ? ({ '--lab-canvas-min': `${minHeight}px` } as CSSProperties) : undefined}>
      {children}
    </div>
  );
}

/* ----------------------------------------------------------------- legend */

export const MARK_LABELS: Record<Mark, string> = {
  active: 'current',
  compare: 'comparing',
  found: 'found',
  new: 'inserted',
  removed: 'removed',
  visited: 'visited',
  path: 'path',
  muted: 'ignored',
  pivot: 'pivot',
  sorted: 'in final place',
};

export function Legend({ marks, labels = {} }: { marks: Mark[]; labels?: Partial<Record<Mark, string>> }) {
  return (
    <ul className="lab-legend" aria-label="Legend">
      {marks.map((m) => (
        <li key={m}>
          <span className="lab-swatch" data-mark={m} aria-hidden="true" />
          {labels[m] ?? MARK_LABELS[m]}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------- code panel */

export function CodePanel({ lines, active, title = 'Pseudo-code' }: { lines: string[]; active?: number; title?: string }) {
  return (
    <figure className="lab-code">
      <figcaption className="lab-code-title">{title}</figcaption>
      <pre>
        <code>
          {lines.map((l, i) => (
            <span key={i} className="lab-code-line" data-active={active === i + 1 ? 'true' : undefined} aria-current={active === i + 1 ? 'step' : undefined}>
              <span className="lab-code-no" aria-hidden="true">
                {i + 1}
              </span>
              {l || ' '}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}

/* ------------------------------------------------------------------ stats */

export function Stats({ items }: { items: { label: string; value: ReactNode; hint?: string }[] }) {
  return (
    <dl className="lab-stats">
      {items.map((s) => (
        <div key={s.label} title={s.hint}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------------------- complexity */

export interface ComplexityRow {
  op: string;
  average: string;
  worst: string;
  note?: string;
}

export function Complexity({ rows, caption = 'Cost of each operation', open }: { rows: ComplexityRow[]; caption?: string; open?: boolean }) {
  return (
    <details className="lab-details" open={open}>
      <summary>Complexity</summary>
      <div className="lab-table-wrap">
        <table className="table lab-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Operation</th>
              <th scope="col">Average</th>
              <th scope="col">Worst</th>
              <th scope="col">Why</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.op}>
                <th scope="row">{r.op}</th>
                <td className="font-mono">{r.average}</td>
                <td className="font-mono">{r.worst}</td>
                <td>{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Collapsible "How it works" explanation shown under an explorer. */
export function About({ children, title = 'How it works', open }: { children: ReactNode; title?: string; open?: boolean }) {
  return (
    <details className="lab-details" open={open}>
      <summary>{title}</summary>
      <div className="lab-about">{children}</div>
    </details>
  );
}

/** Recent operations, newest first. */
export function History<S>({ trace }: { trace: TraceApi<S> }) {
  if (trace.log.length === 0) return null;
  return (
    <div className="lab-history">
      <span className="lab-field-label">History</span>
      <ol>
        {trace.log.map((e) => (
          <li key={e.id} className="code-chip">
            {e.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function KeyboardHint() {
  return (
    <p className="lab-kbd-hint">
      <span className="kbd">←</span> <span className="kbd">→</span> step · <span className="kbd">Home</span> <span className="kbd">End</span> jump · <span className="kbd">P</span> play
    </p>
  );
}
