/**
 * Replication-lag simulator: a client writes to the leader and reads back through followers
 * with configurable lag. See stale reads, reads going back in time, and how routing policies
 * or synchronous replication trade them for latency or leader load. Owner: lab-sys.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Arrow, Explain, ExplorerFrame, RangeField, Segmented, Stat, StepControls, useStepper } from '../../../lib/lab-sys/ui';
import { POLICY_LABEL, simulate, summary, type Event, type Policy, type Replica } from './model';

export const meta: ExplorerMeta = {
  id: 'replication-lag',
  title: 'Replication lag simulator',
  summary: 'Write to a leader, read from lagging followers, and see stale and out-of-order reads; fix them with routing policies or synchronous replication.',
  category: 'distributed',
  stage: 8,
  tags: ['replication', 'replication lag', 'eventual consistency', 'read-your-writes', 'monotonic reads', 'leader-follower'],
  height: 660,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  policy: Policy;
}

const LANES: { id: 'client' | Replica; label: string; y: number }[] = [
  { id: 'client', label: 'Client', y: 34 },
  { id: 'leader', label: 'Leader', y: 92 },
  { id: 'f1', label: 'Follower 1', y: 150 },
  { id: 'f2', label: 'Follower 2', y: 208 },
];
const laneY = (id: string) => LANES.find((l) => l.id === id)!.y;
const REPLICA_LABEL: Record<Replica, string> = { leader: 'the leader', f1: 'follower 1', f2: 'follower 2' };

export default function ReplicationLagExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [lag1, setLag1] = useState(100);
  const [lag2, setLag2] = useState(800);
  const [policy, setPolicy] = useState<Policy>(initial.policy && initial.policy in POLICY_LABEL ? initial.policy : 'round-robin');
  const events = useMemo(() => simulate({ f1: lag1, f2: lag2 }, policy), [lag1, lag2, policy]);
  const stepper = useStepper(events.length + 1, { intervalMs: 1200 });
  const shown = events.slice(0, stepper.index);
  const cur = shown.at(-1);
  const sum = summary(events);
  const shownSum = summary(shown);

  const T = Math.max(...events.map((e) => (e.kind === 'write' ? e.ackAt : e.t))) + 150;
  const W = 640;
  const x = (t: number) => 92 + (t / T) * (W - 110);

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Replication lag simulator"
      lead={
        <>
          With leader-follower replication, writes go to the <strong>leader</strong> and are shipped to <strong>followers</strong> that serve reads. Shipping takes time: <strong>replication lag</strong>. A user who updates their profile and reloads may read a follower that has not caught up and see the old value, or bounce between followers and see time go backwards. Here the client changes its name twice, then reads it four times.
        </>
      }
      tryThis={[
        'Step through "Any follower": find the read that misses the user\'s own write, and the one that goes back in time.',
        'Try "Sticky follower": reads never go backwards (monotonic) but can still be stale.',
        'Try "Synchronous replication": no stale reads, but look at the write latency.',
        'Set both lags to 0. Lag, not the policy, is the root cause.',
      ]}
    >
      <div className="lsx-fields">
        <RangeField
          label="Follower 1 lag"
          value={lag1}
          min={0}
          max={1500}
          step={50}
          onChange={(v) => {
            setLag1(v);
            stepper.set(events.length);
          }}
          format={(v) => `${v} ms`}
        />
        <RangeField
          label="Follower 2 lag"
          value={lag2}
          min={0}
          max={1500}
          step={50}
          onChange={(v) => {
            setLag2(v);
            stepper.set(events.length);
          }}
          format={(v) => `${v} ms`}
        />
      </div>
      <Segmented
        label="Read routing"
        value={policy}
        onChange={(p) => {
          setPolicy(p);
          stepper.reset();
        }}
        options={(Object.keys(POLICY_LABEL) as Policy[]).map((p) => ({ value: p, label: POLICY_LABEL[p] }))}
      />
      <StepControls stepper={stepper} label="Event" />
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain lsx-scroll" tabIndex={0} role="group" aria-label="Timeline (scrollable)">
          <svg className="lsx-svg lsx-minw" viewBox={`0 0 ${W} 250`} style={{ ['--min-w' as string]: '520px' }} role="img" aria-label={`Timeline of ${shown.length} events. ${shownSum.staleReads} stale reads so far.`}>
            {LANES.map((l) => (
              <g key={l.id}>
                <text x={8} y={l.y + 4} className="t-strong t-small">
                  {l.label}
                </text>
                <line x1={x(0)} x2={W - 12} y1={l.y} y2={l.y} className="lane" />
              </g>
            ))}
            {[0, 500, 1000, 1500, 2000, 2500, 3000].filter((t) => t <= T).map((t) => (
              <text key={t} x={x(t)} y={246} textAnchor="middle" className="t-subtle t-small t-mono">
                {t} ms
              </text>
            ))}
            {shown.map((e, i) => (
              <EventMark key={i} e={e} x={x} current={e === cur} />
            ))}
          </svg>
        </div>
        <div className="lsx-side">
          <Explain title={cur ? titleOf(cur) : 'Ready'} tone={cur?.kind === 'read' ? (cur.stale || cur.nonMonotonic ? 'danger' : 'success') : 'default'}>
            {cur ? explainOf(cur, policy) : `Press next to replay. Follower 1 lags ${lag1} ms and follower 2 lags ${lag2} ms behind the leader.`}
          </Explain>
          <div className="lsx-stats">
            <Stat label="Stale reads" value={`${shownSum.staleReads} / ${sum.reads}`} tone={shownSum.staleReads ? 'danger' : 'default'} hint="missed own write" />
            <Stat label="Back in time" value={shownSum.nonMonotonic} tone={shownSum.nonMonotonic ? 'danger' : 'default'} hint="older than a previous read" />
            <Stat label="Write latency" value={`${sum.maxWriteLatency} ms`} tone={sum.maxWriteLatency > 0 ? 'warning' : 'default'} hint="until acknowledged" />
            <Stat label="Reads on leader" value={sum.leaderReads} hint="extra leader load" />
          </div>
        </div>
      </div>
    </ExplorerFrame>
  );
}

function EventMark({ e, x, current }: { e: Event; x: (t: number) => number; current: boolean }) {
  if (e.kind === 'write') {
    const y1 = laneY('client');
    const y2 = laneY('leader');
    return (
      <g>
        <Arrow x1={x(e.t)} y1={y1} x2={x(e.t)} y2={y2 - 6} tone={current ? 'accent' : 'default'} />
        <text x={x(e.t) + 5} y={y1 - 8} className={`t-small${current ? ' t-accent t-strong' : ''}`}>
          write "{e.write.value}"
        </text>
        {e.ackAt > e.t && (
          <>
            <line x1={x(e.t)} x2={x(e.ackAt)} y1={y1 + 8} y2={y1 + 8} className="edge edge-dashed" />
            <text x={x(e.ackAt)} y={y1 + 20} textAnchor="end" className="t-subtle t-small">
              acked at {e.ackAt} ms
            </text>
          </>
        )}
      </g>
    );
  }
  if (e.kind === 'apply') {
    const y1 = laneY('leader');
    const y2 = laneY(e.replica);
    return (
      <g>
        <Arrow x1={x(e.write.t)} y1={y1 + 4} x2={x(e.t)} y2={y2 - 6} tone={current ? 'accent' : 'muted'} dashed />
        <circle cx={x(e.t)} cy={y2} r={4} className={current ? 'fill-accent' : 'fill-muted'} />
      </g>
    );
  }
  const y1 = laneY('client');
  const y2 = laneY(e.replica);
  const bad = e.stale || e.nonMonotonic;
  return (
    <g>
      <Arrow x1={x(e.t)} y1={y2 - 4} x2={x(e.t)} y2={y1 + 6} tone={bad ? 'danger' : 'success'} />
      <rect x={x(e.t) - 4} y={y2 - 4} width={8} height={8} className={bad ? 'fill-danger' : 'fill-success'} />
      <text x={x(e.t) + 6} y={(y1 + y2) / 2} className={`t-small t-strong ${bad ? 't-danger' : 't-success'}`}>
        {e.seen ? `"${e.seen.value}"` : 'not found'}
      </text>
    </g>
  );
}

function titleOf(e: Event): string {
  if (e.kind === 'write') return `${e.t} ms · Client writes "${e.write.value}"`;
  if (e.kind === 'apply') return `${e.t} ms · ${e.replica === 'f1' ? 'Follower 1' : 'Follower 2'} applies "${e.write.value}"`;
  return `${e.t} ms · Read from ${REPLICA_LABEL[e.replica]}: ${e.seen ? `"${e.seen.value}"` : 'not found'}`;
}

function explainOf(e: Event, policy: Policy): string {
  if (e.kind === 'write') return e.ackAt > e.t ? `With synchronous replication the leader waits until every follower has the change before acknowledging, ${e.ackAt - e.t} ms later. Followers are never behind, but every write is as slow as the slowest follower, and a follower outage blocks writes.` : 'The leader applies the write and acknowledges immediately (asynchronous replication). Followers receive it later through the replication log.';
  if (e.kind === 'apply') return `The change arrives through the replication stream ${e.t - e.write.t} ms after it was written. Until now, reads on this follower returned the previous value.`;
  if (e.nonMonotonic) return `Monotonic-reads violation: an earlier read already showed a newer value, and this one went back in time because it hit a follower that is further behind. Pinning each user to one follower (sticky routing) prevents this.`;
  if (e.stale) return `Read-your-writes violation: the user changed their name to "${e.latestOwn?.value}", but ${REPLICA_LABEL[e.replica]} has not applied it yet. ${policy === 'sticky' ? 'Sticky routing keeps reads monotonic but does not make them fresh.' : 'Routing a user\'s reads to the leader for a short time after they write fixes this.'}`;
  return e.replica === 'leader' ? 'The leader always has the latest write, so this read is fresh. The cost: these reads add load to the one node that also takes every write.' : 'This follower had already applied the client\'s latest write, so the read is fresh.';
}
