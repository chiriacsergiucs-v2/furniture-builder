import { describe, expect, it } from 'vitest';
import { pickStyle } from '../src/ui/Elevation';

// Mobile review 2026-12-09, F3: a narrow space's picks get a 2-by-2 group that stays inside the figure.
describe('pickStyle', () => {
  it('keeps a wide space as it is', () => {
    const box = { left: 10, top: 20, width: 300, height: 200 };
    expect(pickStyle(box, 390)).toEqual(box);
  });
  it('widens a narrow space around its centre', () => {
    const s = pickStyle({ left: 100, top: 50, width: 47, height: 300 }, 390);
    expect(s.width).toBe(192);
    expect(s.left + s.width / 2).toBeCloseTo(123.5);
    expect(s.height).toBe(300);
  });
  it('keeps the group inside the figure at either edge', () => {
    expect(pickStyle({ left: 0, top: 0, width: 40, height: 300 }, 390).left).toBe(0);
    const r = pickStyle({ left: 350, top: 0, width: 40, height: 300 }, 390);
    expect(r.left + r.width).toBeLessThanOrEqual(390);
  });
});
