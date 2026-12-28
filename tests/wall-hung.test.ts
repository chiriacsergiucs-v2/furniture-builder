// ADR-318: wall-hung pieces on a rail, backs set in by the project's rail gap (project schemaVersion 25).
import { describe, expect, it } from 'vitest';
import { DEFAULT_MOUNT_HEIGHT, templates } from '@furniture-builder/core/design';
import {
  makeItem,
  newProject,
  PROJECT_SCHEMA,
  PROJECT_SCHEMAS,
  RAIL_GAP_SINCE,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import { follows, followProject, setProjectSetting } from '@furniture-builder/core/projectSettings';
import { buildModel } from '@furniture-builder/core/build';
import { setWallHung, withFloorStanding, withWallHung } from '@furniture-builder/core/wallHung';
import { pieceRailGap, RAIL_GAP_DEFAULT } from '@furniture-builder/core/railGap';
import type { Design } from '@furniture-builder/core/types';

const make = (id: string) => templates.find((x) => x.id === id)!.create();

function kitchen(): Project {
  let p = newProject('Wall');
  for (const id of ['base-door', 'corner-blind', 'desk-gables'])
    p = { ...p, items: [...p.items, makeItem(p, make(id))] };
  return p;
}

const params = (d: Design) => {
  const pr = d.product;
  if (pr.kind !== 'cabinet' && pr.kind !== 'corner') throw new Error('not a carcass');
  return pr.params;
};

describe('wall-hung pieces on a rail (ADR-318)', () => {
  it('withWallHung sets mount, inset back and gap; floor standing keeps the back', () => {
    const d = make('base-door');
    const hung = withWallHung(d, 20);
    expect(params(hung)).toMatchObject({
      mount: 'wall',
      back: 'inset',
      backInset: 20,
      mountHeight: DEFAULT_MOUNT_HEIGHT,
    });
    expect(params(d).mount ?? 'floor').toBe('floor'); // input unchanged
    expect(withWallHung(hung, 20)).toBe(hung);
    const floor = withFloorStanding(hung);
    expect(params(floor)).toMatchObject({ mount: 'floor', back: 'inset', backInset: 20 });
    expect(withFloorStanding(floor)).toBe(floor);
    // The hung cabinet builds with its back at the gap and no error.
    const m = buildModel(hung);
    const back = m.panels.find((x) => x.role === 'back')!;
    expect(back.box.z).toBe(20);
    expect(m.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
  });

  it('setWallHung marks cabinets and corners, skips other kinds, uses the project gap', () => {
    const p = kitchen();
    const ids = p.items.map((i) => i.id);
    const r = setWallHung(p, ids, true);
    expect(r.applied).toHaveLength(2);
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0]).toContain('cannot hang');
    for (const it of r.project.items.slice(0, 2))
      expect(params(it.design)).toMatchObject({
        mount: 'wall',
        back: 'inset',
        backInset: RAIL_GAP_DEFAULT,
      });
    expect(r.project.items[2]).toBe(p.items[2]);
    // Already hung: nothing applied, the project unchanged.
    const again = setWallHung(r.project, ids, true);
    expect(again.applied).toEqual([]);
    expect(again.project).toBe(r.project);
    // A project gap is used.
    const p30 = { ...p, settings: { railGap: 30 } };
    expect(params(setWallHung(p30, [ids[0]], true).project.items[0].design).backInset).toBe(30);
    expect(pieceRailGap(p30, ids[0])).toBe(30);
    expect(pieceRailGap(null, null)).toBe(RAIL_GAP_DEFAULT);
    // Standing them again keeps their backs.
    const down = setWallHung(r.project, ids, false);
    expect(down.applied).toHaveLength(2);
    expect(params(down.project.items[0].design)).toMatchObject({ mount: 'floor', backInset: 18 });
  });

  it('the project rail gap moves only the pieces that had the old gap; Follow project puts it back', () => {
    let p = setWallHung(kitchen(), [], true).project;
    const ids = p.items.map((i) => i.id);
    p = setWallHung(p, ids, true).project;
    // The second piece gets its own back inset.
    const own = p.items[1];
    p = {
      ...p,
      items: p.items.map((it) =>
        it.id === own.id
          ? {
              ...it,
              design: {
                ...it.design,
                product: {
                  ...it.design.product,
                  params: { ...params(it.design), backInset: 25 },
                } as Design['product'],
              },
            }
          : it,
      ),
    };
    expect(follows(p, p.items[0], 'railGap')).toBe('follows');
    expect(follows(p, p.items[1], 'railGap')).toBe('own');
    expect(follows(p, p.items[2], 'railGap')).toBe('n/a');
    const r = setProjectSetting(p, 'railGap', 22);
    expect(r.applied).toEqual([p.items[0].design.name]);
    expect(params(r.project.items[0].design).backInset).toBe(22);
    expect(params(r.project.items[1].design).backInset).toBe(25);
    const back = followProject(r.project, own.id, 'railGap');
    expect(params(back.items[1].design).backInset).toBe(22);
    // Without a project gap, Follow project puts the default back.
    const d = followProject(p, own.id, 'railGap');
    expect(params(d.items[1].design).backInset).toBe(RAIL_GAP_DEFAULT);
  });

  it('railGap validates from project schemaVersion 25; older files load; out of range is refused', () => {
    expect(PROJECT_SCHEMA).toBe(26);
    expect(RAIL_GAP_SINCE).toBe(25);
    for (const v of [1, 23, 24]) expect(PROJECT_SCHEMAS).toContain(v);
    const p = JSON.parse(JSON.stringify(kitchen())) as Project;
    expect(validateProject(p)).toEqual([]);
    expect(validateProject({ ...p, schemaVersion: 24 })).toEqual([]);
    const withGap = { ...p, settings: { railGap: 18 } };
    expect(validateProject(withGap)).toEqual([]);
    expect(validateProject({ ...withGap, schemaVersion: 24 })).toContain(
      'The rail gap needs project schemaVersion 25',
    );
    for (const bad of [-1, 101, 1.5, '18'])
      expect(validateProject({ ...p, settings: { railGap: bad } })).toContain(
        'Project rail gap must be 0 to 100 mm',
      );
  });
});
