/**
 * Big-O growth plotter: the common complexity classes on one chart (linear or log scale), a
 * slider for n, a doubling walk, and a table of step counts and running times at the chosen n.
 * Owner: lab-ds.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { CURVES, doublingFactor, doublingWalk, formatCount, formatTime, superscript, type BigOState, type CurveId } from '../../../lib/lab/big-o';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, History, KeyboardHint, LabRoot, Narration, Segmented, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'big-o',
  title: 'Big-O growth plotter',
  summary: 'Plot O(1) to O(n!) on linear or log axes, drag n, double it step by step and read off how many steps and how long each class really takes.',
  category: 'algorithms',
  stage: 2,
  lessons: ['s2/analysis/big-o', 's2/analysis/big-omega-and-big-theta', 's2/analysis/constant-factors', 's2/analysis/measuring-growth-empirically', 's2/analysis/big-o-part-1'],
  tags: ['Big-O', 'complexity', 'growth', 'asymptotic', 'log scale'],
  height: 640,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  curves: CurveId[];
  maxN: number;
  scale: 'linear' | 'log';
}

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const H = 300;
const M = { l: 52, r: 76, t: 26, b: 34 };

function Chart({ st, width }: { st: BigOState; width: number }) {
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const W = Math.max(300, width);
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const shown = CURVES.filter((c) => st.enabled.includes(c.id));
  const log = st.scale === 'log';
  const poly = shown.filter((c) => !['exp', 'fact'].includes(c.id));
  const yMaxLog = log ? Math.min(30, Math.max(1, ...shown.map((c) => c.log10(st.maxN)))) : 0;
  const yMaxLin = log ? 0 : Math.max(1, ...(poly.length ? poly : shown).map((c) => Math.min(10 ** c.log10(st.maxN), 1e12)));
  const x = (n: number) => M.l + ((n - 1) / Math.max(1, st.maxN - 1)) * iw;
  const y = (l10: number) => (log ? M.t + ih - (Math.min(l10, yMaxLog * 1.02) / yMaxLog) * ih : M.t + ih - (Math.min(10 ** l10, yMaxLin * 1.05) / yMaxLin) * ih);
  const samples = Array.from({ length: 121 }, (_, i) => 1 + ((st.maxN - 1) * i) / 120);
  const ticksY = log ? Array.from({ length: 6 }, (_, i) => Math.round((yMaxLog * i) / 5)) : Array.from({ length: 5 }, (_, i) => (yMaxLin * i) / 4);
  const ticksX = Array.from({ length: 5 }, (_, i) => Math.round(1 + ((st.maxN - 1) * i) / 4));
  // Direct labels at the right edge (or where the curve leaves the plot), nudged apart.
  const labels = shown
    .map((c) => {
      const yy = Math.max(M.t + 4, y(c.log10(st.maxN)));
      return { c, yy };
    })
    .sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < labels.length; i++) if (labels[i]!.yy - labels[i - 1]!.yy < 13) labels[i]!.yy = labels[i - 1]!.yy + 13;
  const overflow = labels.length ? labels[labels.length - 1]!.yy - (M.t + ih + 4) : 0;
  if (overflow > 0) for (let i = labels.length - 1; i >= 0; i--) {
    const limit = i === labels.length - 1 ? M.t + ih + 4 : labels[i + 1]!.yy - 13;
    labels[i]!.yy = Math.min(labels[i]!.yy, limit);
  }
  const fmtLin = (v: number) => (v >= 1e6 ? `${(v / 10 ** Math.floor(Math.log10(v))).toFixed(1)}e${Math.floor(Math.log10(v))}` : Math.round(v).toLocaleString('en-US'));

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Growth of ${shown.map((c) => c.label).join(', ')} for n from 1 to ${st.maxN}, ${st.scale} scale. At n = ${st.n}: ${shown.map((c) => `${c.label} ${formatCount(c.log10(st.n))}`).join(', ')}.`} className="bigo-chart">
      <defs>
        <clipPath id={clipId}>
          <rect x={M.l} y={M.t - 2} width={iw + 2} height={ih + 4} />
        </clipPath>
      </defs>
      {ticksY.map((t, i) => {
        const yy = log ? y(t) : y(Math.log10(Math.max(t, 1e-9)));
        return (
          <g key={`y${i}`}>
            <line x1={M.l} x2={M.l + iw} y1={yy} y2={yy} className="bigo-grid" />
            <text x={M.l - 6} y={yy} className="bigo-tick" textAnchor="end" dominantBaseline="central">
              {log ? `10${superscript(t)}` : fmtLin(t)}
            </text>
          </g>
        );
      })}
      {ticksX.map((t) => (
        <text key={`x${t}`} x={x(t)} y={M.t + ih + 16} className="bigo-tick" textAnchor="middle">
          {t.toLocaleString('en-US')}
        </text>
      ))}
      <line x1={M.l} x2={M.l + iw} y1={M.t + ih} y2={M.t + ih} className="bigo-axis" />
      <line x1={M.l} x2={M.l} y1={M.t} y2={M.t + ih} className="bigo-axis" />
      <text x={M.l + iw} y={H - 4} className="bigo-tick" textAnchor="end">
        input size n
      </text>
      <text x={M.l - 44} y={4} className="bigo-tick" textAnchor="start" dominantBaseline="hanging">
        steps
      </text>
      <g clipPath={`url(#${clipId})`}>
        {shown.map((c) => (
          <polyline key={c.id} className={`bigo-line bigo-c${c.color}`} strokeDasharray={c.dash} points={samples.map((n) => `${x(n).toFixed(1)},${y(c.log10(n)).toFixed(1)}`).join(' ')} />
        ))}
      </g>
      <line x1={x(st.n)} x2={x(st.n)} y1={M.t} y2={M.t + ih} className="bigo-cursor" />
      {shown.map((c) => {
        const yy = y(c.log10(st.n));
        return yy >= M.t - 1 ? <circle key={`d${c.id}`} cx={x(st.n)} cy={yy} r={3.5} className={`bigo-dot bigo-c${c.color}`} /> : null;
      })}
      {labels.map(({ c, yy }) => (
        <text key={`l${c.id}`} x={M.l + iw + 6} y={yy} className={`bigo-label bigo-c${c.color}`} dominantBaseline="central">
          {c.label}
        </text>
      ))}
    </svg>
  );
}

export default function BigOExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const start = useMemo<BigOState>(
    () => ({
      n: 16,
      maxN: [16, 64, 1000].includes(Number(initial.maxN)) ? Number(initial.maxN) : 64,
      enabled: Array.isArray(initial.curves) ? (initial.curves as CurveId[]) : ['log', 'n', 'nlogn', 'n2', 'exp'],
      scale: initial.scale === 'log' ? 'log' : 'linear',
    }),
    [],
  );
  const trace = useTrace<BigOState>(start, 'Big-O describes how the number of steps grows as the input grows.', 'Constant factors and small inputs do not change the class. Drag n, switch to a log scale to see every curve at once, or double n step by step.');
  const s = trace.frame.state;
  const [ref, width] = useWidth<HTMLDivElement>(560);
  const sliderId = useId();

  const set = (patch: Partial<BigOState>, title?: string, detail?: string) => {
    const next = { ...trace.committed, ...patch };
    next.n = Math.min(next.n, next.maxN);
    trace.reset(next, title ?? `n = ${next.n.toLocaleString('en-US')}.`, detail);
  };
  const shown = CURVES.filter((c) => s.enabled.includes(c.id));

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <span className="lab-field bigo-slider">
          <label htmlFor={sliderId} className="lab-field-label">
            n = <strong className="font-mono">{s.n.toLocaleString('en-US')}</strong>
          </label>
          <input id={sliderId} type="range" className="lab-range" min={1} max={s.maxN} value={s.n} onChange={(e) => set({ n: Number(e.target.value) }, `n = ${Number(e.target.value).toLocaleString('en-US')}.`, 'The table below shows the step count of each class at this n.')} />
        </span>
        <Segmented label="Range of n" value={String(s.maxN) as '16' | '64' | '1000'} options={[{ value: '16', label: '1–16' }, { value: '64', label: '1–64' }, { value: '1000', label: '1–1000' }]} onChange={(v) => set({ maxN: Number(v) })} />
        <Segmented label="y-axis" value={s.scale} options={[{ value: 'linear', label: 'Linear' }, { value: 'log', label: 'Log' }]} onChange={(v) => set({ scale: v }, v === 'log' ? 'Log scale: each gridline is 10× the one below.' : 'Linear scale.', v === 'log' ? 'On a log scale polynomials become straight-ish lines and exponentials keep curving upward; it is the only way to see them all at once.' : 'On a linear scale the fast-growing curves leave the chart almost immediately: that is the point.')} />
        <ToolGroup>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => trace.run(doublingWalk(trace.committed))}>
            Double n step by step
          </button>
        </ToolGroup>
      </Toolbar>
      <fieldset className="bigo-curves">
        <legend className="lab-field-label">Curves</legend>
        {CURVES.map((c) => (
          <label key={c.id} className="bigo-curve-toggle">
            <input
              type="checkbox"
              checked={trace.committed.enabled.includes(c.id)}
              onChange={(e) => set({ enabled: e.target.checked ? [...trace.committed.enabled, c.id] : trace.committed.enabled.filter((x) => x !== c.id) }, `${e.target.checked ? 'Showing' : 'Hiding'} ${c.label}.`, `Example: ${c.example}.`)}
            />
            <svg width="18" height="8" aria-hidden="true">
              <line x1="1" x2="17" y1="4" y2="4" className={`bigo-line bigo-c${c.color}`} strokeDasharray={c.dash} />
            </svg>
            {c.label}
          </label>
        ))}
      </fieldset>
      <div ref={ref} className="bigo-measure">
        <Canvas label="Growth chart" minHeight={H + 8} className="bigo-canvas">
          {shown.length ? <Chart st={s} width={width - 20} /> : <p className="lab-empty">Select at least one curve.</p>}
        </Canvas>
      </div>
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <div className="lab-table-wrap">
        <table className="table lab-table">
          <caption className="sr-only">Steps and time at n = {s.n}</caption>
          <thead>
            <tr>
              <th scope="col">Class</th>
              <th scope="col">Steps at n = {s.n.toLocaleString('en-US')}</th>
              <th scope="col">At 10⁸ steps/s</th>
              <th scope="col">When n doubles</th>
              <th scope="col">Example</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id}>
                <th scope="row" className="font-mono">
                  {c.label}
                </th>
                <td className="font-mono">{formatCount(c.log10(s.n))}</td>
                <td>{formatTime(c.log10(s.n))}</td>
                <td className="font-mono">{doublingFactor(c, s.n)}</td>
                <td>{c.example}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <History trace={trace} />
      <About>
        <p>
          Big-O is an <strong>upper bound on growth</strong>, ignoring constant factors and lower-order terms: 3n² + 100n is O(n²). It says nothing about speed at small n, where an O(n²) insertion sort can beat an O(n log n) merge sort (which is why Timsort uses insertion sort on short runs).
        </p>
        <p>
          The time column assumes 10⁸ simple steps per second, a rough figure for compiled code; pure Python loops are 10 to 100 times slower. The shape is what matters: at n = 64, O(2ⁿ) already needs thousands of years.
        </p>
      </About>
    </LabRoot>
  );
}
