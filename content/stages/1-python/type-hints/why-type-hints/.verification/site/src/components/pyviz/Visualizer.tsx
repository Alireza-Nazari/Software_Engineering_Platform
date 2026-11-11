/**
 * "Watch Python run" (SPEC 6.1): runs the program under sys.settrace in Pyodide (worker), then
 * lets the learner step through every snapshot: line markers in the code, the call stack with
 * each frame's names, the heap of objects with "refers to" arrows, highlights for what the last
 * line changed, output so far, and a text mode that says the same in words.
 *
 * Used by the <PyViz> island (lessons) and the python-visualizer explorer (lab, editable).
 * Keyboard (focus anywhere inside): Left/Right step, Home/End first/last.
 * Owner: pyviz.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, LoaderCircle, Pause, Pencil, Play, RotateCcw, TriangleAlert } from 'lucide-react';
import { buildSteps } from '../../lib/pyviz/model';
import { layoutDiagram } from '../../lib/pyviz/layout';
import type { RawTrace, StepView, TraceOptions } from '../../lib/pyviz/types';
import type { VizExample } from '../../lib/pyviz/examples';
import MemorySvg from './MemorySvg';
import TextView from './TextView';
import './pyviz.css';

export type Tracer = (code: string, opts: TraceOptions) => Promise<RawTrace>;

export interface VisualizerProps {
  code: string;
  title?: string;
  /** URL prefix of the self-hosted runtimes (ends with "/"). */
  runtimeBase: string;
  /** Stable id within the page. */
  vizId: string;
  /** Let the learner edit the program (lab). */
  editable?: boolean;
  /** Start with ints/strs drawn as objects. */
  objects?: boolean;
  /** Example programs offered in a picker (lab). */
  examples?: VizExample[];
  /** Run immediately on mount (lab page). */
  autoRun?: boolean;
  /** Injected tracer (tests); defaults to the Pyodide worker. */
  tracer?: Tracer;
  /** false: no outer border/badge (when hosted inside an explorer frame). Default true. */
  framed?: boolean;
}

type Phase = 'idle' | 'loading' | 'ready' | 'error';
type View = 'diagram' | 'text';

const PLAY_MS = 900;
const COMPACT_BELOW = 560;

const EVENT_LABEL: Record<StepView['event'], string> = {
  line: 'Line',
  call: 'Call',
  resume: 'Resume',
  return: 'Return',
  yield: 'Yield',
  exception: 'Exception',
};

const defaultTracer =
  (runtimeBase: string): Tracer =>
  async (code, opts) => {
    const { traceInBrowser } = await import('./runtime');
    return traceInBrowser(code, opts, runtimeBase);
  };

export default function Visualizer({ code, title, runtimeBase, vizId, editable = false, objects = false, examples, autoRun = false, tracer, framed = true }: VisualizerProps) {
  const uid = useId().replace(/:/g, '');
  const [source, setSource] = useState(code.replace(/\n+$/, '\n'));
  const [objectsMode, setObjectsMode] = useState(objects);
  const [phase, setPhase] = useState<Phase>('idle');
  const [editing, setEditing] = useState(editable && !autoRun);
  const [error, setError] = useState<string | null>(null);
  const [trace, setTrace] = useState<RawTrace | null>(null);
  const [steps, setSteps] = useState<StepView[]>([]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>('diagram');
  const [exampleId, setExampleId] = useState<string>(examples?.find((e) => e.code === code)?.id ?? '');
  const [compact, setCompact] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLOListElement>(null);
  const runSeq = useRef(0);

  const lines = useMemo(() => source.replace(/\n$/, '').split('\n'), [source]);
  const step: StepView | undefined = steps[i];
  const last = steps.length - 1;
  const atEnd = i >= last;
  const example = examples?.find((e) => e.id === exampleId);

  const run = useCallback(
    async (src = source, objs = objectsMode) => {
      const seq = ++runSeq.current;
      setPhase('loading');
      setError(null);
      setPlaying(false);
      try {
        const t = await (tracer ?? defaultTracer(runtimeBase))(src, { objects: objs });
        if (seq !== runSeq.current) return;
        setTrace(t);
        setSteps(buildSteps(t));
        setI(0);
        setEditing(false);
        setPhase('ready');
      } catch (e) {
        if (seq !== runSeq.current) return;
        setError(e instanceof Error ? e.message : String(e));
        setPhase('error');
      }
    },
    [source, objectsMode, tracer, runtimeBase],
  );

  useEffect(() => {
    if (autoRun) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  // Compact diagram (single heap column) when the canvas is narrow.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < COMPACT_BELOW));
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  // Play: advance until the last step. Stepping by hand pauses.
  useEffect(() => {
    if (!playing) return;
    if (atEnd) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((x) => Math.min(x + 1, last)), PLAY_MS);
    return () => clearTimeout(t);
  }, [playing, i, atEnd, last]);

  // Keep the current line visible inside a scrolling code pane (never scrolls the page).
  useEffect(() => {
    const ol = codeRef.current;
    const li = ol?.querySelector<HTMLElement>('[data-next]');
    if (!ol || !li || ol.scrollHeight <= ol.clientHeight) return;
    const top = li.offsetTop - ol.offsetTop;
    if (top < ol.scrollTop || top + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = top - ol.clientHeight / 2;
  }, [i, steps]);

  /** Absolute step, or relative with `by` (functional update: rapid clicks never drop steps). */
  const go = (n: number, by = false) => {
    setPlaying(false);
    setI((x) => Math.max(0, Math.min(last, by ? x + n : n)));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (phase !== 'ready' || !steps.length || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('textarea, select, input')) return; // native controls keep their keys
    const keys: Record<string, () => void> = {
      ArrowRight: () => go(1, true),
      ArrowLeft: () => go(-1, true),
      Home: () => go(0),
      End: () => go(last),
    };
    const f = keys[e.key];
    if (f) {
      e.preventDefault();
      f();
    }
  };

  const layout = useMemo(() => (step ? layoutDiagram(step.diagram, { compact }) : null), [step, compact]);

  const errLine = trace?.error?.line ?? null;
  const showErrLine = errLine !== null && (steps.length === 0 || atEnd);
  const lineRole = step && step.event === 'line' ? 'next line to run' : 'current line';
  const announce = step && !playing ? `Step ${i + 1} of ${steps.length}. ${step.summary.join(' ')}` : '';

  const pickExample = (id: string) => {
    const ex = examples?.find((x) => x.id === id);
    setExampleId(id);
    if (!ex) return;
    runSeq.current++;
    setSource(ex.code);
    setObjectsMode(!!ex.objects);
    setSteps([]);
    setTrace(null);
    setPhase('idle');
    setEditing(false);
    void run(ex.code, !!ex.objects);
  };

  const label = title ? `Execution visualizer: ${title}` : 'Execution visualizer';

  return (
    <section className={`pyviz pv not-prose${framed ? '' : ' pv-bare'}`} data-pyviz={vizId} aria-label={label} onKeyDown={onKeyDown}>
      {/* ------------------------------------------------------------ bar */}
      <div className="runnable-bar pv-bar">
        <span className="runnable-label">
          {framed && <span className="badge badge-accent">Visualizer</span>}
          {title && <span className="code-title pv-title">{title}</span>}
        </span>
        <span className="pv-bar-actions">
          {phase === 'ready' && editable && !editing && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (runSeq.current++, setEditing(true), setPlaying(false))}>
              <Pencil size={13} aria-hidden />
              Edit
            </button>
          )}
          {phase === 'ready' && !editing ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => run()} title="Run the program again">
              <RotateCcw size={13} aria-hidden />
              Re-run
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => run()} disabled={phase === 'loading'}>
              {phase === 'loading' ? <LoaderCircle size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={13} aria-hidden />}
              {phase === 'loading' ? 'Tracing…' : 'Visualize'}
            </button>
          )}
        </span>
      </div>

      {examples && examples.length > 0 && (
        <div className="pv-examples">
          <label className="pv-field" htmlFor={`${uid}-ex`}>
            <span className="pv-field-label">Example</span>
            <select id={`${uid}-ex`} className="select pv-select" value={exampleId} onChange={(e) => pickExample(e.target.value)}>
              <option value="">Your own code</option>
              {examples.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title}
                </option>
              ))}
            </select>
          </label>
          {example && <p className="pv-watch">{example.watch}</p>}
        </div>
      )}

      <div className="pv-body">
        {/* ------------------------------------------------------------ left: code + output */}
        <div className="pv-col pv-col-code">
          <div className="pv-code-wrap">
            {editing ? (
              <label className="pv-editor-label" htmlFor={`${uid}-src`}>
                <span className="sr-only">Python code to visualize</span>
                <textarea
                  id={`${uid}-src`}
                  className="pv-editor"
                  value={source}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  rows={Math.min(24, Math.max(6, lines.length + 1))}
                  onChange={(e) => (setSource(e.target.value), setExampleId(''))}
                />
              </label>
            ) : (
              <ol ref={codeRef} className="pv-code" aria-label="Program">
                {lines.map((l, n) => {
                  const ln = n + 1;
                  const isNext = !!step && step.line === ln;
                  const isPrev = !!step && step.prevLine === ln;
                  const isErr = showErrLine && errLine === ln;
                  return (
                    <li key={n} data-next={isNext || undefined} data-prev={isPrev || undefined} data-error={isErr || undefined} aria-current={isNext ? 'step' : undefined}>
                      <span className="pv-marker" aria-hidden>
                        {isNext ? <ArrowRight size={13} strokeWidth={2.5} /> : null}
                      </span>
                      <span className="pv-ln" aria-hidden>
                        {ln}
                      </span>
                      <code>{l || ' '}</code>
                      {isNext && <span className="sr-only"> ({lineRole})</span>}
                      {isPrev && <span className="sr-only"> (line that just ran)</span>}
                      {isErr && <span className="sr-only"> (error here)</span>}
                    </li>
                  );
                })}
              </ol>
            )}
            {phase === 'ready' && step && !editing && (
              <p className="pv-code-legend" aria-hidden>
                <span className="pv-key pv-key-next">
                  <ArrowRight size={11} strokeWidth={2.5} /> {step.event === 'line' ? 'next to run' : 'current'}
                </span>
                <span className="pv-key pv-key-prev">just ran</span>
              </p>
            )}
          </div>

          <div className="pv-output">
            <div className="runnable-pane-head">
              <span>Output{phase === 'ready' && steps.length ? ' so far' : ''}</span>
            </div>
            <pre className="console pv-console" aria-label="Program output">
              {phase === 'ready' ? (step ? step.stdout : (trace?.stdout ?? '')) || <span className="pv-muted">Nothing printed yet.</span> : <span className="pv-muted">Output appears here.</span>}
            </pre>
          </div>
        </div>

        {/* ------------------------------------------------------------ right: controls + state */}
        <div className="pv-col pv-col-state">
          {phase === 'ready' && steps.length > 0 && (
            <div className="pv-controls" role="group" aria-label="Step controls">
              <span className="pv-transport">
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(0)} disabled={i === 0} aria-label="First step" aria-keyshortcuts="Home">
                  <ChevronFirst size={16} aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(-1, true)} disabled={i === 0} aria-label="Previous step" aria-keyshortcuts="ArrowLeft">
                  <ChevronLeft size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm pv-play"
                  onClick={() => (atEnd ? (setI(0), setPlaying(true)) : setPlaying((p) => !p))}
                  aria-label={playing ? 'Pause' : atEnd ? 'Replay from the start' : 'Play'}
                  aria-pressed={playing}
                >
                  {playing ? <Pause size={15} aria-hidden /> : atEnd ? <RotateCcw size={14} aria-hidden /> : <Play size={15} aria-hidden />}
                </button>
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(1, true)} disabled={atEnd} aria-label="Next step" aria-keyshortcuts="ArrowRight">
                  <ChevronRight size={16} aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(last)} disabled={atEnd} aria-label="Last step" aria-keyshortcuts="End">
                  <ChevronLast size={16} aria-hidden />
                </button>
              </span>
              <input
                type="range"
                className="pv-scrub"
                min={0}
                max={last}
                value={i}
                onChange={(e) => go(Number(e.target.value))}
                aria-label="Step"
                aria-valuetext={`Step ${i + 1} of ${steps.length}, line ${step?.line}`}
                style={{ ['--pct' as string]: `${last ? (i / last) * 100 : 100}%` }}
              />
              <span className="pv-count" aria-hidden>
                <span className="pv-count-now">{i + 1}</span>
                <span className="pv-count-sep">/</span>
                {steps.length}
              </span>
            </div>
          )}

          {phase === 'ready' && step && (
            <div className="pv-caption" data-event={step.event}>
              <span className={`badge ${step.event === 'exception' ? 'badge-danger' : step.event === 'line' ? 'badge-outline' : 'badge-accent'}`}>{EVENT_LABEL[step.event]}</span>
              <ul className="pv-summary">
                {step.summary.map((s, k) => (
                  <li key={k}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {phase === 'ready' && atEnd && trace?.truncated && (
            <p className="pv-notice" data-tone="warning" role="status">
              <TriangleAlert size={14} aria-hidden />
              Stopped after {trace.limit} steps. The visualizer shows the first {trace.limit}; trace a smaller input to see the end.
            </p>
          )}
          {phase === 'ready' && trace?.error && (atEnd || steps.length === 0) && (
            <p className="pv-notice" data-tone="danger" role="alert">
              <TriangleAlert size={14} aria-hidden />
              <span>
                {steps.length === 0 ? 'The code could not run: ' : 'Uncaught '}
                <code>
                  {trace.error.type}: {trace.error.msg}
                </code>
                {trace.error.line ? ` (line ${trace.error.line})` : ''}
              </span>
            </p>
          )}

          {phase === 'ready' && steps.length > 0 && (
            <div className="pv-view-bar">
              <span className="segmented" role="group" aria-label="View">
                <button type="button" aria-pressed={view === 'diagram'} onClick={() => setView('diagram')}>
                  Diagram
                </button>
                <button type="button" aria-pressed={view === 'text'} onClick={() => setView('text')}>
                  Text
                </button>
              </span>
              <label className="pv-check">
                <input type="checkbox" checked={objectsMode} onChange={(e) => (setObjectsMode(e.target.checked), void run(source, e.target.checked))} />
                Draw ints and strings as objects
              </label>
            </div>
          )}

          <div className="pv-canvas" ref={canvasRef} data-view={view}>
            {phase === 'idle' && (
              <div className="pv-empty">
                <p className="pv-empty-title">Watch this code run, one step at a time</p>
                <p className="pv-empty-text">Press Visualize. Each step shows the line about to run, the call stack with every frame’s names, and the objects those names refer to.</p>
                <p className="pv-empty-keys">
                  Step with <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd>, jump with <kbd className="kbd">Home</kbd> <kbd className="kbd">End</kbd>.
                </p>
              </div>
            )}
            {phase === 'loading' && (
              <div className="pv-empty" role="status">
                <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none pv-spin" aria-hidden />
                <p className="pv-empty-title">{trace ? 'Tracing…' : 'Starting Python…'}</p>
                <p className="pv-empty-text">{trace ? 'Recording every step of the program.' : 'The first run loads the Python runtime; later runs start instantly, also offline.'}</p>
                <div className="pv-skel" aria-hidden>
                  <span className="skeleton" />
                  <span className="skeleton" />
                  <span className="skeleton" />
                </div>
              </div>
            )}
            {phase === 'error' && (
              <div className="pv-empty" role="alert">
                <p className="pv-empty-title">Could not trace the program</p>
                <p className="pv-empty-text">{error}</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => run()}>
                  <RotateCcw size={13} aria-hidden />
                  Try again
                </button>
              </div>
            )}
            {phase === 'ready' && steps.length === 0 && !trace?.error && <p className="pv-empty-text pv-pad">The program has no steps to show.</p>}
            {phase === 'ready' && step && layout && view === 'diagram' && (
              <div className="pv-scroll" tabIndex={0} role="region" aria-label="Frames and objects diagram (scrolls)">
                <MemorySvg layout={layout} title={`Frames and objects at step ${i + 1}`} titleId={`${uid}-svg`} describedBy={`${uid}-sum`} className="pv-svg" />
              </div>
            )}
            {phase === 'ready' && step && view === 'text' && <TextView model={step.diagram} />}
          </div>
        </div>
      </div>

      <p id={`${uid}-sum`} className="sr-only" aria-live={playing ? 'off' : 'polite'}>
        {announce}
      </p>
    </section>
  );
}
