import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { movedOutlines } from '@furniture-builder/core/moveOutlines';
import { newProject, type Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { makeItem } from '@furniture-builder/core/projectPlace';
import { groupItems } from '@furniture-builder/core/selection';

const two = (): Project => {
  let p = newProject('p');
  for (let i = 0; i < 2; i++)
    p = { ...p, items: [...p.items, makeItem(p, templates[0]!.create())] };
  return p;
};
const outlines = (p: Project, leads: string[]) =>
  movedOutlines(p, buildProjectModel(p).pieces, leads, 100, 50);

describe('movedOutlines', () => {
  it('outlines the grabbed piece alone when nothing comes along', () => {
    const p = two();
    const [first] = outlines(p, [p.items[0]!.id]);
    const was = buildProjectModel(p).pieces[0]!.footprint;
    expect(outlines(p, [p.items[0]!.id])).toHaveLength(1);
    expect(first).toEqual(was.map(([x, z]) => [x + 100, z + 50]));
  });

  it('outlines every chosen piece and every grouped piece', () => {
    const p = two();
    const ids = p.items.map((i) => i.id);
    expect(outlines(p, ids)).toHaveLength(2);
    expect(outlines(groupItems(p, ids).project, [ids[0]!])).toHaveLength(2);
  });
});
