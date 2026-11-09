/**
 * Memory hierarchy explorer: a log-scale latency ladder from registers to a cross-continent
 * round trip, and a cache simulator showing why access order decides speed. Owner: lab-sys.
 */
import { useMemo, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Bar, Explain, ExplorerFrame, RangeField, Segmented, Stat, StepControls, fmtInt, useStepper } from '../../../lib/lab-sys/ui';
import { GRID, LEVELS, PER_LINE, accessOrder, fmtNs, humanScale, logPct, simulateCache, stats, type Pattern } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'memory-hierarchy',
  title: 'Memory hierarchy and caches',
  summary: 'Compare latencies from registers to a cross-continent round trip, then watch cache hits and misses as you change the access pattern.',
  category: 'systems',
  stage: 3,
  tags: ['memory hierarchy', 'cache', 'latency', 'locality', 'cache misses', 'dram', 'ssd'],
  height: 680,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  view: 'ladder' | 'cache';
  pattern: Pattern;
}

const CODE: Record<Pattern, string> = {
  row: 'for r in range(16):\n    for c in range(16):\n        total += a[r][c]   # next element is next to this one',
  column: 'for c in range(16):\n    for r in range(16):\n        total += a[r][c]   # jumps 64 bytes every time',
  random: 'for i in shuffled_indices:\n    total += a_flat[i]    # no pattern for the hardware to exploit',
};

export default function MemoryHierarchyExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [view, setView] = useState<'ladder' | 'cache'>(initial.view === 'cache' ? 'cache' : 'ladder');
  return (
    <ExplorerFrame
      standalone={standalone}
      label="Memory hierarchy explorer"
      lead={
        <>
          Fast memory is small and expensive; big memory is slow. Computers stack them in a <strong>hierarchy</strong> and keep recently used data close to the CPU. Programs are fast when they have <strong>locality</strong>: they reuse data (temporal) and touch neighbouring bytes (spatial), because memory moves in 64-byte <strong>cache lines</strong>.
        </>
      }
      tryThis={[
        'Turn on human scale: if an L1 hit took one second, how long would a disk seek take?',
        'In the cache simulator, run row order and column order over the same array. Same work, very different miss counts.',
        'Raise the cache to 16 lines with column order: once the whole array fits, misses stop after the first column.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: 'ladder', label: 'Latency ladder' },
            { value: 'cache', label: 'Cache simulator' },
          ]}
        />
      </div>
      {view === 'ladder' ? <Ladder /> : <CacheSim initialPattern={initial.pattern} />}
    </ExplorerFrame>
  );
}

function Ladder() {
  const [human, setHuman] = useState<'real' | 'human'>('real');
  const [sel, setSel] = useState('ram');
  const level = LEVELS.find((l) => l.id === sel) ?? LEVELS[0]!;
  const l1 = LEVELS.find((l) => l.id === 'l1')!;
  return (
    <>
      <Segmented
        label="Time scale"
        value={human}
        onChange={setHuman}
        options={[
          { value: 'real', label: 'Real time' },
          { value: 'human', label: 'If 1 ns = 1 s' },
        ]}
      />
      <div className="lsx-split">
        <ul className="lsx-ladder" aria-label="Latency by level, log scale">
          {LEVELS.map((l) => (
            <li key={l.id}>
              <button type="button" className="lsx-ladder-row" aria-pressed={l.id === sel} onClick={() => setSel(l.id)}>
                <span className="lsx-ladder-name">{l.name}</span>
                <span className="lsx-ladder-value">{human === 'human' ? humanScale(l.ns) : fmtNs(l.ns)}</span>
                <Bar value={logPct(l.ns)} tone={l.id === sel ? 'accent' : 'muted'} />
              </button>
            </li>
          ))}
        </ul>
        <div className="lsx-side">
          <Explain title={level.name}>
            {level.note} About {fmtInt(Math.max(1, level.ns / l1.ns))}× an L1 hit.
          </Explain>
          <dl className="lsx-kv">
            <dt>Typical latency</dt>
            <dd>{fmtNs(level.ns)}</dd>
            <dt>Human scale</dt>
            <dd>{humanScale(level.ns)}</dd>
            <dt>Typical size</dt>
            <dd>{level.size}</dd>
            <dt>Managed by</dt>
            <dd>{level.managedBy}</dd>
          </dl>
          <p className="lsx-note">Bars use a logarithmic scale: each step to the right is about 10× slower. Numbers are orders of magnitude for current hardware; measure your own machine before relying on any one of them.</p>
        </div>
      </div>
    </>
  );
}

function CacheSim({ initialPattern }: { initialPattern?: Pattern }) {
  const [pattern, setPattern] = useState<Pattern>(initialPattern === 'column' || initialPattern === 'random' ? initialPattern : 'row');
  const [capacity, setCapacity] = useState(8);
  const run = useMemo(() => simulateCache(accessOrder(pattern), capacity), [pattern, capacity]);
  const stepper = useStepper(run.accesses.length + 1, { intervalMs: 90 });
  const upto = stepper.index; // number of accesses done
  const done = run.accesses.slice(0, upto);
  const cur = upto > 0 ? run.accesses[upto - 1] : undefined;
  const resident = new Set(upto > 0 ? run.resident[upto - 1] : []);
  const st = stats(done);
  const full = stats(run.accesses);

  const cellState = new Map<number, 'hit' | 'miss'>();
  done.forEach((a) => cellState.set(a.index, a.hit ? 'hit' : 'miss'));

  return (
    <>
      <div className="lsx-toolbar">
        <Segmented
          label="Access order"
          value={pattern}
          onChange={(p) => {
            setPattern(p);
            stepper.reset();
          }}
          options={[
            { value: 'row', label: 'Row by row' },
            { value: 'column', label: 'Column by column' },
            { value: 'random', label: 'Random' },
          ]}
        />
        <div className="lsx-cap">
          <RangeField
            label="Cache size"
            value={capacity}
            min={2}
            max={16}
            onChange={(v) => {
              setCapacity(v);
              stepper.reset();
            }}
            format={(v) => `${v} lines · ${v * 64} B`}
          />
        </div>
      </div>
      <div className="lsx-toolbar">
        <StepControls stepper={stepper} label="Access" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => stepper.set(run.accesses.length)} disabled={stepper.atEnd}>
          <FastForward size={14} aria-hidden="true" /> Run to end
        </button>
      </div>
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <div className="lsx-grid-wrap">
            <div className="lsx-grid-lines" aria-hidden="true">
              {Array.from({ length: GRID }, (_, r) => (
                <span key={r} data-resident={resident.has(r) ? 'true' : undefined}>
                  L{r}
                </span>
              ))}
            </div>
            <div className="lsx-grid" role="img" aria-label={`16 by 16 array; each row is one 64-byte cache line. ${st.hits} hits and ${st.misses} misses so far. Cached lines: ${[...resident].sort((a, b) => a - b).join(', ') || 'none'}.`}>
              {Array.from({ length: GRID * GRID }, (_, i) => (
                <span key={i} data-state={cellState.get(i)} data-current={cur?.index === i ? 'true' : undefined} data-cached={resident.has(Math.floor(i / PER_LINE)) ? 'true' : undefined} />
              ))}
            </div>
          </div>
          <div className="lsx-legend-row" aria-hidden="true">
            <span data-k="hit">hit</span>
            <span data-k="miss">miss</span>
            <span data-k="cached">line in cache</span>
            <span data-k="current">current access</span>
          </div>
        </div>
        <div className="lsx-side">
          <pre className="lsx-pre">{CODE[pattern]}</pre>
          <Explain title={cur ? (cur.hit ? `Hit: a[${Math.floor(cur.index / GRID)}][${cur.index % GRID}]` : `Miss: a[${Math.floor(cur.index / GRID)}][${cur.index % GRID}]`) : 'Press play or step'} tone={cur ? (cur.hit ? 'success' : 'danger') : 'default'}>
            {cur
              ? cur.hit
                ? `Line ${cur.line} is already in the cache: about 1 ns.`
                : `Line ${cur.line} is not cached, so all 64 bytes (16 ints) are fetched from DRAM: about 100 ns.${cur.evicted !== null ? ` The least recently used line, ${cur.evicted}, is evicted to make room.` : ''}`
              : 'Each cell is a 4-byte integer and each row of 16 is one 64-byte cache line. The cache holds a few lines and evicts the least recently used one when full.'}
          </Explain>
          <div className="lsx-stats">
            <Stat label="Hits" value={st.hits} tone="success" />
            <Stat label="Misses" value={st.misses} tone={st.misses > 0 ? 'danger' : 'default'} />
            <Stat label="Hit rate" value={`${Math.round(st.hitRate * 100)}%`} />
            <Stat label="Est. time" value={`${fmtInt(st.ns)} ns`} hint={`whole run ${fmtInt(full.ns)} ns`} />
          </div>
          <p className="lsx-note">Model: fully associative, LRU, hit 1 ns, miss 100 ns, no prefetcher. Real CPUs prefetch sequential lines, which makes row order even faster. Python lists store pointers, not packed ints; NumPy arrays and C arrays look exactly like this grid.</p>
        </div>
      </div>
    </>
  );
}
