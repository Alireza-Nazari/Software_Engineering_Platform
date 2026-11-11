/**
 * A small cost-based query planner in the style of PostgreSQL. It uses PostgreSQL's default
 * cost constants (seq_page_cost 1, random_page_cost 4, cpu_tuple_cost 0.01,
 * cpu_index_tuple_cost 0.005, cpu_operator_cost 0.0025) with simplified formulas, so the
 * numbers show the trade-offs, not what a real server would print. Owner: lab-sys.
 */

export const COST = { seqPage: 1, randomPage: 4, cpuTuple: 0.01, cpuIndexTuple: 0.005, cpuOperator: 0.0025 } as const;

export type QueryId = 'point' | 'range' | 'join' | 'topn';
export type IndexId = 'users_email_idx' | 'orders_status_idx' | 'orders_user_id_idx' | 'orders_created_at_idx';

export interface PlanNode {
  op: string;
  /** e.g. "on users" / "using users_email_idx on users". */
  target?: string;
  cost: number;
  rows: number;
  detail?: string;
  children: PlanNode[];
}

export interface Candidate {
  label: string;
  plan: PlanNode;
}

export interface PlanResult {
  chosen: Candidate;
  candidates: Candidate[];
  why: string;
}

export interface PlannerInput {
  query: QueryId;
  users: number;
  /** Fraction of rows matched by the query's filter (range / join country), 0–1. */
  selectivity: number;
  indexes: Record<IndexId, boolean>;
}

export const QUERIES: Record<QueryId, { label: string; sql: string; selectivityLabel?: string }> = {
  point: { label: 'Look up by email', sql: "SELECT * FROM users\nWHERE email = 'ana@example.com';" },
  range: { label: 'Filter orders', sql: "SELECT * FROM orders\nWHERE status = 'refunded';", selectivityLabel: "Share of orders with status 'refunded'" },
  join: { label: 'Join users and orders', sql: "SELECT u.email, o.total\nFROM users u JOIN orders o ON o.user_id = u.id\nWHERE u.country = 'IS';", selectivityLabel: "Share of users in country 'IS'" },
  topn: { label: 'Latest 10 orders', sql: 'SELECT * FROM orders\nORDER BY created_at DESC\nLIMIT 10;' },
};

const USERS_PER_PAGE = 80;
const ORDERS_PER_PAGE = 120;
const ORDERS_PER_USER = 10;
const DESCENT = 2 * COST.randomPage * 0.25 + 0.4; // upper B-tree levels are usually cached

const r2 = (n: number) => Math.round(n * 100) / 100;

function seqScan(table: string, rows: number, perPage: number, matched: number, filter?: string): PlanNode {
  const pages = Math.ceil(rows / perPage);
  return { op: 'Seq Scan', target: `on ${table}`, cost: r2(pages * COST.seqPage + rows * (COST.cpuTuple + (filter ? COST.cpuOperator : 0))), rows: Math.max(1, Math.round(matched)), detail: filter ? `Filter: ${filter} · reads all ${pages.toLocaleString('en-US')} pages` : `reads all ${pages.toLocaleString('en-US')} pages`, children: [] };
}

/** Index scan: descend the B-tree, then fetch each matching heap tuple. */
function indexScan(index: string, table: string, rows: number, perPage: number, matched: number, cond: string, correlated: boolean, backward = false): PlanNode {
  const pages = Math.ceil(rows / perPage);
  const heapPages = correlated ? Math.ceil(matched / perPage) * COST.seqPage : Math.min(matched, pages) * COST.randomPage;
  const cost = DESCENT + matched * (COST.cpuIndexTuple + COST.cpuOperator + COST.cpuTuple) + heapPages;
  return { op: backward ? 'Index Scan Backward' : 'Index Scan', target: `using ${index} on ${table}`, cost: r2(cost), rows: Math.max(1, Math.round(matched)), detail: `Index Cond: ${cond}${correlated ? ' · rows are stored in index order' : ' · one random heap read per row'}`, children: [] };
}

/** Bitmap heap scan: collect matching row locations, then read each needed page once, in order. */
function bitmapScan(index: string, table: string, rows: number, perPage: number, matched: number, cond: string): PlanNode {
  const pages = Math.ceil(rows / perPage);
  const fetched = pages * (1 - Math.pow(1 - 1 / pages, matched));
  const perPageCost = COST.randomPage - (COST.randomPage - COST.seqPage) * Math.sqrt(fetched / pages);
  const idx = DESCENT + matched * (COST.cpuIndexTuple + COST.cpuOperator);
  // building the bitmap has a small fixed and per-row overhead
  const heap = 1 + fetched * perPageCost + matched * (COST.cpuTuple + COST.cpuOperator);
  const child: PlanNode = { op: 'Bitmap Index Scan', target: `on ${index}`, cost: r2(idx), rows: Math.max(1, Math.round(matched)), detail: `Index Cond: ${cond}`, children: [] };
  return { op: 'Bitmap Heap Scan', target: `on ${table}`, cost: r2(idx + heap), rows: Math.max(1, Math.round(matched)), detail: `Recheck Cond: ${cond} · ~${Math.round(fetched).toLocaleString('en-US')} pages`, children: [child] };
}

function pick(cands: Candidate[]): Candidate {
  return cands.reduce((a, b) => (b.plan.cost < a.plan.cost ? b : a));
}

export function plan(input: PlannerInput): PlanResult {
  const U = Math.max(1, Math.round(input.users));
  const O = U * ORDERS_PER_USER;
  const sel = Math.min(1, Math.max(0, input.selectivity));
  const ix = input.indexes;
  const cands: Candidate[] = [];

  switch (input.query) {
    case 'point': {
      const cond = "email = 'ana@example.com'";
      cands.push({ label: 'Sequential scan', plan: seqScan('users', U, USERS_PER_PAGE, 1, cond) });
      if (ix.users_email_idx) cands.push({ label: 'Index scan', plan: indexScan('users_email_idx', 'users', U, USERS_PER_PAGE, 1, cond, false) });
      const chosen = pick(cands);
      return { chosen, candidates: cands, why: ix.users_email_idx ? 'A unique index finds one row in a handful of page reads, whatever the table size. A sequential scan must read every page.' : 'Without an index on email the only way to find the row is to read the whole table and test every row. Cost grows linearly with the table.' };
    }
    case 'range': {
      const matched = O * sel;
      const cond = "status = 'refunded'";
      cands.push({ label: 'Sequential scan', plan: seqScan('orders', O, ORDERS_PER_PAGE, matched, cond) });
      if (ix.orders_status_idx) {
        cands.push({ label: 'Index scan', plan: indexScan('orders_status_idx', 'orders', O, ORDERS_PER_PAGE, matched, cond, false) });
        cands.push({ label: 'Bitmap scan', plan: bitmapScan('orders_status_idx', 'orders', O, ORDERS_PER_PAGE, matched, cond) });
      }
      const chosen = pick(cands);
      const why = !ix.orders_status_idx
        ? 'No index on status, so every row is read and filtered.'
        : chosen.label === 'Sequential scan'
          ? `The filter matches ${pct(sel)} of the rows. Fetching that many rows through the index means random page reads, which cost 4× a sequential read, so reading the whole table in order is cheaper. Indexes help selective queries, not broad ones.`
          : chosen.label === 'Index scan'
            ? `Only ${pct(sel)} of the rows match, so following the index to each row is cheapest.`
            : `At ${pct(sel)} the planner uses a bitmap: it collects all matching row locations from the index first, then reads each needed page once in physical order, a middle ground between an index scan and a sequential scan.`;
      return { chosen, candidates: cands, why };
    }
    case 'join': {
      const outerRows = U * sel;
      const outer = seqScan('users u', U, USERS_PER_PAGE, outerRows, "country = 'IS'");
      const joined = outerRows * ORDERS_PER_USER;
      // Hash join: build a hash table on the small side (users), probe with all orders.
      const ordersScan = seqScan('orders o', O, ORDERS_PER_PAGE, O);
      const hashNode: PlanNode = { op: 'Hash', cost: r2(outer.cost + outerRows * COST.cpuOperator), rows: outer.rows, detail: 'builds an in-memory hash table on u.id', children: [outer] };
      cands.push({
        label: 'Hash join',
        plan: { op: 'Hash Join', cost: r2(hashNode.cost + ordersScan.cost + O * COST.cpuOperator + joined * COST.cpuTuple), rows: Math.max(1, Math.round(joined)), detail: 'Hash Cond: (o.user_id = u.id)', children: [ordersScan, hashNode] },
      });
      if (ix.orders_user_id_idx) {
        const inner = indexScan('orders_user_id_idx', 'orders o', O, ORDERS_PER_PAGE, ORDERS_PER_USER, 'user_id = u.id', false);
        const loops = Math.max(1, outerRows);
        cands.push({
          label: 'Nested loop + index',
          plan: { op: 'Nested Loop', cost: r2(outer.cost + loops * inner.cost), rows: Math.max(1, Math.round(joined)), detail: `inner index scan runs ${Math.round(loops).toLocaleString('en-US')} times`, children: [outer, { ...inner, detail: `${inner.detail} · loops=${Math.round(loops).toLocaleString('en-US')}` }] },
        });
      } else {
        const loops = Math.max(1, outerRows);
        cands.push({
          label: 'Nested loop, no index',
          plan: { op: 'Nested Loop', cost: r2(outer.cost + loops * ordersScan.cost), rows: Math.max(1, Math.round(joined)), detail: `scans all of orders ${Math.round(loops).toLocaleString('en-US')} times`, children: [outer, { ...ordersScan, detail: `Filter: user_id = u.id · loops=${Math.round(loops).toLocaleString('en-US')}` }] },
        });
      }
      const chosen = pick(cands);
      const why =
        chosen.label === 'Nested loop + index'
          ? `Few users match (${Math.round(outerRows).toLocaleString('en-US')}), so looking up each one's orders through the index is cheaper than reading all ${O.toLocaleString('en-US')} orders.`
          : ix.orders_user_id_idx
            ? `So many users match (${Math.round(outerRows).toLocaleString('en-US')}) that thousands of index lookups cost more than one sequential pass over orders with a hash table.`
            : 'Without an index on orders.user_id, a nested loop would rescan orders for every user. A hash join reads each table once.';
      return { chosen, candidates: cands, why };
    }
    case 'topn': {
      const scan = seqScan('orders', O, ORDERS_PER_PAGE, O);
      const sort: PlanNode = { op: 'Sort', cost: r2(scan.cost + 2 * COST.cpuOperator * O * Math.log2(Math.max(2, 10))), rows: 10, detail: 'Sort Key: created_at DESC · top-N heapsort keeps only 10 rows', children: [scan] };
      cands.push({ label: 'Scan and sort', plan: { op: 'Limit', cost: sort.cost, rows: 10, children: [sort] } });
      if (ix.orders_created_at_idx) {
        const idx = indexScan('orders_created_at_idx', 'orders', O, ORDERS_PER_PAGE, 10, 'reads the index from its newest end', true, true);
        cands.push({ label: 'Index scan backward', plan: { op: 'Limit', cost: idx.cost, rows: 10, children: [{ ...idx, detail: 'stops after 10 rows · rows come out already sorted' }] } });
      }
      const chosen = pick(cands);
      return { chosen, candidates: cands, why: ix.orders_created_at_idx ? 'A B-tree keeps keys sorted, so reading it backwards yields the newest orders first and the scan stops after 10 rows. No sort, almost no I/O.' : 'Without an index the database must read every order to find the 10 newest, even though it only keeps 10 in memory while sorting.' };
    }
  }
}

function pct(x: number): string {
  const p = x * 100;
  return `${p < 1 ? p.toFixed(1) : Math.round(p)}%`;
}

/** EXPLAIN-like text rendering (our own format, inspired by PostgreSQL). */
export function explainText(node: PlanNode, depth = 0): string {
  const pad = depth === 0 ? '' : `${'      '.repeat(depth - 1)}  ->  `;
  const line = `${pad}${node.op}${node.target ? ` ${node.target}` : ''}  (cost≈${node.cost.toLocaleString('en-US')} rows=${node.rows.toLocaleString('en-US')})`;
  const det = node.detail ? `\n${' '.repeat(pad.length + 4)}${node.detail}` : '';
  return [line + det, ...node.children.map((c) => explainText(c, depth + 1))].join('\n');
}
