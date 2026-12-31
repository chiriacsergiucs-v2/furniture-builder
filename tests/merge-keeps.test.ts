import { describe, expect, it } from 'vitest';
import { duplicateItem } from '@furniture-builder/core/arrange';
import { buildModel } from '@furniture-builder/core/build';
import { HARDWARE_TO_CHOOSE_MAX, templates } from '@furniture-builder/core/design';
import { mergeCandidates, mergeItems } from '@furniture-builder/core/merge';
import {
  makeItem,
  newProject,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import {
  projectFromTemplate,
  templateFromProject,
  validateProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import type { Room } from '@furniture-builder/core/room';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { CabinetParams, Space } from '@furniture-builder/core/types';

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

  it('carries matching choices and refuses the ones it cannot keep', () => {
    const p = twins();
    const board = p.items[0].design.materials[0].id;
    for (const i of p.items) i.design.roleMaterials = { shelf: board };
    expect(merge(p).project.items[0].design.roleMaterials).toEqual({ shelf: board });

    p.items[1].design.roleMaterials = undefined;
    expect(mergeCandidates(p, p.items[0].id)[0].issues).not.toEqual([]);
    p.items[1].design.roleMaterials = { shelf: board };

    // The left piece's right side becomes the divider.
    const prod = p.items[0].design.product.id;
    p.items[0].design.partMaterials = { [`${prod}/side/1`]: board };
    expect(merge(p).mergedId).toBeNull();
    p.items[0].design.partMaterials = { [`${prod}/side/0`]: board };
    const merged = merge(p).project.items[0].design;
    expect(merged.partMaterials).toEqual({ [`${merged.product.id}/side/0`]: board });
  });
});

describe('merge and set copies, datasheet hardware (ADR-167, ADR-243)', () => {
  it('refuses a set copy on either side and leaves the project as it was', () => {
    for (const copy of [0, 1]) {
      const p = twins();
      p.items[copy].set = { id: 'set-2', of: p.items[1 - copy].id };
      const res = merge(p);
      expect(res.mergedId).toBeNull();
      expect(res.issues).toContain('One of them is a set copy; merge the set-1 piece instead.');
      expect(res.project).toBe(p);
    }
  });

  it('keeps what is still to be chosen for both pieces, each line once', () => {
    const p = twins();
    p.items[0].design.catalog = { hardwareToChoose: 'Lift fitting' };
    p.items[1].design.catalog = { hardwareToChoose: 'Corner fitting' };
    const merged = merge(p).project.items[0].design;
    expect(merged.catalog?.hardwareToChoose).toBe('Lift fitting\nCorner fitting');
    const said = buildModel(merged).diagnostics.filter((d) => d.code === 'hardware-to-choose');
    expect(said).toHaveLength(1);
    expect(said[0].message).toContain('Lift fitting; Corner fitting');

    p.items[1].design.catalog = { hardwareToChoose: 'Lift fitting' };
    expect(merge(p).project.items[0].design.catalog?.hardwareToChoose).toBe('Lift fitting');
  });
});

describe('merge and the hardware-to-choose limit', () => {
  const notes = (left: number, right: number) => {
    const p = twins();
    p.items[0].design.catalog = { hardwareToChoose: 'a'.repeat(left) };
    p.items[1].design.catalog = { hardwareToChoose: 'b'.repeat(right) };
    return p;
  };

  it('merges at the limit, the line break included, into a project that validates', () => {
    const res = merge(notes(150, HARDWARE_TO_CHOOSE_MAX - 151));
    expect(res.issues).toEqual([]);
    expect(res.project.items[0].design.catalog?.hardwareToChoose).toHaveLength(
      HARDWARE_TO_CHOOSE_MAX,
    );
    expect(validateProject(res.project)).toEqual([]);
  });

  it('refuses one character over and leaves the project as it was', () => {
    const p = notes(150, HARDWARE_TO_CHOOSE_MAX - 150);
    expect(validateProject(p)).toEqual([]);
    const res = merge(p);
    expect(res.mergedId).toBeNull();
    expect(res.project).toBe(p);
    expect(res.issues).toEqual([
      'Together their hardware-to-choose notes are longer than 300 characters; shorten or clear one first.',
    ]);
  });
});

describe('project template with a painted wall (audit P1-03)', () => {
  it('makes a project that validates, so the template is usable', () => {
    const p = twins();
    const room: Room = {
      height: 2500,
      outline: [
        [0, 0],
        [4000, 0],
        [4000, 3000],
        [0, 3000],
      ],
      features: [],
      walls: [{ wall: 0, colour: '#aabbcc' }],
    };
    const tpl = templateFromProject({ ...p, room }, 'Painted', { includeRoom: true });
    expect(validateProjectTemplate(tpl)).toEqual([]);
    expect(validateProject(projectFromTemplate(tpl))).toEqual([]);
  });
});
