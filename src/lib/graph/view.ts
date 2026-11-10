/**
 * Camera math for the knowledge-graph canvas: a uniform scale `k` and a translation, mapping
 * world (layout) coordinates to CSS pixels: screen = world * k + (x, y). Pure. Owner: discover.
 */
export interface Camera {
  k: number;
  x: number;
  y: number;
}

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 6;

export function clampZoom(k: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
}

export function toScreen(c: Camera, wx: number, wy: number): [number, number] {
  return [wx * c.k + c.x, wy * c.k + c.y];
}

export function toWorld(c: Camera, sx: number, sy: number): [number, number] {
  return [(sx - c.x) / c.k, (sy - c.y) / c.k];
}

/** Zoom by `factor` keeping the screen point (sx, sy) fixed. */
export function zoomAt(c: Camera, factor: number, sx: number, sy: number): Camera {
  const k = clampZoom(c.k * factor);
  const [wx, wy] = toWorld(c, sx, sy);
  return { k, x: sx - wx * k, y: sy - wy * k };
}

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function boundsOf(points: { x: number; y: number }[], pad = 0): Box | null {
  if (!points.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

/** Camera that fits `box` inside a viewport of width x height with `margin` CSS pixels. */
export function fitBox(box: Box, width: number, height: number, margin = 24, maxK = 2.5): Camera {
  const bw = Math.max(1, box.maxX - box.minX);
  const bh = Math.max(1, box.maxY - box.minY);
  const k = clampZoom(Math.min((width - margin * 2) / bw, (height - margin * 2) / bh, maxK));
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  return { k, x: width / 2 - cx * k, y: height / 2 - cy * k };
}

/** Camera centred on a world point at zoom k. */
export function centerOn(wx: number, wy: number, width: number, height: number, k: number): Camera {
  const kk = clampZoom(k);
  return { k: kk, x: width / 2 - wx * kk, y: height / 2 - wy * kk };
}

/** Interpolates cameras in a way that keeps zooming perceptually even (log-scale k). */
export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * e);
  // Translation eases with the same curve; for the short hops used here this reads as one glide.
  return { k, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
}

/** Index of the nearest point within `maxDist` screen pixels, or -1. */
export function hitTest(c: Camera, points: { x: number; y: number }[], sx: number, sy: number, maxDist: number, skip?: (i: number) => boolean): number {
  const [wx, wy] = toWorld(c, sx, sy);
  const r = maxDist / c.k;
  let best = -1;
  let bestD = r * r;
  for (let i = 0; i < points.length; i++) {
    if (skip?.(i)) continue;
    const dx = points[i]!.x - wx;
    const dy = points[i]!.y - wy;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}
