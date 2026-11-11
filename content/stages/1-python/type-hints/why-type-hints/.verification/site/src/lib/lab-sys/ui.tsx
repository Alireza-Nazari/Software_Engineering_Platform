/**
 * Shared UI kit for the lab-sys explorers: layout shell, step controls, form fields, stats,
 * explanation card and SVG helpers. Tokens only (see lab-sys.css). Owner: lab-sys.
 *
 * Nothing here touches `window` at module scope: explorer modules are also imported on the
 * server (the registry reads `meta` eagerly at build time).
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, Pause, Play, RotateCcw } from 'lucide-react';
import './lab-sys.css';

export type Tone = 'default' | 'accent' | 'success' | 'danger' | 'warning' | 'info' | 'muted';

/* ------------------------------------------------------------------ hooks */

/** True when the user asked the OS for reduced motion. Updates live. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Calls `fn` every `ms` while `active`. Pauses when the tab is hidden. */
export function useInterval(fn: () => void, ms: number, active: boolean) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') saved.current();
    }, ms);
    return () => window.clearInterval(id);
  }, [ms, active]);
}

/** Observe an element's content width (null until measured, e.g. during SSR). */
export function useElementWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number | null] {
  const ref = useRef<T>(null);
  const [w, setW] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export interface Stepper {
  index: number;
  total: number;
  atStart: boolean;
  atEnd: boolean;
  playing: boolean;
  set: (i: number) => void;
  next: () => void;
  prev: () => void;
  reset: () => void;
  toggle: () => void;
}

/**
 * Step through `total` frames (0 … total-1). Play advances every `intervalMs` and stops at the
 * end. With reduced motion, play still works (it is user-initiated and discrete) but the
 * interval is longer so text can be read.
 */
export function useStepper(total: number, { start = 0, intervalMs = 1400 }: { start?: number; intervalMs?: number } = {}): Stepper {
  const reduced = useReducedMotion();
  const clamp = useCallback((i: number) => (Number.isFinite(i) ? Math.max(0, Math.min(total - 1, Math.trunc(i))) : 0), [total]);
  const [index, setIndex] = useState(() => clamp(start));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setIndex((i) => clamp(i));
  }, [clamp]);

  const atEnd = index >= total - 1;
  useInterval(
    () => {
      setIndex((i) => {
        const n = clamp(i + 1);
        if (n >= total - 1) setPlaying(false);
        return n;
      });
    },
    reduced ? intervalMs * 1.5 : intervalMs,
    playing && !atEnd,
  );
  useEffect(() => {
    if (playing && atEnd) setPlaying(false);
  }, [playing, atEnd]);

  return {
    index,
    total,
    atStart: index <= 0,
    atEnd,
    playing,
    set: (i) => setIndex(clamp(i)),
    next: () => setIndex((i) => clamp(i + 1)),
    prev: () => setIndex((i) => clamp(i - 1)),
    reset: () => {
      setPlaying(false);
      setIndex(0);
    },
    toggle: () => {
      if (atEnd) {
        setIndex(0);
        setPlaying(true);
      } else setPlaying((p) => !p);
    },
  };
}

/* ------------------------------------------------------------------ layout */

export interface ExplorerFrameProps {
  /** Short explanatory paragraph: what the learner is looking at. */
  lead: ReactNode;
  /** "Try this" suggestions. Open by default in standalone mode. */
  tryThis?: ReactNode[];
  standalone?: boolean;
  children: ReactNode;
  /** Accessible name of the whole explorer region. */
  label: string;
}

export function ExplorerFrame({ lead, tryThis, standalone, children, label }: ExplorerFrameProps) {
  return (
    <section className="lsx" data-standalone={standalone ? 'true' : 'false'} aria-label={label}>
      <p className="lsx-lead">{lead}</p>
      {tryThis && tryThis.length > 0 && (
        <details className="lsx-howto" open={standalone}>
          <summary>
            <ChevronRight size={14} aria-hidden="true" />
            Try this
          </summary>
          <ul>
            {tryThis.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </details>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ controls */

export function StepControls({ stepper, label = 'Step', showPlay = true }: { stepper: Stepper; label?: string; showPlay?: boolean }) {
  const { index, total, atStart, atEnd, playing } = stepper;
  return (
    <div className="lsx-steps" role="group" aria-label={`${label} controls`}>
      <button type="button" className="icon-btn icon-btn-sm" onClick={stepper.reset} disabled={atStart && !playing} aria-label="Back to the first step" title="First step">
        <ChevronsLeft size={16} aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn icon-btn-sm" onClick={stepper.prev} disabled={atStart} aria-label="Previous step" title="Previous step">
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <span className="code-chip lsx-counter" aria-live="polite" aria-atomic="true">
        {label} {index + 1} / {total}
      </span>
      <button type="button" className="icon-btn icon-btn-sm" onClick={stepper.next} disabled={atEnd} aria-label="Next step" title="Next step">
        <ChevronRight size={16} aria-hidden="true" />
      </button>
      {showPlay && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={stepper.toggle} aria-pressed={playing}>
          {playing ? <Pause size={14} aria-hidden="true" /> : atEnd ? <RotateCcw size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {playing ? 'Pause' : atEnd ? 'Replay' : 'Play'}
        </button>
      )}
    </div>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

/** Radio group styled as a segmented control. Native radios give arrow-key navigation. */
export function Segmented<T extends string>({ label, options, value, onChange, hideLabel }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; hideLabel?: boolean }) {
  const name = useId();
  return (
    <div className="lsx-group" role="radiogroup" aria-label={label}>
      {!hideLabel && (
        <span className="lsx-group-label" aria-hidden="true">
          {label}
        </span>
      )}
      <div className="segmented lsx-segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="lsx-field">
      <div className="lsx-field-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{format(value)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
      {hint && (
        <span id={hintId} className="hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="lsx-field">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.currentTarget.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* ------------------------------------------------------------------ display */

export function Explain({ title, children, tone = 'default', live = true }: { title: ReactNode; children?: ReactNode; tone?: Tone; live?: boolean }) {
  return (
    <div className="lsx-explain" data-tone={tone} aria-live={live ? 'polite' : undefined} aria-atomic="true">
      <p className="lsx-explain-title">{title}</p>
      {children && <div className="lsx-explain-body">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone = 'default' }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  return (
    <div className="lsx-stat" data-tone={tone}>
      <span className="lsx-stat-label">{label}</span>
      <span className="lsx-stat-value">{value}</span>
      {hint && <span className="lsx-stat-hint">{hint}</span>}
    </div>
  );
}

export function Chip({ tone = 'default', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className="lsx-chip" data-tone={tone}>
      {children}
    </span>
  );
}

export function Bar({ value, tone = 'accent', label }: { value: number; tone?: Tone; label?: string }) {
  const pct = `${Math.max(0, Math.min(100, value)).toFixed(2)}%`;
  return (
    <div className="lsx-bar" data-tone={tone} role={label ? 'img' : undefined} aria-label={label}>
      <span style={{ ['--value' as string]: pct }} />
    </div>
  );
}

export interface LogEntry {
  t: string;
  text: ReactNode;
  tone?: Tone;
}

export function EventLog({ entries, label, empty = 'Nothing has happened yet.' }: { entries: LogEntry[]; label: string; empty?: string }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);
  if (entries.length === 0) {
    return (
      <div className="lsx-log" aria-label={label}>
        <p className="lsx-empty">{empty}</p>
      </div>
    );
  }
  return (
    <ol className="lsx-log" ref={ref} aria-label={label} tabIndex={0}>
      {entries.map((e, i) => (
        <li key={i} data-tone={e.tone}>
          <span className="lsx-log-time">{e.t}</span>
          <span>{e.text}</span>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ SVG helpers */

/** Arrowhead triangle at (x2,y2) pointing along the segment from (x1,y1). */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, size = 7): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p1 = [x2 - size * Math.cos(a - Math.PI / 7), y2 - size * Math.sin(a - Math.PI / 7)];
  const p2 = [x2 - size * Math.cos(a + Math.PI / 7), y2 - size * Math.sin(a + Math.PI / 7)];
  return `M${x2.toFixed(1)},${y2.toFixed(1)} L${p1[0]!.toFixed(1)},${p1[1]!.toFixed(1)} L${p2[0]!.toFixed(1)},${p2[1]!.toFixed(1)} Z`;
}

export type EdgeTone = 'default' | 'muted' | 'accent' | 'danger' | 'success';

/** A straight labeled-or-not arrow. */
export function Arrow({ x1, y1, x2, y2, tone = 'default', dashed, className = '' }: { x1: number; y1: number; x2: number; y2: number; tone?: EdgeTone; dashed?: boolean; className?: string }) {
  const edge = tone === 'default' ? 'edge' : `edge edge-${tone}`;
  const head = tone === 'default' ? 'head' : `head-${tone}`;
  return (
    <g className={`anim ${className}`}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className={`${edge}${dashed ? ' edge-dashed' : ''}`} />
      <path d={arrowHead(x1, y1, x2, y2)} className={head} />
    </g>
  );
}

/* ------------------------------------------------------------------ sequence diagram */

export interface SeqParticipant {
  id: string;
  label: string;
  sub?: string;
}

export interface SeqMessage {
  from: string;
  to: string;
  label: string;
  /** Small mono text under the arrow (fields, numbers). */
  detail?: string;
  /** encrypted: drawn as a double line (protected record); lost: ends in a cross; async: dashed. */
  kind?: 'normal' | 'encrypted' | 'lost' | 'async' | 'self';
  /** Optional note drawn next to the receiver's lane (e.g. a state name). */
  note?: string;
}

/**
 * Sequence diagram with every participant as a lane. Messages up to `current` are drawn,
 * `current` is highlighted, later ones are reserved space (no layout shift).
 * Wrapped in a horizontally scrollable region so text stays readable on phones.
 */
export function SequenceDiagram({
  participants,
  messages,
  current,
  title,
  laneWidth = 150,
  rowHeight = 50,
  onSelect,
}: {
  participants: SeqParticipant[];
  messages: SeqMessage[];
  current: number;
  title: string;
  laneWidth?: number;
  rowHeight?: number;
  onSelect?: (index: number) => void;
}) {
  const pad = 16;
  const headH = 46;
  // Draw at the container's real width so text keeps its size; below a minimum lane spacing
  // the region scrolls horizontally instead of shrinking the text.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState<number | null>(null);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setCw(Math.floor(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const minWidth = participants.length * 112 + pad * 2;
  const width = cw ? Math.max(cw, minWidth) : Math.max(320, participants.length * laneWidth);
  const spacing = (width - pad * 2) / participants.length;
  const fit = (text: string, lanes: number) => {
    const max = Math.max(10, Math.floor((lanes * spacing + spacing * 0.7) / 6.7));
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  const height = headH + 18 + messages.length * rowHeight + 12;
  const xOf = (id: string) => {
    const i = participants.findIndex((p) => p.id === id);
    return pad + (i + 0.5) * ((width - pad * 2) / participants.length);
  };
  // Keep the current message in view when the diagram is wider than its container.
  const cur = messages[current];
  const curMid = cur ? (xOf(cur.from) + xOf(cur.to)) / 2 : null;
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || curMid === null || el.scrollWidth <= el.clientWidth + 1) return;
    const scale = el.scrollWidth / width;
    const target = curMid * scale - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'auto' });
  }, [curMid, width]);
  const shown = messages.slice(0, current + 1);
  const desc = shown.map((m, i) => `${i + 1}. ${labelOf(participants, m.from)} to ${labelOf(participants, m.to)}: ${m.label}${m.detail ? ` (${m.detail})` : ''}${m.kind === 'lost' ? ' — lost' : ''}`).join('. ');

  return (
    <div className="lsx-scroll" ref={wrapRef} tabIndex={0} role="group" aria-label={`${title} (scrollable)`}>
      <svg className="lsx-svg lsx-minw" viewBox={`0 0 ${width} ${height}`} style={{ ['--min-w' as string]: `${minWidth}px` }} role="img" aria-label={`${title}. ${desc}`}>
        {participants.map((p) => {
          const x = xOf(p.id);
          const w = Math.min(spacing - 14, 132);
          return (
            <g key={p.id}>
              <line x1={x} y1={headH} x2={x} y2={height - 6} className="lane" />
              <rect x={x - w / 2} y={4} width={w} height={headH - 8} rx={8} className="box" />
              <text x={x} y={p.sub ? 22 : 29} textAnchor="middle" className="t-strong">
                {p.label}
              </text>
              {p.sub && (
                <text x={x} y={36} textAnchor="middle" className="t-subtle t-small">
                  {p.sub}
                </text>
              )}
            </g>
          );
        })}
        {messages.map((m, i) => {
          const y = headH + 18 + i * rowHeight + rowHeight * 0.55;
          const visible = i <= current;
          const isCur = i === current;
          const x1 = xOf(m.from);
          const x2raw = xOf(m.to);
          const dir = x2raw >= x1 ? 1 : -1;
          const lost = m.kind === 'lost';
          const x2 = lost ? x1 + (x2raw - x1) * 0.62 : x2raw - dir * 3;
          const tone: EdgeTone = isCur ? (lost ? 'danger' : 'accent') : 'default';
          const mid = (x1 + x2raw) / 2;
          const clickable = Boolean(onSelect) && visible;
          if (!visible) return <g key={i} aria-hidden="true" />;
          return (
            <g
              key={i}
              className={`anim${isCur ? '' : ' seq-past'}`}
              data-clickable={clickable ? 'true' : undefined}
              onClick={clickable ? () => onSelect?.(i) : undefined}
            >
              {m.kind === 'self' ? (
                <path d={`M${x1},${y - 8} h28 v16 h-26`} className={tone === 'accent' ? 'edge edge-accent' : 'edge'} />
              ) : (
                <>
                  {m.kind === 'encrypted' && <line x1={x1} y1={y - 3} x2={x2 - dir * 6} y2={y - 3} className={tone === 'accent' ? 'edge edge-accent edge-thin' : 'edge edge-thin'} />}
                  <Arrow x1={x1} y1={m.kind === 'encrypted' ? y + 1 : y} x2={x2} y2={m.kind === 'encrypted' ? y + 1 : y} tone={tone} dashed={m.kind === 'async'} />
                </>
              )}
              {lost && (
                <g className={isCur ? 't-danger' : 't-subtle'}>
                  <path d={`M${x2 - 6},${y - 6} l12,12 M${x2 + 6},${y - 6} l-12,12`} className={isCur ? 'edge edge-danger' : 'edge'} />
                </g>
              )}
              <text x={m.kind === 'self' ? x1 + 36 : mid} y={y - 7} textAnchor={m.kind === 'self' ? 'start' : 'middle'} className={`t-strong${isCur ? (lost ? ' t-danger' : ' t-accent') : ''}`}>
                <tspan className="t-subtle t-mono t-small">{i + 1} </tspan>
                {m.label}
              </text>
              {m.detail && (
                <text x={m.kind === 'self' ? x1 + 36 : mid} y={y + 15} textAnchor={m.kind === 'self' ? 'start' : 'middle'} className="t-muted t-mono t-small">
                  {fit(m.detail, Math.max(1, Math.abs(x2raw - x1) / spacing))}
                </text>
              )}
              {m.note && (
                <text x={x2raw + dir * 8} y={y + 4} textAnchor={dir > 0 ? 'start' : 'end'} className={`t-small${isCur ? ' t-accent' : ' t-subtle'}`}>
                  {m.note}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function labelOf(ps: SeqParticipant[], id: string) {
  return ps.find((p) => p.id === id)?.label ?? id;
}

/* ------------------------------------------------------------------ number formatting */

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** Human-readable SI (decimal) quantity: 1.2 K, 3.4 M … */
export function fmtSI(n: number, digits = 1): string {
  const abs = Math.abs(n);
  const units: [number, string][] = [
    [1e15, 'P'],
    [1e12, 'T'],
    [1e9, 'G'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [v, u] of units) if (abs >= v) return `${trim((n / v).toFixed(digits))} ${u}`;
  return trim(n.toFixed(abs < 10 && abs % 1 !== 0 ? digits : 0));
}

/** Decimal bytes (KB = 1000 B), as used in back-of-the-envelope estimates. */
export function fmtBytes(n: number, digits = 1): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
  let v = n;
  let i = 0;
  while (Math.abs(v) >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return `${trim(v.toFixed(i === 0 ? 0 : digits))} ${units[i]}`;
}

function trim(s: string): string {
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** Deterministic PRNG (mulberry32) so simulations replay identically. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
