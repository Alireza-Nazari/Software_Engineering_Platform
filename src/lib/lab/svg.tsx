/**
 * SVG building blocks and layout helpers for lab-ds explorers (trees, forests, node-link
 * drawings). Layouts are pure functions (tested in tests/unit/lab-ds/layout.test.ts).
 * Owner: lab-ds.
 */
import type { ReactNode } from 'react';
import type { Mark } from './trace';

export interface Pos {
  x: number;
  y: number;
}

/**
 * Binary-tree layout: x = in-order rank, y = depth. Keeps every left subtree strictly left of
 * its parent, which is exactly the BST ordering the learner should see.
 */
export function layoutBinary<K>(root: K | null | undefined, left: (k: K) => K | null | undefined, right: (k: K) => K | null | undefined): { pos: Map<K, Pos>; width: number; depth: number } {
  const pos = new Map<K, Pos>();
  let rank = 0;
  let depth = 0;
  const walk = (k: K | null | undefined, d: number) => {
    if (k === null || k === undefined) return;
    walk(left(k), d + 1);
    pos.set(k, { x: rank++, y: d });
    depth = Math.max(depth, d);
    walk(right(k), d + 1);
  };
  walk(root, 0);
  return { pos, width: rank, depth: pos.size ? depth + 1 : 0 };
}

/**
 * Tidy-ish n-ary forest layout: leaves get consecutive x slots, a parent sits at the mean of
 * its children. Deterministic and good enough for the small trees an explorer shows.
 */
export function layoutForest<K>(roots: K[], children: (k: K) => K[]): { pos: Map<K, Pos>; width: number; depth: number } {
  const pos = new Map<K, Pos>();
  let slot = 0;
  let depth = 0;
  const walk = (k: K, d: number): number => {
    depth = Math.max(depth, d);
    const kids = children(k);
    let x: number;
    if (kids.length === 0) x = slot++;
    else {
      const xs = kids.map((c) => walk(c, d + 1));
      x = (xs[0]! + xs[xs.length - 1]!) / 2;
    }
    pos.set(k, { x, y: d });
    return x;
  };
  roots.forEach((r, i) => {
    if (i > 0) slot += 0.5;
    walk(r, 0);
  });
  return { pos, width: Math.max(slot, 1), depth: pos.size ? depth + 1 : 0 };
}

/** Points evenly spaced on a circle, starting at 12 o'clock. */
export function circleLayout(n: number, cx: number, cy: number, r: number): Pos[] {
  if (n === 1) return [{ x: cx, y: cy }];
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

/** Shorten a segment so an arrow ends at the rim of a circle of radius r. */
export function trim(a: Pos, b: Pos, ra: number, rb: number): [Pos, Pos] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return [
    { x: a.x + (dx / len) * ra, y: a.y + (dy / len) * ra },
    { x: b.x - (dx / len) * rb, y: b.y - (dy / len) * rb },
  ];
}

/** Arrowhead markers; ids are suffixed so several explorers can share a page. */
export function ArrowDefs({ id }: { id: string }) {
  return (
    <defs>
      <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" className="lab-arrowhead" />
      </marker>
      <marker id={`${id}-arrow-accent`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" className="lab-arrowhead-accent" />
      </marker>
    </defs>
  );
}

export function NodeCircle({ x, y, r = 18, label, mark, sub, title }: { x: number; y: number; r?: number; label: ReactNode; mark?: Mark; sub?: ReactNode; title?: string }) {
  return (
    <g className="lab-node" data-mark={mark} transform={`translate(${x} ${y})`}>
      {title && <title>{title}</title>}
      <circle r={r} />
      <text>{label}</text>
      {sub !== undefined && (
        <text className="lab-node-sub" y={r + 11}>
          {sub}
        </text>
      )}
    </g>
  );
}

export function NodeBox({ x, y, w, h, label, mark, rx = 6, title }: { x: number; y: number; w: number; h: number; label: ReactNode; mark?: Mark; rx?: number; title?: string }) {
  return (
    <g className="lab-node" data-mark={mark} transform={`translate(${x} ${y})`}>
      {title && <title>{title}</title>}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={rx} />
      <text>{label}</text>
    </g>
  );
}

/** Generic binary tree drawing (BST, heap): in-order x, depth y, every edge drawn parent → child. */
export function BinaryTreeSvg<K extends string | number>({
  root,
  left,
  right,
  label,
  mark,
  sub,
  ariaLabel,
  dx = 44,
  dy = 62,
  r = 17,
  minWidth = 200,
}: {
  root: K | null;
  left: (k: K) => K | null;
  right: (k: K) => K | null;
  label: (k: K) => ReactNode;
  mark?: (k: K) => Mark | undefined;
  sub?: (k: K) => ReactNode;
  ariaLabel: string;
  dx?: number;
  dy?: number;
  r?: number;
  minWidth?: number;
}) {
  const { pos, width, depth } = layoutBinary<K>(root, left, right);
  const pad = r + 6;
  const w = Math.max(minWidth, (width - 1) * dx + pad * 2);
  const h = Math.max(1, depth - 1) * dy + pad * 2 + (sub ? 14 : 0);
  const off = (w - ((width - 1) * dx + pad * 2)) / 2;
  const at = (k: K): Pos => {
    const p = pos.get(k)!;
    return { x: off + pad + p.x * dx, y: pad + p.y * dy };
  };
  const keys = [...pos.keys()];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={ariaLabel}>
      {keys.flatMap((k) =>
        [left(k), right(k)]
          .filter((c): c is K => c !== null && pos.has(c))
          .map((c) => {
            const mc = mark?.(c);
            return <Edge key={`${k}-${c}`} a={at(k)} b={at(c)} ra={r} rb={r} mark={mc === 'path' || mc === 'found' || mc === 'compare' || mc === 'active' ? mc : undefined} />;
          }),
      )}
      {keys.map((k) => {
        const p = at(k);
        return <NodeCircle key={k} x={p.x} y={p.y} r={r} label={label(k)} mark={mark?.(k)} sub={sub?.(k)} />;
      })}
    </svg>
  );
}

export function Edge({ a, b, mark, arrow, markerId, ra = 0, rb = 0 }: { a: Pos; b: Pos; mark?: Mark; arrow?: boolean; markerId?: string; ra?: number; rb?: number }) {
  const [p, q] = ra || rb ? trim(a, b, ra, rb) : [a, b];
  const accent = mark === 'active' || mark === 'path' || mark === 'found';
  return <line className="lab-edge" data-mark={mark} x1={p.x} y1={p.y} x2={q.x} y2={q.y} markerEnd={arrow && markerId ? `url(#${markerId}-arrow${accent ? '-accent' : ''})` : undefined} />;
}
