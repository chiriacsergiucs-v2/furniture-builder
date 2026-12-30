// Audit run 7: a split keeps what names the piece or says why not; a merge refuses what it cannot keep.
import { describe, expect, it } from 'vitest';
import { duplicateItem } from '@furniture-builder/core/arrange';
import { fr, newId, templates } from '@furniture-builder/core/design';
import { mergeItems } from '@furniture-builder/core/merge';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import { splitItem } from '@furniture-builder/core/split';
import type { CabinetParams, Design, Space } from '@furniture-builder/core/types';

const base = () => templates.find((x) => x.id === 'base-door')!.create();
const leaf = (): Space => ({ id: newId(), kind: 'shelves', count: 1, front: null }) as Space;

/** A base cabinet cut into three parts by two dividers (or fixed shelves). */
function threeParts(axis: 'x' | 'y' = 'x') {
  const d: Design = base();
  const p = d.product.params as CabinetParams;
  p.width = 1200;
  p.height = 2000;
  const children = [leaf(), leaf(), leaf()];
  const root: Space = {
    id: newId(),
    kind: 'split',
    axis,
    sizes: [fr(1), fr(1), fr(1)],
    front: null,
    children,
  };
  p.interior = root;
  const pr = newProject('Run');
  const item = makeItem(pr, d);
  return { project: { ...pr, items: [item] } as Project, item, root, children };
}
const interiorOf = (d: Design) => (d.product.params as CabinetParams).interior;
const bind = (target: string) => ({ target, expr: '100' });

describe('split carries what names the piece', () => {
  it('part choices, bindings and zones go to the piece that has the part', () => {
    const { project, item, root, children } = threeParts();
    const board = item.design.materials[0].id;
    const prod = item.design.product.id;
    item.design.partMaterials = {
      [`${prod}/side/0`]: board,
      [`${prod}/side/1`]: board,
      [`${root.id}/divider/1`]: board,
      [`${children[2].id}/shelf/0`]: board,
    };
    item.design.bindings = [bind('depth'), bind(`split:${root.id}:2`)];
    item.zones = { chairDepth: 500, service: { side: 'right', depth: 100 } };
    const res = splitItem(project, item.id, 0);
    expect(res.issues).toEqual([]);
    const [a, b] = res.project.items;
    expect(a.design.partMaterials).toEqual({ [`${a.design.product.id}/side/0`]: board });
    expect(b.design.partMaterials).toEqual({
      [`${b.design.product.id}/side/1`]: board,
      [`${interiorOf(b.design).id}/divider/0`]: board,
      [`${children[2].id}/shelf/0`]: board,
    });
    expect(a.design.bindings).toEqual([bind('depth')]);
    expect(b.design.bindings).toEqual([bind('depth'), bind(`split:${interiorOf(b.design).id}:1`)]);
    expect(a.zones).toEqual({ chairDepth: 500 });
    expect(b.zones).toEqual({ chairDepth: 500, service: { side: 'right', depth: 100 } });
  });

  it('sinks on a turned piece keep their place in the room', () => {
    const { project, item } = threeParts();
    item.rotationY = 180;
    const res = splitItem(
      {
        ...project,
        // x counts from the smaller room coordinate, where a piece turned 180 has its second half.
        sinks: [
          { id: 'low', baseId: item.id, w: 300, d: 300, x: 50 },
          { id: 'high', baseId: item.id, w: 300, d: 300, x: 850 },
        ],
      },
      item.id,
      0,
    );
    expect(res.issues).toEqual([]);
    const [a, b] = res.ids!;
    const wb = (res.project.items[1].design.product.params as CabinetParams).width;
    expect(res.project.sinks).toEqual([
      { id: 'low', baseId: b, w: 300, d: 300, x: 50 },
      { id: 'high', baseId: a, w: 300, d: 300, x: 850 - wb },
    ]);
  });
});

describe('split refusals', () => {
  type Built = ReturnType<typeof threeParts>;
  const cases: [string, 'x' | 'y', RegExp, (b: Built) => void][] = [
    ['a kit', 'x', /kit/, (b) => (b.item.design.catalog = { kit: { allow: [] } } as never)],
    ['owned parts', 'x', /marked as owned/, (b) => (b.item.design.ownedParts = { x: 1 })],
    ['shopping products', 'x', /shopping list/, (b) => (b.item.design.sellerItems = [{} as never])],
    [
      'a board on the cut divider',
      'x',
      /divider at the cut/,
      (b) => (b.item.design.partMaterials = { [`${b.root.id}/divider/0`]: 'm' }),
    ],
    ['a bound width', 'x', /remove its binding/, (b) => (b.item.design.bindings = [bind('width')])],
    [
      'a bound part next to the cut',
      'x',
      /remove its binding/,
      (b) => (b.item.design.bindings = [bind(`split:${b.root.id}:1`)]),
    ],
    ['a bound item size', 'x', /remove its binding/, (b) => (b.item.bindings = [bind('width')])],
    [
      'a shared side',
      'x',
      /shares a side/,
      (b) => (b.project.sharedSides = [{ id: 's', itemIds: [b.item.id, 'o'] }]),
    ],
    [
      'a sink over the cut',
      'x',
      /cut-out cannot keep its place/,
      (b) => (b.project.sinks = [{ id: 's', baseId: b.item.id, w: 600, d: 300, x: 100 }]),
    ],
    [
      'a sink at a fixed shelf',
      'y',
      /remove it first to split at a fixed shelf/,
      (b) => (b.project.sinks = [{ id: 's', baseId: b.item.id, w: 300, d: 300 }]),
    ],
    [
      'a common panel at a fixed shelf',
      'y',
      /remove it first to split at a fixed shelf/,
      (b) => (b.project.common = [{ id: 'c', kind: 'top', itemIds: [b.item.id, 'o'] }]),
    ],
  ];
  it.each(cases)('refuses %s and changes nothing', (_name, axis, issue, set) => {
    const b = threeParts(axis);
    set(b);
    const before = structuredClone(b.project);
    const res = splitItem(b.project, b.item.id, 0);
    expect(res.ids).toBeNull();
    expect(res.issues.join(' ')).toMatch(issue);
    expect(res.project).toEqual(before);
  });
});

describe('merge refusals', () => {
  const twins = () => {
    const p = newProject('Run');
    const one = { ...p, items: [makeItem(p, base())] };
    return duplicateItem(one, one.items[0].id)!.project;
  };
  const merge = (p: Project) => mergeItems(p, p.items[0].id, p.items[1].id);

  it('a kit is not merged', () => {
    const p = twins();
    p.items[1].design.catalog = { kit: { allow: [] } } as never;
    const res = merge(p);
    expect(res.mergedId).toBeNull();
    expect(res.issues.join(' ')).toMatch(/kit/);
  });

  it('differing assembly steps are refused, equal ones are kept', () => {
    const p = twins();
    const steps = [{ id: 's1' }] as never;
    p.items[0].design.assembly = steps;
    const res = merge(p);
    expect(res.mergedId).toBeNull();
    expect(res.issues.join(' ')).toMatch(/assembly steps differ/);
    p.items[1].design.assembly = structuredClone(steps);
    expect(merge(p).project.items[0].design.assembly).toEqual(steps);
  });
});
