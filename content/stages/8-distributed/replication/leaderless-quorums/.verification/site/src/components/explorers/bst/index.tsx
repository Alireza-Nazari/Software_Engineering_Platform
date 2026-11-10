/**
 * Binary search tree explorer: insert, search, delete (all three cases) and traversals, with
 * the comparison path highlighted at every step. Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { TRAVERSAL_LABEL, createBST, height, inorder, insert, remove, search, size, traverse, type BST, type Traversal } from '../../../lib/lab/bst';
import { parseInteger, parseNumberList, randomDistinctInts, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { BinaryTreeSvg } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'bst',
  title: 'Binary search tree',
  summary: 'Insert, search and delete keys in a BST, step through all three deletion cases and four traversals, and see how insertion order sets the height.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/trees/binary-search-trees', 's2/trees/tree-traversals', 's2/trees/binary-trees', 's2/trees/balanced-trees', 's2/tree-algorithms/tree-dfs-and-bfs'],
  tags: ['tree', 'BST', 'traversal', 'in-order', 'successor'],
  height: 620,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  keys: number[];
}

const DEFAULT = [50, 30, 70, 20, 40, 60, 80, 35];

export default function BSTExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const start = useMemo(() => createBST(Array.isArray(initial.keys) ? initial.keys.map(Number) : DEFAULT), []);
  const trace = useTrace<BST>(start, 'Every node’s left subtree holds smaller keys and its right subtree larger ones.', 'That single rule lets search discard half the remaining tree at each comparison, if the tree is balanced.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [value, setValue] = useState('45');
  const [build, setBuild] = useState(DEFAULT.join(', '));
  const [err, setErr] = useState<string | null>(null);

  const key = () => {
    const r = parseInteger(value, { min: 0, max: 999 });
    setErr(r.error ?? null);
    return r.value;
  };
  const run = (f: (t: BST, k: number) => ReturnType<typeof insert>) => () => {
    const k = key();
    if (k !== undefined) trace.run(f(trace.committed, k));
  };
  const rebuild = (keys?: number[]) => {
    let ks = keys;
    if (!ks) {
      const r = parseNumberList(build, { min: 0, max: 999, limit: 31 });
      if (r.error) return setErr(r.error);
      ks = r.values;
    }
    setErr(null);
    setBuild(ks.join(', '));
    const t = createBST(ks);
    trace.reset(t, `Built by inserting ${ks.length} keys in the order given.`, `Height ${height(t)} for ${size(t)} nodes; a perfectly balanced tree would need ${Math.ceil(Math.log2(size(t) + 1))}.`);
  };

  const n = size(s);
  const h = height(s);

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Key operations">
          <Field label="Key" value={value} onChange={setValue} onEnter={run(insert)} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={run(insert)}>
            Insert
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={run(search)}>
            Search
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={run(remove)}>
            Delete
          </button>
        </ToolGroup>
        <ToolGroup label="Traversals">
          {(['inorder', 'preorder', 'postorder', 'level'] as Traversal[]).map((t) => (
            <button key={t} type="button" className="btn btn-ghost btn-sm" title={TRAVERSAL_LABEL[t]} onClick={() => trace.run(traverse(trace.committed, t))}>
              {t === 'level' ? 'Level' : t.replace('order', '-order').replace(/^./, (c) => c.toUpperCase())}
            </button>
          ))}
        </ToolGroup>
      </Toolbar>
      <Toolbar label="Build">
        <Field label="Build from keys (insertion order)" value={build} onChange={setBuild} onEnter={() => rebuild()} width="lg" />
        <ToolGroup>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => rebuild()}>
            Build
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => rebuild(randomDistinctInts(10, 1, 99))}>
            Random
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => rebuild([10, 20, 30, 40, 50, 60])} title="Sorted input: the worst case">
            Sorted (worst case)
          </button>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'nodes', value: n },
          { label: 'height', value: h, hint: 'Number of levels' },
          { label: 'balanced height', value: n ? Math.ceil(Math.log2(n + 1)) : 0, hint: '⌈log₂(n + 1)⌉' },
        ]}
      />
      <Canvas label="Binary search tree" minHeight={260}>
        {s.root === null ? (
          <p className="lab-empty">Empty tree. Insert a key to create the root.</p>
        ) : (
          <BinaryTreeSvg<number>
            root={s.root}
            left={(id) => s.nodes[id]?.l ?? null}
            right={(id) => s.nodes[id]?.r ?? null}
            label={(id) => s.nodes[id]!.k}
            mark={(id) => marks[id]}
            ariaLabel={`Binary search tree with ${n} keys; in-order: ${inorder(s).join(', ')}`}
          />
        )}
        {s.out.length > 0 && (
          <ol className="lab-cells lab-cells-gap" aria-label={`Traversal output: ${s.out.join(', ')}`}>
            {s.out.map((k, i) => (
              <li key={i} className="lab-cell" data-mark={i === s.out.length - 1 ? 'found' : undefined}>
                {k}
              </li>
            ))}
          </ol>
        )}
      </Canvas>
      <Legend marks={['compare', 'path', 'found', 'new', 'removed', 'pivot', 'visited']} labels={{ pivot: 'successor' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'search', average: 'O(log n)', worst: 'O(n)', note: 'one comparison per level; worst case is a degenerate (list-shaped) tree' },
          { op: 'insert', average: 'O(log n)', worst: 'O(n)', note: 'search for the empty spot, then attach' },
          { op: 'delete', average: 'O(log n)', worst: 'O(n)', note: 'two-children case also walks to the successor' },
          { op: 'traversal', average: 'O(n)', worst: 'O(n)', note: 'each node visited once' },
          { op: 'min / max', average: 'O(log n)', worst: 'O(n)', note: 'walk left (or right) to the end' },
        ]}
      />
      <About>
        <p>
          The shape of a plain BST depends entirely on insertion order. Random orders give height about 2·ln n on average; sorted input gives a chain of height n. Self-balancing trees (AVL, red-black) and B-trees rotate or split nodes to guarantee O(log n) height.
        </p>
        <p>
          Deleting a node with two children copies in its <strong>in-order successor</strong> (the leftmost node of its right subtree), which keeps every key in order while removing a node that has at most one child.
        </p>
      </About>
    </LabRoot>
  );
}
