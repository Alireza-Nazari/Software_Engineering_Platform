/**
 * Consistent hashing explorer: a hash ring with virtual nodes. Add and remove servers and
 * compare how many keys move with the ring versus naive `hash mod N`. Owner: lab-sys.
 */
import { useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Bar, Explain, ExplorerFrame, RangeField, SelectField, Stat } from '../../../lib/lab-sys/ui';
import { NODE_NAMES, RING, assign, buildRing, imbalance, loads, makeKeys, moved, ownerOnRing } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'consistent-hashing',
  title: 'Consistent hashing ring',
  summary: 'Place keys and servers on a hash ring with virtual nodes, add or remove a server, and compare how many keys move against hash-mod-N.',
  category: 'distributed',
  stage: 8,
  tags: ['consistent hashing', 'partitioning', 'sharding', 'virtual nodes', 'load balancing', 'caching'],
  height: 700,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  nodes: number;
  vnodes: number;
}

const CX = 160;
const CY = 160;
const R = 128;

function polar(pos: number, r: number) {
  const a = (pos / RING) * Math.PI * 2 - Math.PI / 2;
  // rounded so server and browser render identical attributes (Math.cos differs in the last bits)
  return { x: Math.round((CX + r * Math.cos(a)) * 100) / 100, y: Math.round((CY + r * Math.sin(a)) * 100) / 100 };
}

export default function ConsistentHashingExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const startNodes = Math.min(8, Math.max(1, Number(initial.nodes ?? 4)));
  const [nodes, setNodes] = useState<string[]>(NODE_NAMES.slice(0, startNodes));
  const [vnodes, setVnodes] = useState(Math.min(100, Math.max(1, Number(initial.vnodes ?? 1))));
  const [keyCount, setKeyCount] = useState(120);
  const [focusKey, setFocusKey] = useState('user:7');
  const [change, setChange] = useState<{ label: string; ring: number; modN: number; total: number } | null>(null);
  const prevNodes = useRef(nodes);

  const keys = useMemo(() => makeKeys(keyCount), [keyCount]);
  const ring = useMemo(() => buildRing(nodes, vnodes), [nodes, vnodes]);
  const a = useMemo(() => assign(nodes, vnodes, keys), [nodes, vnodes, keys]);
  const load = loads(nodes, a.ring);
  const maxLoad = Math.max(1, ...Object.values(load));
  const imb = imbalance(load);

  const changeNodes = (next: string[], label: string) => {
    const before = assign(prevNodes.current, vnodes, keys);
    const after = assign(next, vnodes, keys);
    setChange({ label, ring: moved(before.ring, after.ring), modN: moved(before.modN, after.modN), total: keys.length });
    prevNodes.current = next;
    setNodes(next);
  };
  const addNode = () => {
    const name = NODE_NAMES.find((n) => !nodes.includes(n));
    if (name) changeNodes([...nodes, name], `Added server ${name}`);
  };
  const removeNode = (n: string) => changeNodes(nodes.filter((x) => x !== n), `Removed server ${n}`);

  const fk = keys.find((k) => k.key === focusKey) ?? keys[0]!;
  const fOwner = ownerOnRing(ring, fk.pos);
  const ideal = nodes.length ? 1 / (nodes.length + (change?.label.startsWith('Added') ? 0 : 1)) : 0;

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Consistent hashing explorer"
      lead={
        <>
          To spread keys over N servers, <code>hash(key) mod N</code> works until N changes; then almost every key maps somewhere new and caches go cold. <strong>Consistent hashing</strong> puts servers and keys on the same circle of hash values; each key belongs to the next server clockwise. Adding or removing a server only moves the keys in its arc. <strong>Virtual nodes</strong> (many points per server) even out the arcs.
        </>
      }
      tryThis={[
        'Add a server and compare "moved with the ring" with "moved with mod N".',
        'With 1 virtual node the arcs are uneven and so is the load. Raise virtual nodes to 50 and watch the imbalance drop toward 1.0.',
        'Pick a key and follow the highlighted arc to the server that owns it.',
      ]}
    >
      <div className="lsx-toolbar">
        <div className="lsx-group" role="group" aria-label="Servers">
          <span className="lsx-group-label">Servers</span>
          {nodes.map((n) => (
            <span key={n} className="lsx-node-chip" data-n={NODE_NAMES.indexOf(n)}>
              <span className="lsx-swatch" aria-hidden="true" />
              {n}
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Remove server ${n}`} onClick={() => removeNode(n)} disabled={nodes.length <= 1}>
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
          <button type="button" className="btn btn-secondary btn-sm" onClick={addNode} disabled={nodes.length >= NODE_NAMES.length}>
            <Plus size={14} aria-hidden="true" /> Add server
          </button>
        </div>
      </div>
      <div className="lsx-fields">
        <RangeField label="Virtual nodes per server" value={vnodes} min={1} max={100} onChange={(v) => setVnodes(v)} />
        <RangeField
          label="Keys"
          value={keyCount}
          min={20}
          max={400}
          step={20}
          onChange={(v) => {
            setKeyCount(v);
            setChange(null);
          }}
        />
      </div>
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain">
          <svg className="lsx-svg lsx-ring" viewBox="0 0 320 320" role="img" aria-label={`Hash ring with ${nodes.length} servers and ${ring.length} virtual nodes. ${keys.length} keys. ${fk.key} is owned by server ${fOwner?.node ?? 'none'}.`}>
            <circle cx={CX} cy={CY} r={R} className="lsx-ring-track" />
            {fOwner && <path d={arcPath(fk.pos, fOwner.pos)} className="lsx-ring-arc" />}
            {ring.map((v) => {
              const p1 = polar(v.pos, R - 9);
              const p2 = polar(v.pos, R + 9);
              return <line key={`${v.node}${v.replica}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className="lsx-vnode" data-n={NODE_NAMES.indexOf(v.node)} />;
            })}
            {keys.map((k) => {
              const p = polar(k.pos, R - 20);
              return <circle key={k.key} cx={p.x} cy={p.y} r={k.key === fk.key ? 4.5 : 2.2} className={`lsx-key${k.key === fk.key ? ' is-focus' : ''}`} data-n={NODE_NAMES.indexOf(a.ring[k.key] ?? '')} />;
            })}
            <text x={CX} y={CY - 8} textAnchor="middle" className="t-strong">
              {fk.key}
            </text>
            <text x={CX} y={CY + 10} textAnchor="middle" className="t-muted t-small">
              → server {fOwner?.node ?? '—'}
            </text>
            <text x={CX} y={CY + 26} textAnchor="middle" className="t-subtle t-mono t-small">
              hash {fk.pos.toString(16).padStart(8, '0')}
            </text>
            <text x={CX} y={14} textAnchor="middle" className="t-subtle t-small">
              0 / 2³²
            </text>
          </svg>
          <p className="lsx-note">Ticks are virtual nodes, dots are keys, colored by owner. The highlighted arc runs clockwise from the key to its owner.</p>
        </div>
        <div className="lsx-side">
          <SelectField label="Follow a key" value={fk.key} onChange={setFocusKey} options={keys.slice(0, 40).map((k) => ({ value: k.key, label: k.key }))} />
          {change ? (
            <Explain title={change.label} tone="success">
              With the ring, {change.ring} of {change.total} keys moved ({pct(change.ring / change.total)}; ideally about {pct(ideal)}). With <code>hash mod N</code>, {change.modN} moved ({pct(change.modN / change.total)}).
            </Explain>
          ) : (
            <Explain title="Add or remove a server">The comparison with hash-mod-N appears after the first change.</Explain>
          )}
          <div className="lsx-stats">
            <Stat label="Moved (ring)" value={change ? change.ring : '—'} tone="success" />
            <Stat label="Moved (mod N)" value={change ? change.modN : '—'} tone={change ? 'danger' : 'default'} />
            <Stat label="Max / average load" value={imb ? imb.toFixed(2) : '—'} hint="1.00 is perfectly even" tone={imb > 1.5 ? 'warning' : 'default'} />
          </div>
          <div>
            <h4 className="lsx-h">Keys per server</h4>
            <ul className="lsx-loads">
              {nodes.map((n) => (
                <li key={n} data-n={NODE_NAMES.indexOf(n)}>
                  <span className="lsx-swatch" aria-hidden="true" />
                  <span>{n}</span>
                  <Bar value={(load[n]! / maxLoad) * 100} label={`Server ${n}: ${load[n]} keys`} />
                  <span className="code-chip">{load[n]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </ExplorerFrame>
  );
}

function arcPath(from: number, to: number): string {
  const r = R - 20;
  const span = (to - from + RING) % RING;
  const p1 = polar(from, r);
  const p2 = polar(to, r);
  const large = span > RING / 2 ? 1 : 0;
  if (span === 0) return '';
  return `M${p1.x.toFixed(1)},${p1.y.toFixed(1)} A${r},${r} 0 ${large} 1 ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}
