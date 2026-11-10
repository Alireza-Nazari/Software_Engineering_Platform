/**
 * MVCC explorer: run several transactions against one heap page and watch tuple versions,
 * xmin/xmax stamps, per-snapshot visibility and VACUUM. Owner: lab-sys.
 */
import { useId, useState } from 'react';
import { Plus, RotateCcw, Sparkles } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Chip, Explain, ExplorerFrame } from '../../../lib/lab-sys/ui';
import { abort, begin, commit, currentSnapshot, initialState, insert, isDead, isVisible, remove, statusOf, update, vacuum, visibleRows, type MvccState, type OpResult, type Tx } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'mvcc',
  title: 'MVCC row versions',
  summary: 'Run concurrent transactions and see how updates create new row versions, how snapshots decide what each transaction sees, and what VACUUM cleans up.',
  category: 'databases',
  stage: 4,
  tags: ['mvcc', 'postgresql', 'snapshots', 'xmin', 'xmax', 'vacuum', 'transactions'],
  height: 760,
  owner: 'lab-sys',
};

const MAX_ACTIVE = 3;
const STATUS_TONE = { active: 'accent', committed: 'success', aborted: 'danger' } as const;

export default function MvccExplorer({ standalone }: ExplorerProps) {
  const [state, setState] = useState<MvccState>(initialState);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const apply = (r: OpResult) => {
    setState(r.state);
    setMsg({ text: r.message, ok: r.ok });
  };
  const active = state.txs.filter((t) => t.status === 'active');
  const shown = state.txs.slice(-4);
  const nowSnap = currentSnapshot(state);

  return (
    <ExplorerFrame
      standalone={standalone}
      label="MVCC explorer"
      lead={
        <>
          With <strong>multi-version concurrency control</strong>, readers never block writers: an UPDATE writes a <strong>new version</strong> of the row and leaves the old one in place. Each version records which transaction created it (<code>xmin</code>) and which one deleted or replaced it (<code>xmax</code>). A transaction's <strong>snapshot</strong> decides which versions it sees. This follows PostgreSQL, with snapshots taken at BEGIN (repeatable read).
        </>
      }
      tryThis={[
        'Begin two transactions. In the first, update alice to 80. The second still sees 100: the old version is still visible to it.',
        'Commit the first. The second still sees 100 (its snapshot is older), while a new transaction would see 80.',
        'Press VACUUM while the second transaction is open, then after it commits. Which versions can be removed?',
        'Try to update the same row from both transactions.',
      ]}
    >
      <div className="lsx-toolbar">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => apply(begin(state))} disabled={active.length >= MAX_ACTIVE}>
          <Plus size={14} aria-hidden="true" /> Begin transaction
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => apply(vacuum(state))}>
          <Sparkles size={14} aria-hidden="true" /> VACUUM
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setState(initialState());
            setMsg(null);
          }}
        >
          <RotateCcw size={14} aria-hidden="true" /> Reset
        </button>
        {active.length >= MAX_ACTIVE && <span className="hint">At most {MAX_ACTIVE} transactions at once here.</span>}
      </div>

      {msg ? (
        <Explain title={msg.ok ? 'What happened' : 'Not allowed'} tone={msg.ok ? 'default' : 'danger'}>
          {msg.text}
        </Explain>
      ) : (
        <Explain title="Two committed rows, no transactions yet">Both tuples were created by transaction 100, which committed long ago. Begin a transaction to start changing them.</Explain>
      )}

      <div className="lsx-stage lsx-stage-plain lsx-scroll" tabIndex={0} role="group" aria-label="Heap page (scrollable)">
        <table className="lsx-table lsx-heap">
          <caption className="lsx-sr">Every tuple version on the heap page and which transactions can see it</caption>
          <thead>
            <tr>
              <th scope="col">ctid</th>
              <th scope="col">row</th>
              <th scope="col" className="lsx-num">
                balance
              </th>
              <th scope="col">xmin</th>
              <th scope="col">xmax</th>
              {active.map((t) => (
                <th key={t.xid} scope="col">
                  <span className="lsx-sr">visible to transaction </span>
                  {t.xid} sees
                </th>
              ))}
              <th scope="col">new query sees</th>
            </tr>
          </thead>
          <tbody>
            {state.tuples.map((t) => {
              const dead = isDead(state, t);
              return (
                <tr key={t.ctid} data-dead={dead ? 'true' : undefined}>
                  <td className="font-mono">({t.ctid})</td>
                  <td className="font-mono">{t.key}</td>
                  <td className="lsx-num">{t.value}</td>
                  <td>
                    <XidCell state={state} xid={t.xmin} />
                  </td>
                  <td>{t.xmax === null ? <span className="text-fg-subtle">—</span> : <XidCell state={state} xid={t.xmax} />}</td>
                  {active.map((x) => (
                    <td key={x.xid}>
                      <Seen yes={isVisible(state, t, x.xid, x.snapshot)} />
                    </td>
                  ))}
                  <td>
                    <span className="lsx-row">
                      <Seen yes={isVisible(state, t, null, nowSnap)} />
                      {dead && <Chip tone="danger">dead</Chip>}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {shown.length === 0 ? (
        <p className="lsx-note">No transactions yet.</p>
      ) : (
        <div className="lsx-txs">
          {shown.map((tx) => (
            <TxCard key={tx.xid} tx={tx} state={state} apply={apply} />
          ))}
        </div>
      )}
    </ExplorerFrame>
  );
}

function XidCell({ state, xid }: { state: MvccState; xid: number }) {
  const st = statusOf(state, xid);
  return (
    <span className="lsx-xid" data-status={st} title={`transaction ${xid}: ${st}`}>
      {xid}
      <span className="lsx-xid-status">{st === 'committed' ? 'committed' : st === 'aborted' ? 'aborted' : 'running'}</span>
    </span>
  );
}

function Seen({ yes }: { yes: boolean }) {
  return (
    <span className="lsx-seen" data-yes={yes ? 'true' : 'false'}>
      {yes ? 'yes' : 'no'}
    </span>
  );
}

function TxCard({ tx, state, apply }: { tx: Tx; state: MvccState; apply: (r: OpResult) => void }) {
  const id = useId();
  const keys = [...new Set(state.tuples.map((t) => t.key))];
  const [key, setKey] = useState(keys[0] ?? 'alice');
  const [value, setValue] = useState(80);
  const [newKey, setNewKey] = useState('carol');
  const activeTx = tx.status === 'active';
  const sees = activeTx ? visibleRows(state, tx.xid) : [];
  return (
    <section className="lsx-tx" data-status={tx.status} aria-label={`Transaction ${tx.xid}`}>
      <div className="lsx-tx-head">
        <span className="lsx-tx-name">Transaction {tx.xid}</span>
        <Chip tone={STATUS_TONE[tx.status]}>{tx.status === 'active' ? 'running' : tx.status}</Chip>
      </div>
      <p className="lsx-note font-mono">
        snapshot: sees commits of xid &lt; {tx.snapshot.xmax}
        {tx.snapshot.xip.length ? `, except running ${tx.snapshot.xip.join(', ')}` : ''}
      </p>
      {activeTx ? (
        <>
          <p className="lsx-tx-sees">
            <span className="lsx-group-label">sees</span> {sees.length ? sees.map((t) => `${t.key}=${t.value}`).join(', ') : 'no rows'}
          </p>
          <div className="lsx-tx-form">
            <label className="lsx-sr" htmlFor={`${id}-k`}>
              Row
            </label>
            <select id={`${id}-k`} className="select" value={key} onChange={(e) => setKey(e.currentTarget.value)}>
              {keys.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <label className="lsx-sr" htmlFor={`${id}-v`}>
              New balance
            </label>
            <input id={`${id}-v`} className="input" type="number" value={value} onChange={(e) => setValue(Number(e.currentTarget.value))} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => apply(update(state, tx.xid, key, value))}>
              Update
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => apply(remove(state, tx.xid, key))}>
              Delete
            </button>
          </div>
          <div className="lsx-tx-form lsx-tx-form-2">
            <label className="lsx-sr" htmlFor={`${id}-n`}>
              New row name
            </label>
            <input id={`${id}-n`} className="input font-mono" value={newKey} onChange={(e) => setNewKey(e.currentTarget.value.trim().toLowerCase().slice(0, 12))} />
            <button type="button" className="btn btn-secondary btn-sm" disabled={!newKey} onClick={() => apply(insert(state, tx.xid, newKey, value))}>
              Insert
            </button>
          </div>
          <div className="lsx-row">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => apply(commit(state, tx.xid))}>
              Commit
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => apply(abort(state, tx.xid))}>
              Roll back
            </button>
          </div>
        </>
      ) : (
        <p className="lsx-note">Finished. Its stamps remain on the tuples; the commit log says how to read them.</p>
      )}
    </section>
  );
}
