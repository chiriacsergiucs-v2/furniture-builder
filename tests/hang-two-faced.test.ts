// N570: a piece Open both sides (ADR-292) has no back, so it cannot hang on a wall rail (ADR-318), and work saved while
// it could still opens.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { templates, validateDesign } from '@furniture-builder/core/design';
import {
  makeItem,
  newProject,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import { makeVersion } from '@furniture-builder/core/projectVersion';
import { planRestore } from '@furniture-builder/core/backup';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { CabinetParams, Design } from '@furniture-builder/core/types';
import { setWallHung } from '@furniture-builder/core/wallHung';
import {
  copyDesign,
  copyProject,
  db,
  listDesigns,
  listProjects,
  listProjectVersions,
  loadDesign,
  loadProject,
} from '../src/persist/db';
import { useDesign } from '../src/store/designStore';

const cabinet = (patch: Partial<CabinetParams>): Design => {
  const d = templates.find((x) => x.id === 'base-door')!.create();
  if (d.product.kind !== 'cabinet') throw new Error('not a cabinet');
  return { ...d, product: { ...d.product, params: { ...d.product.params, ...patch } } };
};
const divider = () => cabinet({ back: 'none', twoFaced: true });
/** What Hang on wall rail wrote before the fix: a back beside Open both sides. */
const broken = () => cabinet({ back: 'inset', backInset: 18, mount: 'wall', twoFaced: true });
const projectOf = (...ds: Design[]): Project => {
  let p = newProject('Hang');
  for (const d of ds) p = { ...p, items: [...p.items, makeItem(p, d)] };
  return p;
};
const paramsOf = (d: Design) => (d.product.kind === 'cabinet' ? d.product.params : null)!;

afterEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('hanging a piece Open both sides', () => {
  it('Hang on wall rail skips it with a reason and hangs the others; the project stays valid', () => {
    const p = projectOf(divider(), cabinet({}));
    const r = setWallHung(
      p,
      p.items.map((i) => i.id),
      true,
    );
    expect(validateProject(r.project)).toEqual([]);
    expect(r.applied).toHaveLength(1);
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0]).toContain('is open on both sides');
    expect(r.project.items[0]).toBe(p.items[0]);
  });

  it('a piece locked in a kit is skipped, hanging and standing', () => {
    const kit = (d: Design): Design => ({
      ...d,
      catalog: { ...d.catalog, kit: { allow: ['size'] } } as Design['catalog'],
    });
    for (const [d, on] of [
      [kit(cabinet({})), true],
      [kit(cabinet({ mount: 'wall', back: 'inset' })), false],
    ] as const) {
      const p = projectOf(d);
      const r = setWallHung(p, [p.items[0].id], on);
      expect(r.project).toBe(p);
      expect(r.skipped[0]).toContain('Locked in a kit');
    }
  });

  it('the Inspector edit is refused with a notice, and the design stays valid', () => {
    const d = divider();
    useDesign.getState().load(d);
    const before = useDesign.getState().design;
    useDesign.getState().updateCabinet({ mount: 'wall', back: 'inset', backInset: 18 });
    expect(useDesign.getState().design).toBe(before);
    expect(useDesign.getState().notice).toContain('is open on both sides');
    // Another back first, as the notice says, and it hangs.
    useDesign.getState().updateCabinet({ back: 'applied', twoFaced: undefined });
    useDesign.getState().updateCabinet({ mount: 'wall', back: 'inset', backInset: 18 });
    expect(validateDesign(useDesign.getState().design)).toEqual([]);
    expect(paramsOf(useDesign.getState().design).mount).toBe('wall');
  });
});

describe('work already saved that way', () => {
  it('designs, projects and versions load with the back kept; reading leaves the rows as they are', async () => {
    const d = broken();
    const p = projectOf(broken(), cabinet({}));
    const v = makeVersion(p, 'manual');
    expect(validateDesign(d)).not.toEqual([]);
    const rowD = { id: d.id, name: d.name, updatedAt: d.updatedAt, design: d };
    const rowP = { id: p.id, name: p.name, updatedAt: p.updatedAt, project: p };
    await db.designs.put(rowD);
    await db.projects.put(rowP);
    await db.projectVersions.add(v);

    const got = (await loadDesign(d.id))!;
    const { twoFaced: _gone, ...rest } = paramsOf(d);
    void _gone;
    expect(paramsOf(got)).toEqual(rest);
    const project = (await loadProject(p.id))!;
    expect(validateProject(project)).toEqual([]);
    expect(project.items).toHaveLength(2);
    expect(project.items[1]).toEqual(p.items[1]);
    expect((await listDesigns())[0].design).toBeDefined();
    expect((await listProjects())[0].project).toBeDefined();
    expect(await listProjectVersions(p.id)).toHaveLength(1);

    expect(await db.designs.get(d.id)).toEqual(rowD);
    expect(await db.projects.get(p.id)).toEqual(rowP);
    expect((await copyDesign(d.id, 'Copy')).ok).toBe(true);
    expect((await copyProject(p.id, 'Copy')).ok).toBe(true);
  });

  it('a backup of it restores', () => {
    const p = projectOf(broken());
    const plan = planRestore([{ path: 'projects/a.json', text: JSON.stringify(p) }], {
      ids: { designs: new Set(), projects: new Set(), templates: new Set() },
      designs: [],
      projects: [],
      templates: [],
      keys: {},
    });
    expect(plan.skipped).toEqual([]);
    expect(plan.actions).toHaveLength(1);
  });

  it('a valid document, and one the app cannot read, come back as the same object', () => {
    for (const x of [
      divider(),
      projectOf(divider()),
      null,
      3,
      { items: [null, 1] },
      { product: 1 },
    ])
      expect(repairTwoFaced(x)).toBe(x);
  });
});
