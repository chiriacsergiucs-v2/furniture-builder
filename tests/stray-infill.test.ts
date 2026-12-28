// N573: a closed panel (infill, ADR-293) belongs to an empty space only. Replace carried it onto drawers, and Hang on
// wall rail or a back then left a project that could not be read again.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { catalogFamilies, insertVariant } from '@furniture-builder/core/catalog';
import { SCHEMA_VERSION, templates, validateDesign } from '@furniture-builder/core/design';
import { fitToBack, withoutStrayInfill } from '@furniture-builder/core/infill';
import { carryEdits } from '@furniture-builder/core/ownEdits';
import {
  makeItem,
  newProject,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { CabinetParams, Design, Space } from '@furniture-builder/core/types';
import { setWallHung } from '@furniture-builder/core/wallHung';
import { db, loadDesign, loadProject, saveProject } from '../src/persist/db';
import { CATALOG } from '../src/store/assistantActions';
import { useDesign } from '../src/store/designStore';

const taken = (familyId: string, variantId: string): Design => {
  const family = catalogFamilies.find((f) => f.id === familyId)!;
  return insertVariant(
    family,
    family.variants.find((v) => v.id === variantId)!,
    '2026-12-23T00:00:00.000Z',
  )!;
};
const cabinet = (interior: object, patch: Partial<CabinetParams> = {}): Design => {
  const d = templates.find((x) => x.id === 'base-door')!.create();
  if (d.product.kind !== 'cabinet') throw new Error('not a cabinet');
  const params = {
    ...d.product.params,
    back: 'none' as const,
    ...patch,
    interior: interior as Space,
  };
  return { ...d, schemaVersion: SCHEMA_VERSION, product: { ...d.product, params } };
};
const interiorOf = (d: Design) => (d.product.kind === 'cabinet' ? d.product.params.interior : null);
const drawers = { id: 'a', kind: 'drawers', count: 3 };
const st = () => useDesign.getState();

/** The first empty space of a tree. */
const emptyIn = (s: Space): Space | undefined =>
  s.kind === 'empty' ? s : s.kind === 'split' ? s.children.map(emptyIn).find(Boolean) : undefined;

afterEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('a closed panel on the rear and Replace', () => {
  it('is not carried onto drawers; hung on a wall rail, the project saves and loads', async () => {
    const oven = taken('appliance-base', 'oven-plinth');
    if (oven.product.kind !== 'cabinet') throw new Error('not a cabinet');
    const cell = emptyIn(oven.product.params.interior)!;
    let p: Project = newProject('Kitchen');
    p = { ...p, items: [makeItem(p, oven)] };
    const id = p.items[0].id;
    st().openProject(p);
    st().editItem(id);
    st().updateSpace(cell.id, () => ({ id: cell.id, kind: 'empty', infill: 'rear' }));
    expect(JSON.stringify(st().design.product)).toContain('"infill":"rear"');
    st().backToProject();
    st().replaceItem(id, taken('sink-base', 'sink-waste'));
    const replaced = st().project!;
    expect(JSON.stringify(replaced.items[0].design.product)).not.toContain('"infill"');
    const hung = setWallHung(replaced, [id], true);
    expect(hung.applied).toHaveLength(1);
    expect(validateProject(hung.project)).toEqual([]);
    await saveProject(hung.project);
    expect((await loadProject(p.id))?.items).toHaveLength(1);
  });

  it('follows the kind of the space it lands on, whatever the order of the edits', () => {
    const onto = (target: object, edits: Record<string, unknown>) =>
      interiorOf(carryEdits(cabinet(target), edits, {}, false).design);
    const empty = { id: 'a', kind: 'empty' };
    expect(onto(drawers, { 'interior.infill': 'rear' })).toEqual(drawers);
    expect(onto(drawers, { 'interior.infill': 'rear', 'interior.kind': 'empty' })).toMatchObject({
      kind: 'empty',
      infill: 'rear',
    });
    expect(onto({ ...empty, infill: 'front' }, { 'interior.kind': 'drawers' })).toEqual({
      id: 'a',
      kind: 'drawers',
    });
    expect(onto(empty, { 'interior.infill': 'rear' })).toEqual({ ...empty, infill: 'rear' });
  });
});

describe('a space given other contents', () => {
  it('is no longer a closed cell (assistant updateSpace)', () => {
    st().load(cabinet({ id: 'a', kind: 'empty', infill: 'rear' }));
    CATALOG.updateSpace.run!(st(), { id: 'a', patch: { kind: 'shelves', count: 1 } });
    expect(interiorOf(st().design)).toEqual({ id: 'a', kind: 'shelves', count: 1 });
    st().updateCabinet({ back: 'applied' });
    expect(validateDesign(st().design)).toEqual([]);
  });

  it('a back clears an infill from every kind of space', () => {
    const d = cabinet({ ...drawers, infill: 'both' }, { back: 'inset' });
    const fitted = { ...d, product: fitToBack(d.product) };
    expect(interiorOf(fitted)).toEqual(drawers);
    expect(validateDesign(fitted)).toEqual([]);
  });
});

describe('work already saved that way', () => {
  it('loads without the stray infill; the stored rows stay as they are', async () => {
    const d = cabinet({ ...drawers, infill: 'rear' }, { back: 'inset', mount: 'wall' });
    expect(validateDesign(d)).not.toEqual([]);
    let p: Project = newProject('Hung');
    p = { ...p, items: [makeItem(p, d)] };
    const rowD = { id: d.id, name: d.name, updatedAt: d.updatedAt, design: d };
    const rowP = { id: p.id, name: p.name, updatedAt: p.updatedAt, project: p };
    await db.designs.put(rowD);
    await db.projects.put(rowP);
    expect(interiorOf((await loadDesign(d.id))!)).toEqual(drawers);
    expect(interiorOf((await loadProject(p.id))!.items[0].design)).toEqual(drawers);
    expect(await db.designs.get(d.id)).toEqual(rowD);
    expect(await db.projects.get(p.id)).toEqual(rowP);
  });

  it('a closed cell, and a value that is no design, come back as the same object', () => {
    const closed = cabinet({ id: 'a', kind: 'empty', infill: 'rear' });
    for (const x of [closed, null, 3, 'x', [null, 1], { product: 1 }]) {
      expect(repairTwoFaced(x)).toBe(x);
      expect(withoutStrayInfill(x)).toBe(x);
    }
  });
});
