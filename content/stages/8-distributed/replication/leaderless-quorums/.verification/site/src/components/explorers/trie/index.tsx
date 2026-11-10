/**
 * Trie explorer: insert, search, prefix search (autocomplete) and delete words, with shared
 * prefixes and word-end marks drawn. Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { children, createTrie, insert, nodeCount, prefix, remove, search, validWord, words, type Trie } from '../../../lib/lab/trie';
import type { Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { Edge, NodeCircle, layoutForest } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'trie',
  title: 'Trie (prefix tree)',
  summary: 'Insert, search and delete words, and run prefix searches to see how a trie shares prefixes and powers autocomplete.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/trees/tries'],
  tags: ['trie', 'prefix', 'autocomplete', 'strings'],
  height: 600,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  words: string[];
}

const DX = 40;
const DY = 56;
const R = 15;

function TrieSvg({ t, marks }: { t: Trie; marks: Record<string, Mark> }) {
  const { pos, width, depth } = layoutForest<number>([0], (id) => children(t, id));
  const pad = R + 8;
  const w = Math.max(220, (width - 1) * DX + pad * 2);
  const h = Math.max(1, depth - 1) * DY + pad * 2;
  const off = (w - ((width - 1) * DX + pad * 2)) / 2;
  const at = (id: number) => ({ x: off + pad + pos.get(id)!.x * DX, y: pad + pos.get(id)!.y * DY });
  const ids = [...pos.keys()];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Trie storing: ${words(t).join(', ') || 'no words'}`}>
      {ids.flatMap((id) =>
        children(t, id).map((c) => {
          const mc = marks[c];
          return <Edge key={`${id}-${c}`} a={at(id)} b={at(c)} ra={R} rb={R} mark={mc === 'path' || mc === 'active' || mc === 'found' ? mc : undefined} />;
        }),
      )}
      {ids.map((id) => {
        const n = t.nodes[id]!;
        const p = at(id);
        return (
          <g key={id}>
            {n.end && <circle cx={p.x} cy={p.y} r={R + 4} className="trie-end" />}
            <NodeCircle x={p.x} y={p.y} r={R} label={id === 0 ? '·' : n.ch} mark={marks[id]} title={id === 0 ? 'root' : n.end ? 'end of a word' : undefined} />
          </g>
        );
      })}
    </svg>
  );
}

export default function TrieExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const start = useMemo(() => createTrie(Array.isArray(initial.words) ? initial.words.map(String).filter((w) => !validWord(w)) : ['car', 'cart', 'care', 'cat', 'dog', 'do']), []);
  const trace = useTrace<Trie>(start, 'Each edge is one character; a path from the root spells a prefix.', 'Words that share a prefix share the nodes for it. A ring around a node marks the end of a stored word: “do” and “dog” share two nodes.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [value, setValue] = useState('card');
  const [err, setErr] = useState<string | null>(null);

  const word = () => {
    const w = value.trim().toLowerCase();
    const e = validWord(w);
    setErr(e ?? null);
    return e ? undefined : w;
  };
  const run = (f: (t: Trie, w: string) => ReturnType<typeof insert>) => () => {
    const w = word();
    if (w) trace.run(f(trace.committed, w));
  };
  const all = words(s);
  const totalChars = all.reduce((a, w) => a + w.length, 0);

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Word operations">
          <Field label="Word or prefix" value={value} onChange={setValue} onEnter={run(insert)} width="md" autoCapitalize="none" />
          <button type="button" className="btn btn-primary btn-sm" onClick={run(insert)}>
            Insert
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={run(search)}>
            Search
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={run(prefix)}>
            Starts with
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={run(remove)}>
            Delete
          </button>
        </ToolGroup>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createTrie(), 'Empty trie: only the root.')}>
          Clear
        </button>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'words', value: all.length },
          { label: 'nodes', value: nodeCount(s) - 1, hint: 'Excluding the root' },
          { label: 'letters stored', value: totalChars, hint: 'Total length of all words; the gap to nodes is the sharing' },
        ]}
      />
      <Canvas label="Trie" minHeight={260}>
        <TrieSvg t={s} marks={marks} />
        {s.matches.length > 0 && (
          <ul className="lab-cells lab-cells-gap trie-matches" aria-label={`Matches: ${s.matches.join(', ')}`}>
            {s.matches.map((m) => (
              <li key={m} className="lab-cell" data-mark="found">
                {m}
              </li>
            ))}
          </ul>
        )}
      </Canvas>
      <Legend marks={['active', 'path', 'new', 'found', 'compare', 'removed', 'visited']} labels={{ compare: 'missing / not a word', visited: 'subtree collected' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'insert(word)', average: 'O(L)', worst: 'O(L)', note: 'L = length of the word; independent of n' },
          { op: 'search(word)', average: 'O(L)', worst: 'O(L)', note: 'one child lookup per character' },
          { op: 'starts_with(p)', average: 'O(|p| + k)', worst: 'O(|p| + k)', note: 'k = size of the matching subtree' },
          { op: 'delete(word)', average: 'O(L)', worst: 'O(L)', note: 'unmark, then prune empty nodes' },
          { op: 'space', average: 'O(total chars)', worst: 'O(total chars × Σ)', note: 'Σ = alphabet size if children are arrays' },
        ]}
      />
      <About>
        <p>
          A hash set answers “is this word stored?” just as fast, but a trie also answers “which words start with this?” without scanning everything. That is why tries back autocomplete, spell checkers and IP routing tables (longest prefix match).
        </p>
        <p>
          In Python a node is typically a <code>dict</code> of children plus an end flag. Children stored in a dict cost memory per node; compressed tries (radix trees) merge single-child chains into one edge.
        </p>
      </About>
    </LabRoot>
  );
}
