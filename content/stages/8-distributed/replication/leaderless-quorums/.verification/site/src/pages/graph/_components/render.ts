/**
 * Canvas renderer for the knowledge graph. Colors come from design tokens (CSS variables),
 * resolved once per theme by readPalette(). Owner: discover.
 */
import type { GraphEdge, GraphNode, GraphStage } from '../../../lib/graph';
import { toScreen, type Camera } from '../../../lib/graph/view';

export type ColorMode = 'stage' | 'mastery';
export type MasteryBucket = 'none' | 'learning' | 'practiced' | 'mastered';

export const MASTERY_BUCKET_LABELS: Record<MasteryBucket, string> = {
  none: 'Not started',
  learning: 'Introduced or learning',
  practiced: 'Practiced',
  mastered: 'Proficient or mastered',
};

export function masteryBucket(level: string | undefined): MasteryBucket {
  switch (level) {
    case 'introduced':
    case 'learning':
      return 'learning';
    case 'practiced':
      return 'practiced';
    case 'proficient':
    case 'mastered':
      return 'mastered';
    default:
      return 'none';
  }
}

export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  fg: string;
  fgMuted: string;
  fgSubtle: string;
  fgFaint: string;
  focus: string;
  stage: string[];
  mastery: Record<MasteryBucket, string>;
  font: string;
}

export function readPalette(el: Element = document.documentElement): Palette {
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue(name).trim() || '#888';
  return {
    bg: v('--bg'),
    surface: v('--surface'),
    surface2: v('--surface-2'),
    border: v('--border'),
    borderStrong: v('--border-strong'),
    fg: v('--fg'),
    fgMuted: v('--fg-muted'),
    fgSubtle: v('--fg-subtle'),
    fgFaint: v('--fg-faint'),
    focus: v('--focus'),
    stage: Array.from({ length: 10 }, (_, i) => v(`--stage-${i}`)),
    mastery: { none: v('--fg-faint'), learning: v('--warning'), practiced: v('--info'), mastered: v('--success') },
    font: cs.getPropertyValue('--font-ui').trim() || 'system-ui, sans-serif',
  };
}

export interface RenderState {
  nodes: GraphNode[];
  edges: { s: number; t: number; kind: GraphEdge['kind'] }[];
  stages: GraphStage[];
  camera: Camera;
  width: number;
  height: number;
  dpr: number;
  palette: Palette;
  mode: ColorMode;
  mastery: Map<string, MasteryBucket>;
  showRelated: boolean;
  hovered: number;
  selected: number;
  /** Emphasis per node: 2 = selected/hovered or direct neighbor, 1 = on a chain, 0 = dimmed. Null = no focus. */
  emphasis: Uint8Array | null;
  /** Nodes outside the stage filter are dimmed. */
  stageFilter: number | null;
}

const NODE_R = 4.2;

function alpha(color: string, a: number): string {
  // Tokens are hex in tokens.css; fall back to color-mix-free globalAlpha when not hex.
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return color;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function nodeColor(s: RenderState, n: GraphNode): string {
  if (s.mode === 'mastery') return s.palette.mastery[s.mastery.get(n.id) ?? 'none'];
  return s.palette.stage[n.stage] ?? s.palette.fgSubtle;
}

export function draw(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const { camera: c, palette: p } = s;
  ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
  ctx.clearRect(0, 0, s.width, s.height);

  const focus = s.emphasis;
  const dimmedNode = (i: number) => (focus ? focus[i] === 0 : s.stageFilter !== null && s.nodes[i]!.stage !== s.stageFilter);

  // Stage halos and labels (world-anchored, screen-sized text).
  for (const st of s.stages) {
    if (!st.r) continue;
    const [x, y] = toScreen(c, st.x, st.y);
    const r = st.r * c.k;
    if (x + r < 0 || x - r > s.width || y + r < -40 || y - r > s.height) continue;
    const off = s.stageFilter !== null && st.number !== s.stageFilter;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = alpha(p.stage[st.number] ?? p.fgSubtle, off ? 0.02 : 0.05);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = alpha(p.stage[st.number] ?? p.fgSubtle, off ? 0.12 : 0.28);
    ctx.stroke();
    ctx.font = `600 12px ${p.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = off ? p.fgFaint : p.fgMuted;
    // Long titles would collide with the neighbouring cluster's label: fall back to the number.
    const full = `Stage ${st.number} · ${st.shortTitle}`;
    ctx.fillText(ctx.measureText(full).width <= r * 2 + 24 ? full : `Stage ${st.number}`, x, y - r - 6);
  }

  // Edges.
  const showArrows = c.k > 1.1;
  ctx.lineCap = 'round';
  for (const pass of [0, 1] as const) {
    for (const e of s.edges) {
      if (e.kind === 'related' && !s.showRelated) continue;
      const a = s.nodes[e.s]!;
      const b = s.nodes[e.t]!;
      const hot = focus ? focus[e.s]! > 0 && focus[e.t]! > 0 : false;
      if ((pass === 1) !== hot) continue;
      const [x1, y1] = toScreen(c, a.x, a.y);
      const [x2, y2] = toScreen(c, b.x, b.y);
      if ((x1 < 0 && x2 < 0) || (x1 > s.width && x2 > s.width) || (y1 < 0 && y2 < 0) || (y1 > s.height && y2 > s.height)) continue;
      const dim = focus ? !hot : dimmedNode(e.s) || dimmedNode(e.t);
      ctx.setLineDash(e.kind === 'related' ? [3, 3] : []);
      ctx.lineWidth = hot ? 1.6 : 1;
      if (hot) ctx.strokeStyle = e.kind === 'related' ? p.fgSubtle : alpha(p.stage[b.stage] ?? p.fg, 0.9);
      else ctx.strokeStyle = e.kind === 'related' ? alpha(p.fgFaint, dim ? 0.15 : 0.6) : dim ? alpha(p.fgFaint, 0.3) : alpha(p.fgFaint, 0.75);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (e.kind === 'prereq' && (showArrows || hot)) {
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len > 14) {
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const tip = NODE_R * Math.max(1, Math.min(c.k, 2.2)) + 1.5;
          const tx = x2 - ux * tip;
          const ty = y2 - uy * tip;
          const sz = hot ? 5 : 4;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - ux * sz - uy * sz * 0.6, ty - uy * sz + ux * sz * 0.6);
          ctx.lineTo(tx - ux * sz + uy * sz * 0.6, ty - uy * sz - ux * sz * 0.6);
          ctx.closePath();
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fill();
        }
      }
    }
  }
  ctx.setLineDash([]);

  // Nodes: dimmed first, then normal, then emphasized, so highlights draw on top.
  const r0 = NODE_R * Math.max(0.75, Math.min(c.k, 2.2));
  const order: number[] = [];
  for (let i = 0; i < s.nodes.length; i++) if (dimmedNode(i)) order.push(i);
  for (let i = 0; i < s.nodes.length; i++) if (!dimmedNode(i) && !(focus && focus[i]! > 0)) order.push(i);
  if (focus) for (let i = 0; i < s.nodes.length; i++) if (focus[i]! > 0) order.push(i);

  for (const i of order) {
    const n = s.nodes[i]!;
    const [x, y] = toScreen(c, n.x, n.y);
    if (x < -10 || x > s.width + 10 || y < -10 || y > s.height + 10) continue;
    const dim = dimmedNode(i);
    const color = nodeColor(s, n);
    const r = n.status === 'missing' ? r0 * 0.85 : r0;
    ctx.globalAlpha = dim ? 0.22 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    const hollow = s.mode === 'mastery' ? (s.mastery.get(n.id) ?? 'none') === 'none' : n.status === 'missing';
    if (hollow) {
      ctx.fillStyle = p.surface;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
      if (n.status === 'draft' && s.mode === 'stage') {
        ctx.lineWidth = 1;
        ctx.strokeStyle = p.surface;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (i === s.selected || i === s.hovered) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = i === s.selected ? p.fg : p.fgMuted;
      ctx.beginPath();
      ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Labels: emphasized nodes always; every node in view once zoomed in far enough.
  const showAll = c.k >= 1.9;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const placed: [number, number, number, number][] = [];
  const label = (i: number, strong: boolean) => {
    const n = s.nodes[i]!;
    const [x, y] = toScreen(c, n.x, n.y);
    if (x < -200 || x > s.width + 10 || y < -10 || y > s.height + 10) return;
    ctx.font = `${strong ? 600 : 500} ${strong ? 12.5 : 11.5}px ${p.font}`;
    const text = n.title.length > 46 ? `${n.title.slice(0, 45)}…` : n.title;
    const w = ctx.measureText(text).width;
    const lx = x + r0 + 5;
    const box: [number, number, number, number] = [lx - 2, y - 8, lx + w + 2, y + 8];
    if (!strong && placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) return;
    placed.push(box);
    // Halo for legibility over edges.
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = p.bg;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, lx, y);
    ctx.fillStyle = strong ? p.fg : p.fgMuted;
    ctx.fillText(text, lx, y);
  };
  if (s.selected >= 0) label(s.selected, true);
  if (s.hovered >= 0 && s.hovered !== s.selected) label(s.hovered, true);
  if (focus) for (let i = 0; i < s.nodes.length; i++) if (focus[i] === 2 && i !== s.selected && i !== s.hovered) label(i, false);
  if (showAll) for (let i = 0; i < s.nodes.length; i++) if (!dimmedNode(i) && (!focus || focus[i]! > 0)) label(i, false);
}
