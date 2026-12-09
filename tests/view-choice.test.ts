import { describe, expect, it } from 'vitest';
import {
  NO_3D_REASON,
  PHONE_INLINE,
  bringDrawingForward,
  defaultView,
  inOptions,
  shows3d,
  showsDrawing,
  viewOptions,
} from '../src/ui/viewChoice';

describe('One view container: drawing · 3D in both modes (ADR-144, ADR-312; Both removed, N501)', () => {
  it('names the drawing Front in a piece and Plan in a project (ADR-312, was 2D); each option says what it shows', () => {
    expect(viewOptions(true).map((o) => o.label)).toEqual(['Front', '3D']);
    expect(viewOptions(true, true).map((o) => o.label)).toEqual(['Plan', '3D']);
    expect(viewOptions(true).map((o) => o.label)).not.toContain('2D');
    for (const o of [...viewOptions(true), ...viewOptions(true, true)])
      expect(o.about.length).toBeGreaterThan(10);
    expect(viewOptions(true).some((o) => o.disabled)).toBe(false);
  });
  it('disables 3D without WebGL, with the reason', () => {
    const opts = viewOptions(false);
    expect(opts.map((o) => o.disabled)).toEqual([false, true]);
    expect(opts.filter((o) => o.disabled).map((o) => o.reason)).toEqual([NO_3D_REASON]);
    expect(opts[0].reason).toBeUndefined();
  });
  it('defaults to 3D (user 2026-12-08, N501); the drawing without WebGL', () => {
    expect(defaultView(true)).toBe('3d');
    expect(defaultView(false)).toBe('front');
  });
  it('a single piece on a phone opens on Front (G-708)', () => {
    expect(defaultView(true, true)).toBe('front');
    expect(defaultView(false, true)).toBe('front');
    expect(defaultView(true, false)).toBe('3d');
  });
  it('only 3D mounts the canvas', () => {
    expect([shows3d('front'), showsDrawing('front')]).toEqual([false, true]);
    expect([shows3d('3d'), showsDrawing('3d')]).toEqual([true, false]);
  });
  it('placing or a tapped check brings the drawing forward from 3D', () => {
    expect(bringDrawingForward('3d')).toBe('front');
    expect(bringDrawingForward('front')).toBe('front');
  });
  it('on a phone Fronts, Select, Move and Turn stay in the row; the rest go behind Options (G-269)', () => {
    expect([...PHONE_INLINE]).toEqual(['fronts', 'select', 'move', 'turn']);
    for (const t of PHONE_INLINE) expect(inOptions(t, true)).toBe(false);
    for (const t of ['snap', 'clearances', 'exploded', 'reset', 'look', 'render'] as const) {
      expect(inOptions(t, true)).toBe(true);
      expect(inOptions(t, false)).toBe(false);
    }
  });
});
