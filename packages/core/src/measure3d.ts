// Measuring between board corners in the 3D view (G-745): corners and distances from the model, in whole mm.
import { solidOf, type V3 } from './shape';
import type { Panel } from './types';

/** The corner of a board (tilted, profiled or turned as drawn) nearest to a point, in whole millimetres. */
export function nearestCorner(p: Panel, at: V3): V3 {
  const d2 = (v: V3) => (v[0] - at[0]) ** 2 + (v[1] - at[1]) ** 2 + (v[2] - at[2]) ** 2;
  const [x, y, z] = solidOf(p).vertices.reduce((best, v) => (d2(v) < d2(best) ? v : best));
  return [Math.round(x), Math.round(y), Math.round(z)];
}

/** The board's corners as drawn, in whole millimetres, each once, from the floor up: what a button steps through. */
export function boardCorners(p: Panel): V3[] {
  const all = new Map<string, V3>();
  for (const [x, y, z] of solidOf(p).vertices) {
    const c: V3 = [Math.round(x), Math.round(y), Math.round(z)];
    all.set(c.join(), c);
  }
  return [...all.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
}

/** Across (x), up (y), deep (z) and straight distance between two points, in whole millimetres. */
export function measureBetween(a: V3, b: V3): { x: number; y: number; z: number; d: number } {
  const [x, y, z] = [0, 1, 2].map((i) => Math.abs(a[i] - b[i]));
  return { x, y, z, d: Math.round(Math.hypot(x, y, z)) };
}
