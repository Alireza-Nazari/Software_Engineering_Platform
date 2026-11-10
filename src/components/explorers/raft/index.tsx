/**
 * Raft leader election explorer: five servers with randomized election timeouts elect a
 * leader by majority vote. Crash the leader, restart servers and provoke split votes.
 * Owner: lab-sys.
 */
import { useState } from 'react';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Chip, EventLog, Explain, ExplorerFrame, Segmented, Stat, useInterval, useReducedMotion } from '../../../lib/lab-sys/ui';
import { crash, currentLeader, initRaft, majority, restart, tick, timeoutNow, type Msg, type RNode, type RaftState } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'raft',
  title: 'Raft leader election',
  summary: 'Watch five servers elect a leader with randomized timeouts, terms and majority votes; crash the leader and see the cluster recover.',
  category: 'distributed',
  stage: 8,
  tags: ['raft', 'consensus', 'leader election', 'terms', 'quorum', 'heartbeats', 'fault tolerance'],
  height: 700,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  seed: number;
}

const CX = 180;
const CY = 165;
const RAD = 118;
const pos = (i: number, n: number) => {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.round((CX + RAD * Math.cos(a)) * 100) / 100, y: Math.round((CY + RAD * Math.sin(a)) * 100) / 100 };
};

const SPEEDS = { slow: 2, normal: 6 } as const;

export default function RaftExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const seed0 = Number.isFinite(Number(initial.seed)) ? Number(initial.seed) : 42;
  const [seed, setSeed] = useState(seed0);
  const [s, setS] = useState<RaftState>(() => initRaft(5, seed0));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState<'slow' | 'normal'>('slow');
  const reduced = useReducedMotion();

  useInterval(() => setS((x) => tick(x, SPEEDS[speed])), 60, running);

  const leader = currentLeader(s);
  const up = s.nodes.filter((n) => n.up).length;
  const maxTerm = Math.max(...s.nodes.map((n) => n.term));
  const n = s.nodes.length;
  const quorumOk = up >= majority(n);
  const lastLog = s.log.at(-1);

  const reset = (newSeed = seed) => {
    setRunning(false);
    setS(initRaft(5, newSeed));
  };

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Raft leader election explorer"
      lead={
        <>
          Raft keeps a replicated log consistent by always having one <strong>leader</strong>. Followers expect regular <strong>heartbeats</strong>; when a follower's randomized <strong>election timeout</strong> expires it becomes a candidate, starts a new <strong>term</strong> and asks for votes. Each server votes once per term, so at most one candidate can win a <strong>majority</strong> ({majority(n)} of {n}). Time runs about {speed === 'slow' ? '30' : '10'}× slower than real.
        </>
      }
      tryThis={[
        'Run the clock and watch the first election. Why does the server with the shortest timeout usually win?',
        'Crash the leader. Heartbeats stop, a follower times out, and a new leader is elected in a higher term.',
        'Crash three servers: with only two left there is no majority, so no leader can ever be elected.',
        'Press "Time out" on two followers at once to provoke a split vote, then watch randomized timeouts break the tie.',
      ]}
    >
      <div className="lsx-toolbar">
        <div className="lsx-group">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setRunning((r) => !r)} aria-pressed={running}>
            {running ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {running ? 'Pause' : 'Run'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setS((x) => tick(x, 10))} disabled={running}>
            <StepForward size={14} aria-hidden="true" /> +10 ms
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              const ns = (seed * 7919 + 13) % 100_003;
              setSeed(ns);
              reset(ns);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" /> New run
          </button>
        </div>
        <Segmented
          label="Speed"
          value={speed}
          onChange={setSpeed}
          options={[
            { value: 'slow', label: 'Slow' },
            { value: 'normal', label: 'Faster' },
          ]}
        />
        <span className="code-chip lsx-toolbar-end">t = {s.now} ms</span>
      </div>

      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <svg className="lsx-svg lsx-raft" viewBox="0 0 360 330" role="img" aria-label={`Cluster of ${n} servers. ${s.nodes.map((x) => `S${x.id}: ${x.up ? x.role : 'down'}, term ${x.term}`).join('; ')}.`}>
            {s.nodes.map((a, i) =>
              s.nodes.slice(i + 1).map((b, j) => {
                const p = pos(i, n);
                const q = pos(i + 1 + j, n);
                return <line key={`${a.id}-${b.id}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className="lsx-raft-link" />;
              }),
            )}
            {!reduced && s.msgs.map((m) => <MsgDot key={m.id} m={m} now={s.now} n={n} />)}
            {s.nodes.map((x, i) => (
              <NodeMark key={x.id} node={x} p={pos(i, n)} now={s.now} />
            ))}
          </svg>
          <div className="lsx-legend-row lsx-raft-legend" aria-hidden="true">
            <span data-k="leader">leader</span>
            <span data-k="candidate">candidate</span>
            <span data-k="follower">follower</span>
            <span data-k="down">down</span>
            {!reduced && (
              <>
                <span data-k="vote-req">vote request</span>
                <span data-k="beat">heartbeat</span>
              </>
            )}
          </div>
        </div>
        <div className="lsx-side">
          <Explain title={leader ? `S${leader.id} leads term ${leader.term}` : quorumOk ? 'No leader yet' : 'No majority: the cluster is stuck'} tone={leader ? 'success' : quorumOk ? 'default' : 'danger'}>
            {lastLog?.text}
          </Explain>
          <div className="lsx-stats">
            <Stat label="Highest term" value={maxTerm} />
            <Stat label="Servers up" value={`${up} / ${n}`} tone={quorumOk ? 'default' : 'danger'} hint={`majority is ${majority(n)}`} />
            <Stat label="Messages in flight" value={s.msgs.length} />
          </div>
          <ul className="lsx-raft-nodes" aria-label="Servers">
            {s.nodes.map((x) => (
              <li key={x.id}>
                <span className="lsx-raft-name">S{x.id}</span>
                <Chip tone={!x.up ? 'danger' : x.role === 'leader' ? 'success' : x.role === 'candidate' ? 'warning' : 'default'}>{x.up ? x.role : 'down'}</Chip>
                <span className="code-chip">
                  term {x.term}
                  {x.votedFor ? ` · voted S${x.votedFor}` : ''}
                </span>
                <span className="lsx-raft-actions">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={!x.up || x.role === 'leader'} onClick={() => setS((st) => timeoutNow(st, x.id))}>
                    Time out
                  </button>
                  <button type="button" className={`btn btn-sm ${x.up ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setS((st) => (x.up ? crash(st, x.id) : restart(st, x.id)))}>
                    {x.up ? 'Crash' : 'Restart'}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <EventLog label="Cluster log" entries={s.log.slice(-20).map((l) => ({ t: `${l.t} ms`, text: l.text, tone: l.tone }))} />
      <p className="lsx-note">Simplified: no log replication, so the "candidate's log is at least as up to date" voting rule is not modelled. Timeouts follow the paper's 150–300 ms suggestion; heartbeats every {50} ms.</p>
    </ExplorerFrame>
  );
}

function NodeMark({ node, p, now }: { node: RNode; p: { x: number; y: number }; now: number }) {
  const cls = !node.up ? 'box-soft box-dashed' : node.role === 'leader' ? 'box-success' : node.role === 'candidate' ? 'box-warning' : 'box';
  const span = Math.max(1, node.deadline - node.timerStart);
  const left = Math.max(0, Math.min(1, (node.deadline - now) / span));
  return (
    <g>
      {node.up && node.role !== 'leader' && <circle cx={p.x} cy={p.y} r={35} pathLength={100} strokeDasharray={`${(left * 100).toFixed(1)} 100`} transform={`rotate(-90 ${p.x} ${p.y})`} className="lsx-raft-timer" />}
      <circle cx={p.x} cy={p.y} r={29} className={cls} />
      <text x={p.x} y={p.y - 4} textAnchor="middle" className="t-strong">
        S{node.id}
      </text>
      <text x={p.x} y={p.y + 11} textAnchor="middle" className="t-subtle t-small t-mono">
        T{node.term}
      </text>
    </g>
  );
}

function MsgDot({ m, now, n }: { m: Msg; now: number; n: number }) {
  const a = pos(m.from - 1, n);
  const b = pos(m.to - 1, n);
  const f = Math.max(0, Math.min(1, (now - m.sentAt) / Math.max(1, m.deliverAt - m.sentAt)));
  const x = a.x + (b.x - a.x) * f;
  const y = a.y + (b.y - a.y) * f;
  const cls = m.type === 'RequestVote' ? 'lsx-msg-req' : m.type === 'Vote' ? (m.granted ? 'lsx-msg-yes' : 'lsx-msg-no') : 'lsx-msg-beat';
  return <circle cx={x} cy={y} r={m.type === 'AppendEntries' || m.type === 'AppendResp' ? 3 : 4.5} className={cls} />;
}
