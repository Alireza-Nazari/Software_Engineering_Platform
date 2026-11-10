/**
 * Isolation-level anomaly simulator: replay dirty reads, non-repeatable reads, phantoms, lost
 * updates and write skew under each isolation level and see which ones the database prevents.
 * Owner: lab-sys.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Explain, ExplorerFrame, Segmented, StepControls, useStepper } from '../../../lib/lab-sys/ui';
import { LEVELS, LEVEL_LABEL, SCENARIOS, STANDARD, anomalyOccurs, runScenario, scenarioById, type AnomalyId, type Level } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'isolation-levels',
  title: 'Isolation levels and anomalies',
  summary: 'Interleave two transactions and see which anomalies (dirty read, non-repeatable read, phantom, lost update, write skew) each isolation level allows.',
  category: 'databases',
  stage: 4,
  tags: ['transactions', 'isolation', 'acid', 'mvcc', 'snapshot isolation', 'serializable', 'postgresql'],
  height: 720,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  anomaly: AnomalyId;
  level: Level;
}

const SHORT: Record<AnomalyId, string> = {
  'dirty-read': 'Dirty read',
  'non-repeatable': 'Non-repeatable',
  phantom: 'Phantom',
  'lost-update': 'Lost update',
  'write-skew': 'Write skew',
};

export default function IsolationLevelsExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [anomaly, setAnomaly] = useState<AnomalyId>(SCENARIOS.some((s) => s.id === initial.anomaly) ? (initial.anomaly as AnomalyId) : 'lost-update');
  const [level, setLevel] = useState<Level>(LEVELS.includes(initial.level as Level) ? (initial.level as Level) : 'RC');
  const sc = scenarioById(anomaly);
  const stepper = useStepper(sc.steps.length + 1, { intervalMs: 1600 });
  const run = useMemo(() => runScenario(sc, level, stepper.index), [sc, level, stepper.index]);
  const full = useMemo(() => runScenario(sc, level), [sc, level]);
  const matrix = useMemo(() => Object.fromEntries(SCENARIOS.map((s) => [s.id, Object.fromEntries(LEVELS.map((l) => [l, anomalyOccurs(s.id, l)]))])) as Record<AnomalyId, Record<Level, boolean>>, []);

  const finished = stepper.index === sc.steps.length;
  const happened = sc.detect(full.results);
  const select = (a: AnomalyId, l: Level) => {
    setAnomaly(a);
    setLevel(l);
    stepper.reset();
  };

  const finalText = Object.entries(full.final)
    .map(([k, v]) => `${k.replace(':', ' ')} = ${v}`)
    .join(', ');

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Isolation level simulator"
      lead={
        <>
          Isolation is the <strong>I</strong> in ACID: how much concurrent transactions may see of each other. Weaker levels allow more <strong>anomalies</strong> but block or abort less. Pick an anomaly and a level, then step through the two transactions. Stronger levels prevent anomalies either by showing each transaction a <strong>snapshot</strong> or by <strong>aborting</strong> one with a serialization error that the application must retry.
        </>
      }
      tryThis={[
        'Lost update at Read committed, then at Repeatable read: the second writer is aborted instead of silently overwriting.',
        'Write skew survives Repeatable read (snapshot isolation). Only Serializable catches it.',
        'Click any cell of the matrix to load that combination.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented label="Anomaly" value={anomaly} onChange={(a) => select(a, level)} options={SCENARIOS.map((s) => ({ value: s.id, label: SHORT[s.id] }))} />
        <Segmented label="Level" value={level} onChange={(l) => select(anomaly, l)} options={LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} />
      </div>
      <p className="lsx-note">
        <strong className="text-fg">{sc.title}.</strong> {sc.definition} <em>Watch:</em> {sc.watch}
      </p>
      <StepControls stepper={stepper} label="Statement" />
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain lsx-scroll">
          <table className="lsx-table lsx-txn">
            <caption className="lsx-sr">Interleaved statements of T1 and T2 and their results at {LEVEL_LABEL[level]}</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">T1</th>
                <th scope="col">T2</th>
              </tr>
            </thead>
            <tbody>
              {sc.steps.map((st, i) => {
                const r = run.results[i];
                const cell = (
                  <div className="lsx-stmt">
                    <span className="lsx-stmt-tx" aria-hidden="true">
                      {st.tx}
                    </span>
                    <code>{st.sql}</code>
                    {r && (
                      <span className="lsx-stmt-result" data-status={r.status}>
                        {r.text}
                      </span>
                    )}
                  </div>
                );
                return (
                  <tr key={i} data-current={i === stepper.index - 1 ? 'true' : undefined} data-pending={!r ? 'true' : undefined}>
                    <td className="lsx-num">{i + 1}</td>
                    <td>{st.tx === 'T1' ? cell : null}</td>
                    <td>{st.tx === 'T2' ? cell : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="lsx-side">
          {finished ? (
            <Explain title={happened ? `${sc.title} happened at ${LEVEL_LABEL[level]}` : `${sc.title} prevented at ${LEVEL_LABEL[level]}`} tone={happened ? 'danger' : 'success'}>
              Committed state: {finalText}.{' '}
              {happened
                ? 'The database allowed this interleaving and the result is wrong.'
                : full.results.some((r) => r.status === 'error')
                  ? 'One transaction was aborted with a serialization error; retrying it would see the other\'s committed change.'
                  : 'The reading transaction saw a consistent snapshot, so the concurrent change was invisible to it.'}
            </Explain>
          ) : (
            <Explain title={stepper.index === 0 ? 'Both transactions have begun' : `Statement ${stepper.index}`}>
              {stepper.index === 0 ? `T1 and T2 run concurrently at ${LEVEL_LABEL[level]}. Step to execute each statement in order.` : `${run.results.at(-1)?.tx}: ${run.results.at(-1)?.text}`}
            </Explain>
          )}
          <div>
            <h4 className="lsx-h">Which levels allow it (this engine)</h4>
            <div className="lsx-scroll">
              <table className="lsx-table lsx-matrix">
                <thead>
                  <tr>
                    <th scope="col">Anomaly</th>
                    {LEVELS.map((l) => (
                      <th key={l} scope="col" title={LEVEL_LABEL[l]}>
                        {l}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SCENARIOS.map((s) => (
                    <tr key={s.id}>
                      <th scope="row">{SHORT[s.id]}</th>
                      {LEVELS.map((l) => {
                        const occurs = matrix[s.id][l];
                        const differs = occurs !== STANDARD[s.id][l];
                        return (
                          <td key={l}>
                            <button
                              type="button"
                              className="lsx-cell"
                              data-occurs={occurs ? 'true' : 'false'}
                              aria-pressed={s.id === anomaly && l === level}
                              aria-label={`${SHORT[s.id]} at ${LEVEL_LABEL[l]}: ${occurs ? 'possible' : 'prevented'}${differs ? ', stricter than the SQL standard requires' : ''}`}
                              onClick={() => select(s.id, l)}
                            >
                              {occurs ? 'yes' : 'no'}
                              {differs && <sup aria-hidden="true">*</sup>}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="lsx-note">
              RU, RC, RR, SER = read uncommitted, read committed, repeatable read, serializable. * The SQL standard permits the anomaly here, but snapshot-based engines such as PostgreSQL prevent it. PostgreSQL also runs READ UNCOMMITTED as READ COMMITTED, so real Postgres never shows a dirty read. The serializable check is a simplified version of PostgreSQL's SSI.
            </p>
          </div>
        </div>
      </div>
    </ExplorerFrame>
  );
}
