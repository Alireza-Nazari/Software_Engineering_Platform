/**
 * Query plan explorer: change indexes, table size and selectivity and watch a PostgreSQL-style
 * cost-based planner switch between sequential, index, bitmap scans and join strategies.
 * Owner: lab-sys.
 */
import { useId, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Bar, Explain, ExplorerFrame, RangeField, Segmented, fmtSI } from '../../../lib/lab-sys/ui';
import { QUERIES, explainText, plan, type IndexId, type PlanNode, type QueryId } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'query-plan',
  title: 'Query plan explorer',
  summary: 'Toggle indexes, grow the table and change selectivity to see why a cost-based planner picks a sequential scan, an index scan, a bitmap scan, a hash join or a nested loop.',
  category: 'databases',
  stage: 4,
  tags: ['explain', 'query planner', 'indexes', 'b-tree', 'joins', 'postgresql', 'performance'],
  height: 720,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  query: QueryId;
}

const INDEXES: { id: IndexId; label: string; on: string }[] = [
  { id: 'users_email_idx', label: 'users_email_idx', on: 'users(email) UNIQUE' },
  { id: 'orders_status_idx', label: 'orders_status_idx', on: 'orders(status)' },
  { id: 'orders_user_id_idx', label: 'orders_user_id_idx', on: 'orders(user_id)' },
  { id: 'orders_created_at_idx', label: 'orders_created_at_idx', on: 'orders(created_at)' },
];

const RELEVANT: Record<QueryId, IndexId[]> = {
  point: ['users_email_idx'],
  range: ['orders_status_idx'],
  join: ['orders_user_id_idx'],
  topn: ['orders_created_at_idx'],
};

export default function QueryPlanExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const id = useId();
  const [query, setQuery] = useState<QueryId>(initial.query && initial.query in QUERIES ? initial.query : 'range');
  const [usersExp, setUsersExp] = useState(5); // 10^5 users
  const [selExp, setSelExp] = useState(-2); // 1 %
  const [indexes, setIndexes] = useState<Record<IndexId, boolean>>({ users_email_idx: true, orders_status_idx: true, orders_user_id_idx: true, orders_created_at_idx: true });
  const users = Math.round(10 ** usersExp);
  const sel = 10 ** selExp;
  const result = plan({ query, users, selectivity: sel, indexes });
  const maxCost = Math.max(...result.candidates.map((c) => c.plan.cost));
  const q = QUERIES[query];

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Query plan explorer"
      lead={
        <>
          SQL says <em>what</em> you want, not <em>how</em> to get it. The <strong>planner</strong> estimates the cost of every way it knows to run the query (mostly page reads, where a random read counts 4× a sequential one) and runs the cheapest. <code>EXPLAIN</code> shows the plan it chose. Indexes only help when the estimate says they are cheaper.
        </>
      }
      tryThis={[
        'Filter orders: slide the share from 0.01% to 100% and watch index scan → bitmap scan → sequential scan.',
        'Join users and orders: drop orders_user_id_idx, then raise the share of matching users. When does the nested loop stop winning?',
        'Latest 10 orders: compare the cost with and without orders_created_at_idx at 10 million users.',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented label="Query" value={query} onChange={setQuery} options={(Object.keys(QUERIES) as QueryId[]).map((k) => ({ value: k, label: QUERIES[k].label }))} />
      </div>
      <div className="lsx-split lsx-split-even">
        <div className="lsx-side">
          <pre className="lsx-pre" aria-label="SQL">
            {q.sql}
          </pre>
          <fieldset className="lsx-field lsx-qp-indexes">
            <legend className="label">Indexes</legend>
            {INDEXES.map((ix) => (
              <label key={ix.id} className="lsx-check" data-relevant={RELEVANT[query].includes(ix.id) ? 'true' : undefined}>
                <input type="checkbox" checked={indexes[ix.id]} onChange={(e) => setIndexes({ ...indexes, [ix.id]: e.currentTarget.checked })} id={`${id}-${ix.id}`} />
                <span className="font-mono text-xs">{ix.label}</span>
                <span className="hint">{ix.on}</span>
              </label>
            ))}
          </fieldset>
          <div className="lsx-fields">
            <RangeField label="Users" value={usersExp} min={3} max={7} step={0.5} onChange={setUsersExp} format={(v) => `${fmtSI(10 ** v)} users · ${fmtSI(10 ** v * 10)} orders`} />
            {q.selectivityLabel && <RangeField label={q.selectivityLabel} value={selExp} min={-4} max={0} step={0.25} onChange={setSelExp} format={(v) => fmtPct(10 ** v)} />}
          </div>
        </div>
        <div className="lsx-side">
          <Explain title={`Chosen: ${result.chosen.label}`} tone="success">
            {result.why}
          </Explain>
          <div>
            <h4 className="lsx-h">Plan tree</h4>
            <PlanTree node={result.chosen.plan} />
          </div>
          <div>
            <h4 className="lsx-h">Candidates (estimated cost, lower wins)</h4>
            <ul className="lsx-cands">
              {result.candidates.map((c) => (
                <li key={c.label} data-chosen={c === result.chosen ? 'true' : undefined}>
                  <span className="lsx-cand-label">{c.label}</span>
                  <span className="lsx-cand-cost">{c.plan.cost.toLocaleString('en-US', { maximumFractionDigits: 1 })}</span>
                  <Bar value={(c.plan.cost / maxCost) * 100} tone={c === result.chosen ? 'success' : 'muted'} label={`${c.label}: estimated cost ${Math.round(c.plan.cost)}`} />
                </li>
              ))}
            </ul>
          </div>
          <details className="lsx-howto">
            <summary>EXPLAIN-style text</summary>
            <pre className="lsx-pre lsx-qp-explain" tabIndex={0}>
              {explainText(result.chosen.plan)}
            </pre>
          </details>
          <p className="lsx-note">Simplified planner using PostgreSQL's default cost constants. Real plans also depend on statistics, caching and memory settings; always check with EXPLAIN (ANALYZE, BUFFERS) on your data.</p>
        </div>
      </div>
    </ExplorerFrame>
  );
}

function PlanTree({ node }: { node: PlanNode }) {
  return (
    <ul className="lsx-tree" aria-label="Execution plan, root first; children run first and feed their parent">
      <TreeNode node={node} />
    </ul>
  );
}

function TreeNode({ node }: { node: PlanNode }) {
  return (
    <li>
      <div className="lsx-node" data-op={node.op.split(' ')[0]}>
        <div className="lsx-node-head">
          <span className="lsx-node-op">{node.op}</span>
          {node.target && <span className="lsx-node-target">{node.target}</span>}
        </div>
        <div className="lsx-node-meta">
          cost≈{node.cost.toLocaleString('en-US', { maximumFractionDigits: 1 })} · rows {node.rows.toLocaleString('en-US')}
        </div>
        {node.detail && <div className="lsx-node-detail">{node.detail}</div>}
      </div>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((c, i) => (
            <TreeNode key={i} node={c} />
          ))}
        </ul>
      )}
    </li>
  );
}

function fmtPct(x: number): string {
  const p = x * 100;
  return `${p < 0.1 ? p.toFixed(2) : p < 1 ? p.toFixed(1) : Math.round(p)}%`;
}
