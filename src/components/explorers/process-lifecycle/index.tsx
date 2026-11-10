/**
 * Process lifecycle explorer: drive one process through New → Ready → Running → Blocked →
 * Zombie → Terminated by firing the events that cause each transition. Owner: lab-sys.
 */
import { useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Arrow, Chip, EventLog, Explain, ExplorerFrame, Stat, useElementWidth, useInterval, useReducedMotion, type EdgeTone, type LogEntry } from '../../../lib/lab-sys/ui';
import { Play, RotateCcw, Square } from 'lucide-react';
import { STATE_INFO, TRANSITIONS, TYPICAL_LIFE, apply, available, countersOf, whyNot, type PEvent, type PState } from './model';

export const meta: ExplorerMeta = {
  id: 'process-lifecycle',
  title: 'Process lifecycle',
  summary: 'Fire scheduler, I/O and exit events and watch a process move between new, ready, running, blocked, zombie and terminated.',
  category: 'systems',
  stage: 3,
  tags: ['processes', 'operating systems', 'scheduling', 'context switch', 'zombie', 'fork', 'wait'],
  height: 600,
  owner: 'lab-sys',
};

const W = 110;
const H = 38;
type Pos = Record<PState, { x: number; y: number }>;
type Edge = { x1: number; y1: number; x2: number; y2: number; lx: number; ly: number; anchor?: 'start' | 'middle' | 'end' };

/** Wide layout (two rows). */
const WIDE: { box: string; minW: number; pos: Pos; edges: Record<PEvent, Edge> } = {
  box: '0 0 720 235',
  minW: 540,
  pos: {
    new: { x: 70, y: 50 },
    ready: { x: 250, y: 50 },
    running: { x: 470, y: 50 },
    zombie: { x: 650, y: 50 },
    blocked: { x: 360, y: 200 },
    terminated: { x: 650, y: 200 },
  },
  edges: {
    admit: { x1: 125, y1: 50, x2: 195, y2: 50, lx: 160, ly: 40 },
    dispatch: { x1: 305, y1: 42, x2: 415, y2: 42, lx: 360, ly: 33 },
    preempt: { x1: 415, y1: 60, x2: 305, y2: 60, lx: 360, ly: 80 },
    block: { x1: 450, y1: 69, x2: 385, y2: 181, lx: 432, ly: 135, anchor: 'start' },
    wake: { x1: 335, y1: 181, x2: 268, y2: 69, lx: 290, ly: 135, anchor: 'end' },
    exit: { x1: 525, y1: 50, x2: 595, y2: 50, lx: 560, ly: 40 },
    reap: { x1: 650, y1: 69, x2: 650, y2: 181, lx: 660, ly: 128, anchor: 'start' },
  },
};

/** Narrow layout (phones): tall, so text keeps its size. */
const NARROW: typeof WIDE = {
  box: '0 0 360 470',
  minW: 0,
  pos: {
    new: { x: 75, y: 35 },
    ready: { x: 75, y: 130 },
    running: { x: 285, y: 130 },
    blocked: { x: 180, y: 250 },
    zombie: { x: 285, y: 345 },
    terminated: { x: 285, y: 440 },
  },
  edges: {
    admit: { x1: 75, y1: 54, x2: 75, y2: 111, lx: 83, ly: 87, anchor: 'start' },
    dispatch: { x1: 130, y1: 122, x2: 230, y2: 122, lx: 180, ly: 114 },
    preempt: { x1: 230, y1: 138, x2: 130, y2: 138, lx: 180, ly: 154 },
    block: { x1: 270, y1: 149, x2: 205, y2: 231, lx: 245, ly: 200, anchor: 'start' },
    wake: { x1: 155, y1: 231, x2: 90, y2: 149, lx: 112, ly: 200, anchor: 'end' },
    exit: { x1: 310, y1: 149, x2: 310, y2: 326, lx: 318, ly: 290, anchor: 'start' },
    reap: { x1: 285, y1: 364, x2: 285, y2: 421, lx: 293, ly: 397, anchor: 'start' },
  },
};

const SHORT: Record<PEvent, string> = { admit: 'admit', dispatch: 'dispatch', preempt: 'timer', block: 'I/O wait', wake: 'I/O done', exit: 'exit()', reap: 'wait()' };

export default function ProcessLifecycleExplorer({ standalone }: ExplorerProps) {
  const [state, setState] = useState<PState>('new');
  const [history, setHistory] = useState<PEvent[]>([]);
  const [auto, setAuto] = useState(false);
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const L = width !== null && width < 520 ? NARROW : WIDE;
  const reduced = useReducedMotion();
  const last = history.at(-1);
  const lastT = last ? TRANSITIONS.find((t) => t.event === last) : undefined;

  const fire = (e: PEvent) => {
    const next = apply(state, e);
    if (!next) return;
    setState(next);
    setHistory((h) => [...h, e]);
  };
  const reset = () => {
    setAuto(false);
    setState('new');
    setHistory([]);
  };

  useInterval(
    () => {
      const e = TYPICAL_LIFE[history.length];
      if (!e || state === 'terminated') {
        setAuto(false);
        return;
      }
      fire(e);
    },
    reduced ? 2200 : 1500,
    auto,
  );

  const counters = countersOf(history);
  const can = new Set(available(state).map((t) => t.event));
  const log: LogEntry[] = history.map((e, i) => {
    const t = TRANSITIONS.find((x) => x.event === e)!;
    return { t: `#${i + 1}`, text: `${t.label}: ${STATE_INFO[t.from].label} → ${STATE_INFO[t.to].label} (${t.actor})`, tone: i === history.length - 1 ? 'accent' : undefined };
  });

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Process lifecycle explorer"
      lead={
        <>
          A process is a running program plus the kernel's bookkeeping about it (the <strong>process control block</strong>). At any instant it is in exactly one state, and only specific events move it: the <strong>scheduler</strong> dispatches it, a <strong>timer interrupt</strong> preempts it, <strong>I/O</strong> blocks and wakes it, and <strong>exit()</strong> plus the parent's <strong>wait()</strong> end it.
        </>
      }
      tryThis={[
        'Press "Play a typical life" and follow the arrows, then do it yourself with the event buttons.',
        'From Blocked, try to dispatch: you cannot. A sleeping process must be woken (become Ready) before it can run.',
        'Stop at Zombie. In a real system, ps would show the process as <defunct> until the parent calls wait().',
      ]}
    >
      <div className="lsx-toolbar">
        <div className="lsx-group" role="group" aria-label="Events">
          {TRANSITIONS.map((t) => (
            <button key={t.event} type="button" className={`btn btn-sm ${can.has(t.event) ? 'btn-primary' : 'btn-secondary'}`} disabled={!can.has(t.event) || auto} onClick={() => fire(t.event)} title={can.has(t.event) ? t.explain : whyNot(state, t.event)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="lsx-group">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => (auto ? setAuto(false) : (reset(), setAuto(true)))} aria-pressed={auto}>
            {auto ? <Square size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {auto ? 'Stop' : 'Play a typical life'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={history.length === 0 && !auto}>
            <RotateCcw size={14} aria-hidden="true" /> Reset
          </button>
        </div>
      </div>

      <div ref={wrapRef} className="lsx-stage lsx-stage-plain lsx-scroll" tabIndex={0} role="group" aria-label="State diagram">
        <svg className="lsx-svg lsx-minw" viewBox={L.box} style={{ ['--min-w' as string]: `${L.minW}px` }} role="img" aria-label={`Process state diagram. Current state: ${STATE_INFO[state].label}. Possible next events: ${available(state).map((t) => t.label).join(', ') || 'none'}.`}>
          {TRANSITIONS.map((t) => {
            const g = L.edges[t.event];
            const tone: EdgeTone = last === t.event ? 'accent' : can.has(t.event) ? 'default' : 'muted';
            return (
              <g key={t.event}>
                <Arrow x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} tone={tone} />
                <text x={g.lx} y={g.ly} textAnchor={g.anchor ?? 'middle'} className={`t-small ${tone === 'accent' ? 't-accent t-strong' : tone === 'muted' ? 't-subtle' : 't-muted'}`}>
                  {SHORT[t.event]}
                </text>
              </g>
            );
          })}
          {(Object.keys(L.pos) as PState[]).map((s) => {
            const p = L.pos[s];
            const cur = s === state;
            return (
              <g key={s} className="anim">
                <rect x={p.x - W / 2} y={p.y - H / 2} width={W} height={H} rx={H / 2} className={cur ? 'box-accent' : s === 'zombie' || s === 'terminated' ? 'box-soft' : 'box'} />
                <text x={p.x} y={p.y + 4} textAnchor="middle" className={cur ? 't-accent t-strong' : 't-strong'}>
                  {STATE_INFO[s].label}
                </text>
                <text x={p.x} y={p.y + H / 2 + 14} textAnchor="middle" className="t-subtle t-mono t-small">
                  ps: {STATE_INFO[s].ps}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="lsx-split">
        <Explain title={lastT ? `${lastT.label} → ${STATE_INFO[state].label}` : 'A new process'} tone={state === 'terminated' ? 'success' : state === 'zombie' ? 'warning' : 'default'}>
          {lastT ? lastT.explain : 'The parent called fork(). The kernel is allocating a pid and a process control block; the new process cannot run until it is admitted to the run queue.'}{' '}
          <span className="text-fg">
            Now: {STATE_INFO[state].meaning}
          </span>
        </Explain>
        <div className="lsx-side">
          <div className="lsx-row">
            <span className="lsx-group-label">pid 4242</span>
            <Chip tone="accent">{STATE_INFO[state].label}</Chip>
            <Chip>ps {STATE_INFO[state].ps}</Chip>
          </div>
          <div className="lsx-stats">
            <Stat label="Context switches in" value={counters.contextSwitches} />
            <Stat label="Preemptions" value={counters.preemptions} />
            <Stat label="I/O waits" value={counters.ioWaits} />
          </div>
        </div>
      </div>
      <EventLog label="Transitions so far" entries={log} empty="No events yet. Admit the process to start." />
    </ExplorerFrame>
  );
}
