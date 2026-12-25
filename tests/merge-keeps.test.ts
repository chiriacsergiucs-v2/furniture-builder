import { describe, expect, it } from 'vitest';
import { duplicateItem } from '../src/core/arrange';
import { templates } from '../src/core/design';
import { mergeItems } from '../src/core/merge';
import { makeItem, newProject, validateProject, type Project } from '../src/core/project';
import { repairTwoFaced } from '../src/core/twoFaced';
import type { CabinetParams, Space } from '../src/core/types';

const twins = (): Project => {
  const p = newProject('Run');
  const first = {
    ...p,
    items: [makeItem(p, templates.find((x) => x.id === 'base-door')!.create())],
  };
  return duplicateItem(first, first.items[0].id)!.project;
};
const ids = (s: Space): string[] => [s.id, ...(s.kind === 'split' ? s.children.flatMap(ids) : [])];
const interior = (p: Project) => (p.items[0].design.product.params as CabinetParams).interior;
const merge = (p: Project) => mergeItems(p, p.items[0].id, p.items[1].id);

describe('merge keeps what names the two pieces (audit P1-02, P1-37, P1-38)', () => {
  it('a duplicated piece merges into a project that still validates', () => {
    const res = merge(twins());
    expect(res.issues).toEqual([]);
    expect(validateProject(res.project)).toEqual([]);
    const all = ids(interior(res.project));
    expect(new Set(all).size).toBe(all.length);
  });

  it('a saved project with repeated space ids is repaired in memory, the same way each time', () => {
    const good = merge(twins()).project;
    const bad = structuredClone(good);
    const root = interior(bad) as Extract<Space, { kind: 'split' }>;
    root.children[1] = structuredClone(root.children[0]);
    const space = root.children[0].id;
    bad.items[0].design.partMaterials = {
      [`${space}/shelf/0`]: bad.items[0].design.materials[0].id,
    };
    expect(validateProject(bad)).not.toEqual([]);
    const fixed = repairTwoFaced(bad);
    expect(validateProject(fixed)).toEqual([]);
    expect(repairTwoFaced(bad)).toEqual(fixed);
    expect(Object.keys(fixed.items[0].design.partMaterials!)).toEqual([
      `${space}/shelf/0`,
      `${space}-d2/shelf/0`,
    ]);
  });

  it('renames sinks and groups to the merged piece; a right sink keeps its place', () => {
    const p = twins();
    const [a, b] = p.items.map((i) => i.id);
    const other = {
      ...structuredClone(p.items[0]),
      id: 'other',
      position: { x: 5000, y: 0, z: 0 },
    };
    const res = merge({
      ...p,
      items: [...p.items, other],
      sinks: [{ id: 's', baseId: b, w: 400, d: 400 }],
      groups: [{ id: 'g', name: 'G', itemIds: [a, 'other'] }],
    });
    expect(res.issues).toEqual([]);
    expect(res.project.sinks).toEqual([{ id: 's', baseId: res.mergedId, w: 400, d: 400, x: 700 }]);
    expect(res.project.groups![0].itemIds).toEqual([res.mergedId, 'other']);
    expect(validateProject(res.project)).toEqual([]);
  });
});
