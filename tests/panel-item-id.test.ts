import { describe, expect, it } from 'vitest';
import { buildModel } from '../src/core/build';
import { templates, upgradeDesign } from '../src/core/design';
import { itemOf, makeItem, newProject, placeItem, validateProject } from '../src/core/project';

// MU-11 (architecture audit 2026-12-04, AUD-013): the composite panel id that `placeItem` writes and the 3D view takes
// apart. Written before `itemOf` existed, against the expression the five viewer sites used (`nodeId.split(':')[0]`),
// and passing unchanged on it; it records what the code does, including for an item id that contains the separator.

const design = () => templates.find((x) => x.id === 'desk-pedestal')!.create();
const item = (id?: string) => {
  const made = makeItem(newProject(), design());
  return id === undefined ? made : { ...made, id };
};

describe('the placed panel id (AUD-013)', () => {
  it('placeItem gives every panel the item id, the separator, then the id and node id of the built panel', () => {
    const it0 = item();
    const built = buildModel(upgradeDesign(it0.design)).panels;
    const placed = placeItem(it0).panels;
    expect(placed.length).toBeGreaterThan(0);
    expect(placed.map((p) => p.id)).toEqual(built.map((p) => `${it0.id}:${p.id}`));
    expect(placed.map((p) => p.nodeId)).toEqual(built.map((p) => `${it0.id}:${p.nodeId}`));
  });

  it('round trip: the item of every placed panel is the item that was placed', () => {
    const it0 = item();
    expect(it0.id).not.toContain(':');
    for (const p of placeItem(it0).panels) expect(itemOf(p.nodeId)).toBe(it0.id);
  });

  it('a node id with no separator (a piece open by itself) is returned whole', () => {
    for (const p of buildModel(design()).panels.filter((x) => !x.nodeId.includes(':')))
      expect(itemOf(p.nodeId)).toBe(p.nodeId);
    expect(itemOf('root')).toBe('root');
    expect(itemOf('')).toBe('');
  });

  it("recorded, not changed: an imported item id that contains the separator is accepted, and its panels' item is the part before the first separator, not the item id", () => {
    const odd = item('imported:piece:1');
    const project = { ...newProject('Odd id'), items: [odd] };
    expect(validateProject(project)).toEqual([]);
    const placed = placeItem(odd).panels;
    expect(placed.every((p) => p.nodeId.startsWith('imported:piece:1:'))).toBe(true);
    expect(new Set(placed.map((p) => itemOf(p.nodeId)))).toEqual(new Set(['imported']));
  });
});
