import { describe, expect, it } from 'vitest';
import { boundsOf, centerOn, fitBox, hitTest, lerpCamera, MAX_ZOOM, toScreen, toWorld, zoomAt } from '../../../src/lib/graph/view';

describe('graph camera', () => {
  it('round-trips screen and world coordinates', () => {
    const c = { k: 2, x: 10, y: -5 };
    const [sx, sy] = toScreen(c, 3, 4);
    expect([sx, sy]).toEqual([16, 3]);
    expect(toWorld(c, sx, sy)).toEqual([3, 4]);
  });

  it('zooms around the cursor and clamps', () => {
    const c = zoomAt({ k: 1, x: 0, y: 0 }, 2, 100, 50);
    expect(toWorld(c, 100, 50)).toEqual([100, 50]);
    expect(zoomAt({ k: 5, x: 0, y: 0 }, 10, 0, 0).k).toBe(MAX_ZOOM);
  });

  it('fits a bounding box into the viewport', () => {
    const box = boundsOf([{ x: 0, y: 0 }, { x: 100, y: 50 }])!;
    const c = fitBox(box, 400, 300, 0);
    expect(c.k).toBe(2.5); // capped by maxK
    const [cx, cy] = toWorld(c, 200, 150);
    expect([cx, cy]).toEqual([50, 25]);
    expect(boundsOf([])).toBeNull();
  });

  it('centres on a point and interpolates cameras', () => {
    const c = centerOn(10, 20, 200, 100, 2);
    expect(toScreen(c, 10, 20)).toEqual([100, 50]);
    const a = { k: 1, x: 0, y: 0 };
    const b = { k: 4, x: 100, y: 100 };
    expect(lerpCamera(a, b, 0)).toEqual(a);
    expect(lerpCamera(a, b, 1).k).toBeCloseTo(4);
    expect(lerpCamera(a, b, 0.5).k).toBeCloseTo(2);
  });

  it('hit-tests the nearest point within a radius', () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
    const c = { k: 1, x: 0, y: 0 };
    expect(hitTest(c, pts, 8, 1, 5)).toBe(1);
    expect(hitTest(c, pts, 5, 30, 5)).toBe(-1);
    expect(hitTest(c, pts, 8, 1, 5, (i) => i === 1)).toBe(-1);
  });
});
