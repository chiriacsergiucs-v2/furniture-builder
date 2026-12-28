import { describe, expect, it } from 'vitest';
import {
  limitZoom,
  MAX_ZOOM,
  pointAt,
  revealBox,
  viewBoxOf,
  zoomRect,
  zoomTo,
  type Shown,
} from '@furniture-builder/core/drawingZoom';

// ADR-322: zoom and pan of the 2D drawings by their viewBox.
const base = { x: -100, y: -2200, w: 1400, h: 2400 };
const shown = (zoom: Shown['zoom'] = null): Shown => ({
  base,
  zoom,
  left: 10,
  top: 60,
  width: 390,
  height: 600,
});

describe('drawing zoom', () => {
  it('keeps the drawing point under the fingers where it is', () => {
    const p = pointAt(shown(), 120, 300);
    for (const k of [1.5, 3, 8]) {
      const z = zoomTo(shown(), k, p, 120, 300);
      const again = pointAt(shown(z), 120, 300);
      expect(again.x).toBeCloseTo(p.x, 6);
      expect(again.y).toBeCloseTo(p.y, 6);
    }
  });
  it('a pan moves the held point with the finger', () => {
    const z = { k: 4, cx: 500, cy: -1000 };
    const held = pointAt(shown(z), 200, 300);
    const after = zoomTo(shown(z), 4, held, 240, 280);
    const at = pointAt(shown(after), 240, 280);
    expect(at.x).toBeCloseTo(held.x, 6);
    expect(at.y).toBeCloseTo(held.y, 6);
  });
  it('pinching together ends at the whole drawing, and zooming in stops at the limit', () => {
    const p = { x: 500, y: -1000 };
    expect(zoomTo(shown({ k: 2, cx: 500, cy: -1000 }), 0.3, p, 200, 300)).toBeNull();
    expect(zoomTo(shown(), 500, p, 200, 300)?.k).toBe(MAX_ZOOM);
    expect(zoomRect(base, null)).toBe(base);
  });
  it('never leaves the drawing and never makes a broken viewBox', () => {
    expect(limitZoom(base, { k: 3, cx: 1e9, cy: -1e9 })).toEqual({ k: 3, cx: 1300, cy: -2200 });
    expect(limitZoom(base, { k: NaN, cx: 0, cy: 0 })).toBeNull();
    expect(limitZoom(base, { k: 2, cx: NaN, cy: 0 })).toBeNull();
    expect(viewBoxOf(zoomRect(base, { k: 2, cx: 600, cy: -1000 }))).toBe('250 -1600 700 1200');
  });
  it('shows a selected box with the least movement', () => {
    const z = { k: 4, cx: 175, cy: -1900 };
    const inView = { x: 100, y: -1950, w: 50, h: 50 };
    expect(revealBox(base, z, inView)).toEqual(z);
    const away = { x: 1000, y: -500, w: 100, h: 100 };
    const r = zoomRect(base, revealBox(base, z, away));
    expect(r.x + r.w).toBeCloseTo(1100, 6);
    expect(r.y + r.h).toBeCloseTo(-400, 6);
    expect(revealBox(base, null, away)).toBeNull();
  });
});
