import { describe, expect, it } from 'vitest';
import {
  badName,
  countOf,
  dividersOf,
  draggedSize,
  moveDivider,
  steppedSize,
  hasDoor,
  MAX_NAME,
  rename,
  setKind,
  setSize,
  sizeOf,
  split,
  step,
  toggleDoor,
} from '../apps/mobile/src/edit';
import { buildModel } from '@furniture-builder/core/build';
import { templates, validateDesign } from '@furniture-builder/core/design';
import { countRows } from '@furniture-builder/core/counts';
import type { Design } from '@furniture-builder/core/types';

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

  it('names the field that refused a size, in the field words', () => {
    const d = sideboard();
    for (const [key, name] of [
      ['width', 'Width'],
      ['height', 'Height'],
      ['depth', 'Depth'],
    ] as const) {
      const edit = setSize(d, key, 'abc');
      expect(edit).toMatchObject({ ok: false, field: key });
      expect(!edit.ok && edit.errors).toContain(`${name}: enter a whole number of mm`);
    }
  });

  // The app compares the product to skip saving and undo, so an edit that changes nothing must give it back equal.
  it('leaves the product equal for an edit that changes nothing, including a step past a limit', () => {
    const d = sideboard();
    const drawers = spaceOf(d, 'drawers');
    const same = (e: ReturnType<typeof setSize>) => expect(ok(e).product).toEqual(d.product);
    same(setSize(d, 'width', String(sizeOf(d, 'width'))));
    same(setKind(d, drawers, 'drawers'));

    let low = d;
    for (let i = 0; i < 20; i++) low = ok(step(low, drawers, -1));
    const min = countRows(low.product, drawers).find((r) => r.key === 'drawers')!.min;
    expect(countOf(low, drawers)?.value).toBe(min);
    expect(ok(step(low, drawers, -1)).product).toEqual(low.product);
  });

  it('renames with a trimmed name and leaves an empty, unchanged or too long one alone', () => {
    const d = sideboard();
    expect(rename(d, '  Hall  ')?.name).toBe('Hall');
    for (const same of ['', '   ', d.name, ` ${d.name} `]) expect(rename(d, same)).toBeUndefined();
    expect(badName(d, '  ')).toBe(true);
    expect(rename(d, 'x'.repeat(MAX_NAME))?.name).toHaveLength(MAX_NAME);
    expect(badName(d, 'x'.repeat(MAX_NAME + 1))).toBe(true);
    expect(rename(d, 'x'.repeat(MAX_NAME + 1))).toBeUndefined();
  });
});

describe('dragging a divider (ADR-326)', () => {
  it('lists the dividers around a chosen space and moves one, in whole mm, or refuses', () => {
    const d = sideboard();
    const spaces = buildModel(d).spaces.filter((s) => s.leaf && s.view !== 'side');
    const list = dividersOf(d, spaces, spaces[0]!.nodeId);
    expect(list.length).toBeGreaterThan(0);
    const one = list[0]!;
    const size = steppedSize(one, 1);
    expect(size).not.toBe(one.size);
    const moved = ok(moveDivider(d, one, size));
    const after = dividersOf(moved, buildModel(moved).spaces, spaces[0]!.nodeId);
    expect(after.find((x) => x.splitId === one.splitId && x.index === one.index)?.size).toBe(size);
    expect(moveDivider(d, one, 0).ok).toBe(false);
    expect(Number.isInteger(draggedSize(one, 13.7))).toBe(true);
    expect(dividersOf(d, spaces, undefined)).toEqual([]);
  });
});
