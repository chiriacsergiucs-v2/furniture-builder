import { describe, expect, it } from 'vitest';
import { maxResize, sizesAfterResize } from '@furniture-builder/core/partSize';
import { distribute } from '@furniture-builder/core/geometry';
import type { SplitSize } from '@furniture-builder/core/types';

const mm = (value: number): SplitSize => ({ mode: 'mm', value });
const fr = (value = 1): SplitSize => ({ mode: 'fr', value });

// ADR-322: a dragged divider or an exact step always leaves parts that fill the space.
describe('resizing a part by hand', () => {
  it('fixes the part when another one can stretch', () => {
    expect(sizesAfterResize([fr(), fr()], [500, 500], 0, 520)).toEqual([mm(520), fr()]);
    expect(sizesAfterResize([mm(300), fr(), fr()], [300, 400, 400], 1, 410)).toEqual([
      mm(300),
      mm(410),
      fr(),
    ]);
  });
  it('takes the difference from the part beside it when none can stretch', () => {
    // Part 1 is the only one that stretches: fixing it would leave the sizes short of the space.
    expect(sizesAfterResize([mm(300), fr()], [300, 1666], 1, 1667)).toEqual([mm(299), fr()]);
    expect(sizesAfterResize([mm(300), mm(700)], [300, 700], 0, 350)).toEqual([mm(350), mm(650)]);
    expect(sizesAfterResize([mm(300), mm(700)], [300, 700], 1, 650)).toEqual([mm(350), mm(650)]);
  });
  it('leaves a part that follows a variable alone, and uses the other side', () => {
    const held = (i: number) => i === 2;
    expect(sizesAfterResize([mm(100), mm(200), mm(300)], [100, 200, 300], 1, 210, held)).toEqual([
      mm(90),
      mm(210),
      mm(300),
    ]);
  });
  it('the largest size offered still leaves every part at least 1 mm', () => {
    const cases: { sizes: SplitSize[]; now: number[]; index: number }[] = [
      { sizes: [mm(300), fr()], now: [300, 1666], index: 1 },
      { sizes: [mm(300), mm(700)], now: [300, 700], index: 0 },
      { sizes: [fr(2), mm(50), fr()], now: [400, 50, 200], index: 0 },
    ];
    for (const { sizes, now, index } of cases) {
      const total = now.reduce((a, b) => a + b, 0);
      const max = maxResize(sizes, now, index);
      const out = distribute(total, sizesAfterResize(sizes, now, index, max)) ?? [];
      expect(out.reduce((a, b) => a + b, 0)).toBe(total);
      expect(Math.min(...out)).toBeGreaterThanOrEqual(1);
      expect(out[index]).toBe(max);
    }
  });
});
