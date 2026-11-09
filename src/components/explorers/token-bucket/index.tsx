/**
 * Token-bucket rate limiter explorer: tune capacity and refill rate, send traffic by hand or
 * with a steady or bursty generator, and watch tokens, accepted and rejected requests over time.
 * Owner: lab-sys.
 */
import { useState } from 'react';
import { Pause, Play, RotateCcw, Send } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Explain, ExplorerFrame, RangeField, Segmented, Stat, useInterval } from '../../../lib/lab-sys/ui';
import { arrivalsBetween, fresh, refill, take, type Bucket, type BucketParams, type Traffic } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'token-bucket',
  title: 'Token-bucket rate limiter',
  summary: 'Tune bucket capacity and refill rate, send steady or bursty traffic, and see which requests are allowed, rejected and when to retry.',
  category: 'distributed',
  stage: 8,
  tags: ['rate limiting', 'token bucket', 'throttling', '429', 'bursts', 'api gateway'],
  height: 640,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  capacity: number;
  rate: number;
}

const TICK = 100; // ms of simulated time per tick (1× speed)
const WINDOW = 20_000; // ms shown in the chart

interface Ev {
  t: number;
  ok: boolean;
}

export default function TokenBucketExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [params, setParams] = useState<BucketParams>({ capacity: clampNum(initial.capacity, 1, 30, 10), rate: clampNum(initial.rate, 0.5, 20, 2) });
  const [traffic, setTraffic] = useState<Traffic>('steady');
  const [rps, setRps] = useState(3);
  const [running, setRunning] = useState(false);
  const [now, setNow] = useState(0);
  const [bucket, setBucket] = useState<Bucket>(() => fresh(params));
  const [samples, setSamples] = useState<{ t: number; v: number }[]>([{ t: 0, v: params.capacity }]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [last, setLast] = useState<{ ok: boolean; retry: number } | null>(null);

  const send = (times: number[], at: number, b0: Bucket) => {
    let b = b0;
    const evs: Ev[] = [];
    let lastD: { ok: boolean; retry: number } | null = null;
    for (const t of times) {
      const d = take(b, params, t);
      b = d.bucket;
      evs.push({ t, ok: d.allowed });
      lastD = { ok: d.allowed, retry: d.retryAfterMs };
    }
    const after = refill(b, params, at);
    return { b: after, evs, lastD };
  };

  const advance = () => {
    const to = now + TICK;
    const arr = arrivalsBetween(traffic, rps, now, to);
    const { b, evs, lastD } = send(arr, to, bucket);
    setBucket(b);
    setNow(to);
    setSamples((s) => [...s.filter((x) => x.t >= to - WINDOW - 1000), { t: to, v: b.tokens }]);
    if (evs.length) {
      setEvents((e) => [...e.filter((x) => x.t >= to - WINDOW - 1000), ...evs]);
      setLast(lastD);
    }
  };
  useInterval(advance, TICK, running);

  const manual = (n: number) => {
    const times = Array.from({ length: n }, () => now);
    const { b, evs, lastD } = send(times, now, bucket);
    setBucket(b);
    setEvents((e) => [...e, ...evs]);
    setSamples((s) => [...s, { t: now, v: b.tokens }]);
    setLast(lastD);
  };

  const reset = (p = params) => {
    setRunning(false);
    setNow(0);
    setBucket(fresh(p));
    setSamples([{ t: 0, v: p.capacity }]);
    setEvents([]);
    setLast(null);
  };

  const recent = events.filter((e) => e.t > now - 10_000);
  const okCount = recent.filter((e) => e.ok).length;
  const tokensNow = refill(bucket, params, now).tokens;

  // chart geometry
  const W = 600;
  const H = 210;
  const top = 14;
  const plotH = 130;
  const t0 = Math.max(0, now - WINDOW);
  const x = (t: number) => 40 + ((t - t0) / WINDOW) * (W - 50);
  const y = (v: number) => top + plotH - (v / params.capacity) * plotH;
  const pts = samples.filter((s) => s.t >= t0).map((s) => `${x(s.t).toFixed(1)},${y(s.v).toFixed(1)}`);

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Token bucket explorer"
      lead={
        <>
          A <strong>token bucket</strong> holds up to <em>capacity</em> tokens and refills at a steady <em>rate</em>. Every request spends one token; with the bucket empty the request is rejected (HTTP <code>429 Too Many Requests</code>, ideally with a <code>Retry-After</code> header). Capacity sets how big a <strong>burst</strong> may be, rate sets the <strong>sustained</strong> throughput.
        </>
      }
      tryThis={[
        'Steady traffic slightly above the refill rate: the bucket drains, then exactly "rate" requests per second get through.',
        'Switch to bursty traffic with the same average. Raise capacity until the bursts fit.',
        'Pause and press "Send 10 at once" with a full bucket, then again immediately.',
      ]}
    >
      <div className="lsx-fields">
        <RangeField
          label="Capacity (burst size)"
          value={params.capacity}
          min={1}
          max={30}
          onChange={(v) => {
            const p = { ...params, capacity: v };
            setParams(p);
            setBucket((b) => ({ ...b, tokens: Math.min(b.tokens, v) }));
          }}
          format={(v) => `${v} tokens`}
        />
        <RangeField label="Refill rate" value={params.rate} min={0.5} max={20} step={0.5} onChange={(v) => setParams({ ...params, rate: v })} format={(v) => `${v} / s`} />
        <RangeField label="Incoming traffic (average)" value={rps} min={0.5} max={30} step={0.5} onChange={setRps} format={(v) => `${v} req/s`} />
      </div>
      <div className="lsx-toolbar">
        <Segmented
          label="Traffic"
          value={traffic}
          onChange={setTraffic}
          options={[
            { value: 'steady', label: 'Steady' },
            { value: 'bursty', label: 'Bursty' },
            { value: 'manual', label: 'Manual only' },
          ]}
        />
        <div className="lsx-group">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setRunning((r) => !r)} aria-pressed={running}>
            {running ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {running ? 'Pause clock' : 'Run clock'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => manual(1)}>
            <Send size={14} aria-hidden="true" /> Send 1
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => manual(10)}>
            Send 10 at once
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => reset()}>
            <RotateCcw size={14} aria-hidden="true" /> Reset
          </button>
        </div>
      </div>
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <svg className="lsx-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Tokens over the last 20 seconds; now ${tokensNow.toFixed(1)} of ${params.capacity}. In the last 10 seconds ${okCount} requests allowed and ${recent.length - okCount} rejected.`}>
            <line x1={40} x2={W - 10} y1={y(params.capacity)} y2={y(params.capacity)} className="edge edge-muted edge-dashed" />
            <line x1={40} x2={W - 10} y1={y(0)} y2={y(0)} className="edge edge-muted" />
            <text x={34} y={y(params.capacity) + 4} textAnchor="end" className="t-subtle t-small">
              {params.capacity}
            </text>
            <text x={34} y={y(0) + 4} textAnchor="end" className="t-subtle t-small">
              0
            </text>
            <text x={44} y={y(params.capacity) - 4} className="t-subtle t-small">
              capacity
            </text>
            {pts.length > 1 && <polyline points={pts.join(' ')} className="lsx-tb-line" />}
            <text x={34} y={168} textAnchor="end" className="t-success t-small">
              allowed
            </text>
            <text x={34} y={190} textAnchor="end" className="t-danger t-small">
              429
            </text>
            {events
              .filter((e) => e.t >= t0)
              .map((e, i) =>
                e.ok ? <line key={i} x1={x(e.t)} x2={x(e.t)} y1={158} y2={170} className="lsx-tb-ok" /> : <path key={i} d={`M${x(e.t) - 3},${183} l6,6 M${x(e.t) + 3},${183} l-6,6`} className="lsx-tb-no" />,
              )}
            <text x={W - 10} y={H - 2} textAnchor="end" className="t-subtle t-small">
              t = {(now / 1000).toFixed(1)} s
            </text>
            <text x={40} y={H - 2} className="t-subtle t-small">
              {(t0 / 1000).toFixed(0)} s
            </text>
          </svg>
          <div className="lsx-tb-bucket" aria-hidden="true">
            <span style={{ ['--value' as string]: `${(tokensNow / params.capacity) * 100}%` }} />
          </div>
        </div>
        <div className="lsx-side">
          <div className="lsx-stats">
            <Stat label="Tokens now" value={tokensNow.toFixed(1)} hint={`of ${params.capacity}`} tone="accent" />
            <Stat label="Allowed (10 s)" value={okCount} tone="success" />
            <Stat label="Rejected (10 s)" value={recent.length - okCount} tone={recent.length - okCount ? 'danger' : 'default'} />
          </div>
          {last ? (
            <Explain title={last.ok ? 'Last request allowed' : 'Last request rejected: 429'} tone={last.ok ? 'success' : 'danger'}>
              {last.ok
                ? 'It spent one token. Tokens are refilled lazily: the limiter only stores the token count and a timestamp, and on each request adds rate × elapsed time.'
                : `No whole token was left. At ${params.rate}/s the next token arrives in ${last.retry} ms, so the server can answer with Retry-After: ${Math.max(1, Math.ceil(last.retry / 1000))}.`}
            </Explain>
          ) : (
            <Explain title="Bucket full">Run the clock or send requests by hand. Long-run throughput can never exceed the refill rate ({params.rate}/s), however full the bucket starts.</Explain>
          )}
          <p className="lsx-note">In a cluster the bucket state lives in a shared store (often Redis with an atomic script) so every server enforces one limit. Related algorithms: leaky bucket (smooths output), fixed window and sliding window counters.</p>
        </div>
      </div>
    </ExplorerFrame>
  );
}

function clampNum(v: unknown, lo: number, hi: number, dflt: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
}
