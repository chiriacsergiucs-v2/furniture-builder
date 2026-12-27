import { describe, expect, it } from 'vitest';
import {
  countOf,
  hasDoor,
  setKind,
  setSize,
  sizeOf,
  split,
  step,
  toggleDoor,
} from '../apps/mobile/src/edit';
import { buildModel } from '../src/core/build';
import { templates, validateDesign } from '../src/core/design';
import type { Design } from '../src/core/types';

const sideboard = () => templates.find((x) => x.id === 'sideboard')!.create();
const spaceOf = (d: Design, kind: string) =>
  buildModel(d).spaces.find((s) => s.leaf && s.kind === kind)!.nodeId;
const ok = (e: ReturnType<typeof setSize>): Design => {
  if (!e.ok) throw new Error(e.errors.join('; '));
  expect(validateDesign(e.design)).toEqual([]);
  return e.design;
};

describe('edits in the native app (ADR-326)', () => {
  it('sets a size in whole mm and refuses anything else', () => {
    const d = sideboard();
    expect(sizeOf(ok(setSize(d, 'width', '1800')), 'width')).toBe(1800);
    for (const bad of ['', '12.5', '-5', 'abc']) expect(setSize(d, 'width', bad).ok).toBe(false);
  });

  it('steps drawers, toggles a door, splits and changes what a space holds', () => {
    const d = sideboard();
    const drawers = spaceOf(d, 'drawers');
    expect(countOf(ok(step(d, drawers, 1)), drawers)?.value).toBe(4);
    const shelves = spaceOf(d, 'shelves');
    expect(hasDoor(ok(toggleDoor(d, shelves)), shelves)).toBe(false);
    expect(buildModel(ok(split(d, shelves, 'y'))).spaces.length).toBe(
      buildModel(d).spaces.length + 2,
    );
    expect(countOf(ok(setKind(d, shelves, 'drawers')), shelves)?.key).toBe('drawers');
  });
});
