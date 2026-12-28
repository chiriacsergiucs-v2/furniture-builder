/**
 * Resizing one part of a divided space by hand: a dragged divider, or an exact step. The parts must still fill the
 * space, so when no other part can stretch, the part beside it gives or takes the difference.
 */
import type { Mm, SplitSize } from './types';

export function sizesAfterResize(
  sizes: SplitSize[],
  /** The clear size each part has now. */
  now: (Mm | undefined)[],
  index: number,
  value: Mm,
  /** Parts whose size may not change here, such as one that follows a variable. */
  held: (i: number) => boolean = () => false,
): SplitSize[] {
  const set =
    (i: number, v: Mm) =>
    (z: SplitSize, j: number): SplitSize =>
      j === i ? { mode: 'mm', value: v } : z;
  const current = now[index];
  if (current !== undefined && sizes.every((z, i) => i === index || z.mode === 'mm')) {
    const beside = [index + 1, index - 1].find((i) => {
      const z = sizes[i];
      return z?.mode === 'mm' && !held(i) && z.value - (value - current) >= 1;
    });
    const z = beside === undefined ? undefined : sizes[beside];
    if (z?.mode === 'mm') {
      const next = sizes.map(set(beside!, z.value - (value - current)));
      // A part that stretches fills what is left by itself; it stays free to stretch.
      return sizes[index].mode === 'mm' ? next.map(set(index, value)) : next;
    }
  }
  return sizes.map(set(index, value));
}

/** The largest size `sizesAfterResize` can give a part: every other part keeps at least 1 mm. */
export function maxResize(
  sizes: SplitSize[],
  now: (Mm | undefined)[],
  index: number,
  held: (i: number) => boolean = () => false,
): Mm {
  const current = now[index] ?? 0;
  const room = (i: number) => {
    const z = sizes[i];
    return z?.mode === 'mm' && !held(i) ? z.value - 1 : 0;
  };
  if (sizes.every((z, i) => i === index || z.mode === 'mm'))
    return current + Math.max(room(index + 1), room(index - 1));
  return sizes.reduce(
    (sum, z, i) => (i !== index && z.mode === 'fr' ? sum + Math.max(0, (now[i] ?? 1) - 1) : sum),
    current,
  );
}
