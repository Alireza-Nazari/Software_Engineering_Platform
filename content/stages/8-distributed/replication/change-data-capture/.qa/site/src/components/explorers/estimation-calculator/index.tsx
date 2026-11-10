/**
 * System-design estimation calculator: turn users, actions, read/write ratio, object size and
 * retention into QPS, storage, bandwidth and server counts, showing every formula with the
 * numbers substituted. Owner: lab-sys.
 */
import { useId, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Explain, ExplorerFrame, Stat, fmtBytes, fmtSI } from '../../../lib/lab-sys/ui';
import { PRESETS, SECONDS_PER_DAY, estimate, type EstimateInput } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'estimation-calculator',
  title: 'Back-of-the-envelope calculator',
  summary: 'Estimate QPS, peak load, storage, bandwidth and server count from a few assumptions, with every formula worked out.',
  category: 'architecture',
  stage: 8,
  tags: ['system design', 'estimation', 'capacity planning', 'qps', 'storage', 'bandwidth'],
  height: 720,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  preset: string;
}

interface FieldSpec {
  key: keyof EstimateInput;
  label: string;
  unit: string;
  min: number;
  step: number;
  hint: string;
}

const FIELDS: FieldSpec[] = [
  { key: 'dau', label: 'Daily active users', unit: 'users', min: 1, step: 1_000_000, hint: 'Users who show up on a typical day.' },
  { key: 'actionsPerUser', label: 'Requests per user per day', unit: 'req', min: 0, step: 1, hint: 'Reads and writes together.' },
  { key: 'readsPerWrite', label: 'Reads per write', unit: ':1', min: 0, step: 1, hint: '100 means read-heavy.' },
  { key: 'peakFactor', label: 'Peak / average', unit: '×', min: 1, step: 0.5, hint: 'Traffic is not flat; 2–5× is common.' },
  { key: 'objectBytes', label: 'Object size', unit: 'bytes', min: 1, step: 100, hint: 'Average stored item and read response.' },
  { key: 'retentionYears', label: 'Retention', unit: 'years', min: 0, step: 1, hint: 'How long data is kept.' },
  { key: 'replication', label: 'Replication factor', unit: 'copies', min: 1, step: 1, hint: 'Copies for durability; 3 is typical.' },
  { key: 'perServerQps', label: 'QPS per server', unit: 'req/s', min: 1, step: 100, hint: 'Measured capacity of one app server.' },
];

export default function EstimationCalculator({ initial, standalone }: ExplorerProps<Initial>) {
  const id = useId();
  const start = PRESETS.find((p) => p.id === initial.preset) ?? PRESETS[0]!;
  const [input, setInput] = useState<EstimateInput>(start.input);
  const [presetId, setPresetId] = useState<string | null>(start.id);
  const e = estimate(input);
  const preset = PRESETS.find((p) => p.id === presetId);
  const bits = (bps: number) => {
    const v = fmtSI(bps * 8);
    return /[A-Z]$/.test(v) ? `${v}bit/s` : `${v} bit/s`;
  };

  const set = (k: keyof EstimateInput, v: number) => {
    setPresetId(null);
    setInput((x) => ({ ...x, [k]: Number.isFinite(v) ? Math.max(0, v) : 0 }));
  };

  const steps: { label: string; formula: string; result: string }[] = [
    { label: 'Requests per day', formula: `${fmtSI(input.dau)} users × ${input.actionsPerUser}`, result: fmtSI(e.requestsPerDay) },
    { label: 'Average QPS', formula: `${fmtSI(e.requestsPerDay)} ÷ ${SECONDS_PER_DAY.toLocaleString('en-US')} s (≈ 10⁵)`, result: `${fmtSI(e.avgQps)}/s` },
    { label: 'Writes vs reads', formula: `1 write per ${input.readsPerWrite + 1} requests`, result: `${fmtSI(e.writeQps)} w/s · ${fmtSI(e.readQps)} r/s` },
    { label: 'Peak QPS', formula: `${fmtSI(e.avgQps)} × ${input.peakFactor}`, result: `${fmtSI(e.peakQps)}/s` },
    { label: 'Storage per day', formula: `${fmtSI(e.writesPerDay)} writes × ${fmtBytes(input.objectBytes)}`, result: fmtBytes(e.storagePerDay) },
    { label: 'Total storage', formula: `${fmtBytes(e.storagePerDay)} × 365 × ${input.retentionYears} y × ${input.replication} copies`, result: fmtBytes(e.storageTotal) },
    { label: 'Egress (average)', formula: `${fmtSI(e.readQps)} r/s × ${fmtBytes(input.objectBytes)}`, result: `${fmtBytes(e.egressBps)}/s` },
    { label: 'App servers at peak', formula: `${fmtSI(e.peakQps)} ÷ ${fmtSI(input.perServerQps)} per server`, result: `${e.servers} (+ headroom)` },
  ];

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Estimation calculator"
      lead={
        <>
          Before designing a system, estimate its size. A few assumptions (users, how often they act, how big the data is) give <strong>orders of magnitude</strong> for traffic, storage and bandwidth, and those decide the architecture: one database or many, whether you need a cache, a CDN, sharding. Round aggressively; one significant figure is enough. A day is about 10⁵ seconds.
        </>
      }
      tryThis={[
        'Load each preset and find the number that dominates: QPS for the shortener, storage and egress for photos.',
        'Multiply daily active users by 10. Which results scale linearly, and does the design have to change?',
        'Set reads per write to 0 and to 1000. Where should a cache go in each case?',
      ]}
    >
      <div className="lsx-group" role="group" aria-label="Presets">
        <span className="lsx-group-label">Presets</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="btn btn-secondary btn-sm"
            aria-pressed={presetId === p.id}
            onClick={() => {
              setInput(p.input);
              setPresetId(p.id);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="lsx-split lsx-split-even">
        <div className="lsx-est-fields">
          {FIELDS.map((f) => (
            <div key={f.key} className="lsx-field">
              <label className="label" htmlFor={`${id}-${f.key}`}>
                {f.label}
              </label>
              <div className="lsx-est-input">
                <input id={`${id}-${f.key}`} className="input" type="number" inputMode="decimal" min={f.min} step={f.step} value={input[f.key]} onChange={(ev) => set(f.key, Number(ev.currentTarget.value))} aria-describedby={`${id}-${f.key}-h`} />
                <span className="lsx-est-unit">{f.unit}</span>
              </div>
              <span id={`${id}-${f.key}-h`} className="hint">
                {f.key === 'dau' || f.key === 'objectBytes' ? `${f.key === 'dau' ? fmtSI(input.dau) : fmtBytes(input.objectBytes)} · ` : ''}
                {f.hint}
              </span>
            </div>
          ))}
        </div>
        <div className="lsx-side">
          <div className="lsx-stats" aria-live="polite">
            <Stat label="Average QPS" value={fmtSI(e.avgQps)} />
            <Stat label="Peak QPS" value={fmtSI(e.peakQps)} tone="accent" />
            <Stat label="Storage, total" value={fmtBytes(e.storageTotal)} hint={`${fmtBytes(e.storagePerDay)} per day`} />
            <Stat label="Peak egress" value={bits(e.peakEgressBps)} hint={`${fmtBytes(e.peakEgressBps)}/s`} />
            <Stat label="Ingress" value={bits(e.ingressBps)} />
            <Stat label="App servers" value={e.servers} hint="at peak, no headroom" />
          </div>
          <div>
            <h4 className="lsx-h">Worked out</h4>
            <ol className="lsx-est-steps">
              {steps.map((s) => (
                <li key={s.label}>
                  <span className="lsx-est-label">{s.label}</span>
                  <span className="lsx-est-formula">{s.formula}</span>
                  <span className="lsx-est-result">= {s.result}</span>
                </li>
              ))}
            </ol>
          </div>
          {preset && <Explain title={preset.label}>{preset.note}</Explain>}
          <p className="lsx-note">Rules of thumb: K = 10³, M = 10⁶, G = 10⁹. Plan for headroom (servers fail, traffic grows), and keep the assumptions written next to the numbers so others can challenge them.</p>
        </div>
      </div>
    </ExplorerFrame>
  );
}
