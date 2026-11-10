/**
 * Race condition and lock simulator: interleave two threads' LOAD/ADD/STORE steps by hand,
 * lose an update, then fix it with a mutex or an atomic instruction. Owner: lab-sys.
 */
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Chip, Explain, ExplorerFrame, Segmented } from '../../../lib/lab-sys/ui';
import { LOST_UPDATE, allDone, alternating, initial, isDone, program, run, runToEnd, step, wouldBlock, type Mode, type SimState, type ThreadId } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'race-condition',
  title: 'Race conditions and locks',
  summary: 'Interleave two threads incrementing a shared counter, lose an update, then fix it with a mutex or an atomic operation.',
  category: 'systems',
  stage: 3,
  tags: ['concurrency', 'threads', 'race condition', 'mutex', 'lock', 'atomic', 'critical section'],
  height: 640,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  mode: Mode;
  increments: number;
}

const MODE_TEXT: Record<Mode, string> = {
  unsafe: 'No lock',
  lock: 'Mutex',
  atomic: 'Atomic',
};

export default function RaceConditionExplorer({ initial: init, standalone }: ExplorerProps<Initial>) {
  const [mode, setMode] = useState<Mode>(init.mode === 'lock' || init.mode === 'atomic' ? init.mode : 'unsafe');
  const [incs, setIncs] = useState<number>(init.increments === 2 ? 2 : 1);
  const [sim, setSim] = useState<SimState>(() => initial(mode, incs));
  const expected = 2 * incs;
  const done = allDone(sim);
  const prog = program(mode, incs);

  const restart = (m = mode, n = incs) => setSim(initial(m, n));

  let verdict: { title: string; body: string; tone: 'success' | 'danger' | 'default' };
  if (!done) {
    verdict = {
      title: sim.trace.length ? `In progress: counter = ${sim.counter}` : 'Pick who runs next',
      body:
        mode === 'unsafe'
          ? '"counter += 1" looks like one action but the CPU does three: read the value into a register, add one, write it back. If the other thread runs between the read and the write, one increment is lost. You are the scheduler: choose the interleaving.'
          : mode === 'lock'
            ? 'The three steps are now a critical section guarded by a mutex. Try to make B load while A holds the lock: B blocks until A releases.'
            : 'An atomic fetch-and-add (a single CPU instruction such as LOCK XADD on x86) reads, adds and writes with no gap in between, so there is nothing to interleave.',
      tone: 'default',
    };
  } else if (sim.counter === expected) {
    verdict = { title: `Correct: counter = ${sim.counter}`, body: mode === 'unsafe' ? 'This interleaving happened to be safe (no thread ran between another thread\'s load and store). The bug is still there; it just did not fire this time. That is why races pass tests and fail in production.' : `Every one of the ${expected} increments survived, whatever order you chose.`, tone: 'success' };
  } else {
    verdict = { title: `Lost update: counter = ${sim.counter}, expected ${expected}`, body: `Both threads loaded the same old value, each added one, and the second store overwrote the first. ${expected - sim.counter} increment${expected - sim.counter > 1 ? 's were' : ' was'} lost. Switch to Mutex or Atomic and try the same schedule.`, tone: 'danger' };
  }

  const threadCard = (t: ThreadId) => {
    const th = sim.threads[t];
    const finished = isDone(sim, t);
    const blocks = wouldBlock(sim, t);
    return (
      <div className="lsx-thread" data-thread={t}>
        <div className="lsx-thread-head">
          <span className="lsx-thread-name">Thread {t}</span>
          {finished ? <Chip tone="success">done</Chip> : sim.lock === t ? <Chip tone="accent">holds lock</Chip> : blocks ? <Chip tone="warning">would block</Chip> : null}
        </div>
        <ol className="lsx-code" aria-label={`Thread ${t} instructions`}>
          {prog.map((ins, i) => (
            <li key={i} data-pc={i === th.pc && !finished ? 'true' : undefined} data-done={i < th.pc ? 'true' : undefined}>
              <span className="lsx-code-mark" aria-hidden="true">
                {i === th.pc && !finished ? '→' : ''}
              </span>
              <code>{ins.text}</code>
              {i === th.pc && !finished && <span className="lsx-sr"> (next)</span>}
            </li>
          ))}
        </ol>
        <div className="lsx-thread-foot">
          <span className="lsx-group-label">register</span>
          <span className="code-chip">{th.reg === null ? '—' : th.reg}</span>
          <button type="button" className="btn btn-primary btn-sm lsx-thread-btn" disabled={finished} onClick={() => setSim((s) => step(s, t))}>
            Step {t}
          </button>
        </div>
      </div>
    );
  };

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Race condition simulator"
      lead={
        <>
          Two threads each run <code>counter += 1</code> on the same shared variable. A <strong>race condition</strong> exists when the result depends on the order in which the scheduler interleaves their steps. You decide the order by stepping each thread.
        </>
      }
      tryThis={[
        'With "No lock", press "Lost-update schedule": both threads read 0, so the final value is 1 instead of 2.',
        'Find an interleaving that gives the right answer anyway. Why is that worse news than a crash?',
        'Switch to Mutex and replay the same schedule. Watch thread B block on acquire().',
        'Try Atomic: one indivisible instruction per increment leaves no gap to exploit.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented
          label="Protection"
          value={mode}
          onChange={(m) => {
            setMode(m);
            restart(m, incs);
          }}
          options={(Object.keys(MODE_TEXT) as Mode[]).map((m) => ({ value: m, label: MODE_TEXT[m] }))}
        />
        <Segmented
          label="Increments per thread"
          value={String(incs) as '1' | '2'}
          onChange={(v) => {
            setIncs(Number(v));
            restart(mode, Number(v));
          }}
          options={[
            { value: '1', label: '1' },
            { value: '2', label: '2' },
          ]}
        />
      </div>
      <div className="lsx-toolbar">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSim(runToEnd(mode, incs, incs === 1 ? LOST_UPDATE : [...LOST_UPDATE, ...LOST_UPDATE]))}>
          Lost-update schedule
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSim(run(mode, incs, alternating(mode, incs)))}>
          Alternate A/B
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSim(run(mode, incs, [...Array(20).fill('A'), ...Array(20).fill('B')]))}>
          A then B
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => restart()} disabled={sim.trace.length === 0}>
          <RotateCcw size={14} aria-hidden="true" /> Reset
        </button>
      </div>

      <div className="lsx-race">
        {threadCard('A')}
        <div className="lsx-shared" aria-live="polite">
          <span className="lsx-h">Shared memory</span>
          <span className="lsx-shared-label">counter</span>
          <span className="lsx-shared-value" data-tone={done ? (sim.counter === expected ? 'success' : 'danger') : undefined}>
            {sim.counter}
          </span>
          <span className="hint">expected {expected}</span>
          {mode === 'lock' && (
            <span className="lsx-row">
              <span className="lsx-group-label">lock</span>
              <Chip tone={sim.lock ? 'accent' : 'default'}>{sim.lock ? `held by ${sim.lock}` : 'free'}</Chip>
            </span>
          )}
        </div>
        {threadCard('B')}
      </div>

      <div className="lsx-split">
        <Explain title={verdict.title} tone={verdict.tone}>
          {verdict.body}
        </Explain>
        <div>
          <h4 className="lsx-h">Interleaving</h4>
          {sim.trace.length === 0 ? (
            <p className="lsx-note">No steps yet.</p>
          ) : (
            <table className="lsx-table lsx-trace">
              <caption className="lsx-sr">Executed steps in order</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Thread A</th>
                  <th scope="col">Thread B</th>
                  <th scope="col" className="lsx-num">
                    counter
                  </th>
                </tr>
              </thead>
              <tbody>
                {sim.trace.map((e, i) => (
                  <tr key={i} data-current={i === sim.trace.length - 1 ? 'true' : undefined}>
                    <td className="lsx-num">{i + 1}</td>
                    <td className={e.blocked ? 'text-warning' : undefined}>{e.thread === 'A' ? e.text : ''}</td>
                    <td className={e.blocked ? 'text-warning' : undefined}>{e.thread === 'B' ? e.text : ''}</td>
                    <td className="lsx-num">{e.counter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </ExplorerFrame>
  );
}
