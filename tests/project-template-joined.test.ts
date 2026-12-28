// ADR-323: project templates keep hobs, common tops and bottoms, shared sides, worktop joints, project settings and a
// saw kerf other than the default.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { insertTemplate } from '@furniture-builder/core/insertTemplate';
import {
  buildProjectModel,
  makeItem,
  newProject,
  pictureHolders,
  planRuns,
  runPartKey,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import {
  projectFromTemplate,
  templateFromProject,
  validateProjectTemplate,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { backupZip, restoreFromZip } from '../src/persist/backup';
import {
  db,
  deleteImages,
  listProjectTemplates,
  loadImage,
  saveImage,
  saveProjectTemplate,
} from '../src/persist/db';
import { projectTemplateFile, readProjectTemplateFile } from '../src/persist/projectTemplateFile';
import { useDesign } from '../src/store/designStore';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
const st = () => useDesign.getState();
const NEW_FIELDS = [
  'hobs',
  'common',
  'sharedSides',
  'worktopJoints',
  'settings',
  'cutting',
] as const;

/** An L of base units, two along the back wall and two along the left one, with the run parts Suggest makes. */
function lKitchen(): Project {
  let p: Project = newProject('L kitchen');
  for (let i = 0; i < 2; i++) p = { ...p, items: [...p.items, makeItem(p, t('base-door'))] };
  for (let i = 0; i < 2; i++) {
    const it = makeItem(p, t('base-door'));
    p = {
      ...p,
      items: [...p.items, { ...it, rotationY: 90, position: { x: 0, y: 0, z: 578 + i * 600 } }],
    };
  }
  return { ...p, runParts: planRuns(p, { sides: true }).parts };
}

/** The L with a hob, a common top, shared sides and a mitred worktop joint. */
function full(): Project {
  const p = lKitchen();
  const tops = p.runParts!.filter((r) => r.kind === 'worktop');
  const [a, b] = p.items.map((i) => i.id);
  return {
    ...p,
    hobs: [{ id: 'hob1', baseId: a, w: 560, d: 490, x: 20, z: 40 }],
    common: [{ id: 'cm1', kind: 'top', itemIds: [a, b] }],
    sharedSides: [{ id: 'sh1', itemIds: [a, b] }],
    worktopJoints: [
      {
        id: 'j1',
        a: runPartKey(tops.find((r) => r.grainAxis === 'x')!),
        b: runPartKey(tops.find((r) => r.grainAxis === 'z')!),
        kind: 'mitre',
      },
    ],
  };
}

const settings = { plinthHeight: 120, railGap: 20 };

const cornerErrors = (p: Project) =>
  buildProjectModel(p).diagnostics.filter((d) => d.code === 'worktop-corner-joint');

/** The four lists of `p` are over its own pieces from `ids`, with ids that are not the source's. */
function expectJoined(p: Project, ids: string[], at = 0) {
  expect(p.hobs![at]).toEqual({
    id: expect.any(String),
    baseId: ids[0],
    w: 560,
    d: 490,
    x: 20,
    z: 40,
  });
  expect(p.common![at]).toEqual({ id: expect.any(String), kind: 'top', itemIds: ids.slice(0, 2) });
  expect(p.sharedSides![at]).toEqual({ id: expect.any(String), itemIds: ids.slice(0, 2) });
  const joint = p.worktopJoints![at];
  const keys = p.runParts!.map(runPartKey);
  expect(keys).toContain(joint.a);
  expect(keys).toContain(joint.b);
  expect(p.hobs![at].id).not.toBe('hob1');
  expect(p.common![at].id).not.toBe('cm1');
  expect(p.sharedSides![at].id).not.toBe('sh1');
  expect(joint.id).not.toBe('j1');
}

describe('saving (ADR-323)', () => {
  it('the four lists make a valid version 5 template over template refs, without ids', () => {
    const src = full();
    const tpl = templateFromProject(src, 'Kitchen');
    expect(tpl.schemaVersion).toBe(5);
    expect(validateProjectTemplate(tpl)).toEqual([]);
    const [a, b] = tpl.items.map((i) => i.ref);
    expect(tpl.hobs).toEqual([{ baseId: a, w: 560, d: 490, x: 20, z: 40 }]);
    expect(tpl.common).toEqual([{ kind: 'top', itemIds: [a, b] }]);
    expect(tpl.sharedSides).toEqual([{ itemIds: [a, b] }]);
    expect(tpl.worktopJoints).toEqual([
      { a: src.worktopJoints![0].a, b: src.worktopJoints![0].b, kind: 'mitre' },
    ]);
    expect(tpl.settings).toBeUndefined();
    expect(tpl.cutting).toBeUndefined();
  });

  it('a kerf of 3 mm or project settings alone make version 5; a default kerf is not stored', () => {
    const p = lKitchen();
    const plain = templateFromProject({ ...p, cutting: { kerf: 4 }, settings: {} }, 'Plain');
    expect(plain.schemaVersion).toBeLessThan(5);
    for (const f of NEW_FIELDS) expect(plain[f]).toBeUndefined();
    expect(validateProjectTemplate(plain)).toEqual([]);
    const kerf = templateFromProject({ ...p, cutting: { kerf: 3 } }, 'Kerf');
    expect([kerf.schemaVersion, kerf.cutting]).toEqual([5, { kerf: 3 }]);
    const set = templateFromProject({ ...p, settings }, 'Settings');
    expect([set.schemaVersion, set.settings]).toEqual([5, settings]);
    expect(validateProjectTemplate(kerf)).toEqual([]);
    expect(validateProjectTemplate(set)).toEqual([]);
  });

  it('a value-set duplicate leaves the common top and shared sides', () => {
    const src = full();
    const dup = {
      ...structuredClone(src.items[1]),
      id: 'dup',
      set: { id: 's2', of: src.items[1].id },
    };
    const p: Project = {
      ...src,
      items: [...src.items, dup],
      common: [{ id: 'cm1', kind: 'top', itemIds: [...src.common![0].itemIds, 'dup'] }],
      sharedSides: [{ id: 'sh1', itemIds: [src.items[0].id, 'dup'] }],
    };
    const tpl = templateFromProject(p, 'Sets');
    expect(tpl.items.map((i) => i.ref)).not.toContain('dup');
    expect(tpl.common![0].itemIds).toEqual(src.common![0].itemIds);
    expect(tpl.sharedSides).toBeUndefined();
    expect(validateProjectTemplate(tpl)).toEqual([]);
  });
});

describe('validation (ADR-323, ADR-011)', () => {
  const tpl = () =>
    templateFromProject({ ...full(), settings, cutting: { kerf: 3 } }, 'Everything');

  it('versions 1 to 4 load unchanged', () => {
    const base = templateFromProject(newProjectWithOne(), 'Plain');
    for (const schemaVersion of [1, 2, 3, 4] as const) {
      const old: ProjectTemplate = { ...base, schemaVersion };
      const before = structuredClone(old);
      expect(validateProjectTemplate(old)).toEqual([]);
      expect(projectFromTemplate(old).items).toHaveLength(1);
      expect(old).toEqual(before);
    }
  });

  it.each(NEW_FIELDS)('%s below version 5 is an error', (field) => {
    const all = tpl();
    const only = { ...all, schemaVersion: 4 } as unknown as Record<string, unknown>;
    for (const f of NEW_FIELDS) if (f !== field) delete only[f];
    expect(only[field]).toBeDefined();
    expect(validateProjectTemplate(only).length).toBeGreaterThan(0);
    expect(validateProjectTemplate({ ...only, schemaVersion: 5 })).toEqual([]);
  });

  it('an unknown ref, a panel of one piece and a joint over an unknown piece are errors', () => {
    const good = tpl();
    const [a] = good.items.map((i) => i.ref);
    const bad: Partial<ProjectTemplate>[] = [
      { hobs: [{ ...good.hobs![0], baseId: 'nope' }] },
      { common: [{ kind: 'top', itemIds: [a, 'nope'] }] },
      { common: [{ kind: 'top', itemIds: [a] }] },
      { sharedSides: [{ itemIds: [a, 'nope'] }] },
      { sharedSides: [{ itemIds: [a] }] },
      { worktopJoints: [{ ...good.worktopJoints![0], a: 'worktop|nope' }] },
    ];
    for (const patch of bad)
      expect(validateProjectTemplate({ ...good, ...patch }), JSON.stringify(patch)).not.toEqual([]);
  });
});

function newProjectWithOne(): Project {
  const p = newProject('One');
  return { ...p, items: [makeItem(p, t('base-door'))] };
}

describe('a project from the template (ADR-323)', () => {
  it('has all four over the new pieces, the settings and the kerf, and validates', () => {
    const src: Project = { ...full(), settings, cutting: { kerf: 3 } };
    const tpl = templateFromProject(src, 'Kitchen');
    const p = projectFromTemplate(tpl);
    expect(validateProject(p)).toEqual([]);
    const ids = p.items.map((i) => i.id);
    expect(ids.some((id) => src.items.some((i) => i.id === id))).toBe(false);
    expectJoined(p, ids);
    expect(p.settings).toEqual(settings);
    expect(p.cutting).toEqual({ kerf: 3 });
  });

  it('the L kitchen keeps both worktops and its joint, also after the next edit', () => {
    const tpl = templateFromProject(full(), 'Kitchen');
    st().openProject(projectFromTemplate(tpl));
    const check = () => {
      const p = st().project!;
      const tops = p.runParts!.filter((r) => r.kind === 'worktop');
      expect(tops.map((r) => r.grainAxis).sort()).toEqual(['x', 'z']);
      expect(p.worktopJoints).toHaveLength(1);
      expect(cornerErrors(p)).toEqual([]);
    };
    check();
    st().setRunSettings({ scribe: 5 });
    check();
  });
});

describe('insert into an open project (ADR-323)', () => {
  /** A project with its own hob, common top, settings and kerf, its pieces far from where the block goes. */
  function target(auto: boolean): Project {
    let p = newProject('Target');
    for (let i = 0; i < 2; i++) p = { ...p, items: [...p.items, makeItem(p, t('base-door'))] };
    const [a, b] = p.items.map((i) => i.id);
    return {
      ...p,
      runSettings: { scribe: 0, auto },
      settings: { plinthHeight: 90 },
      cutting: { kerf: 5 },
      hobs: [{ id: 'own-hob', baseId: a, w: 500, d: 400 }],
      common: [{ id: 'own-common', kind: 'top', itemIds: [a, b] }],
    };
  }

  it.each([true, false])('adds all four beside its own (automatic refresh %s)', (auto) => {
    const tpl = templateFromProject({ ...full(), settings, cutting: { kerf: 3 } }, 'Kitchen');
    const own = target(auto);
    const res = insertTemplate(own, tpl, { x: 3000, z: 0 });
    const p = res.project;
    expect(validateProject(p)).toEqual([]);
    expect(p.hobs![0]).toEqual(own.hobs![0]);
    expect(p.common![0]).toEqual(own.common![0]);
    expect(p.hobs![1].baseId).toBe(res.ids[0]);
    expect(p.common![1].itemIds).toEqual(res.ids.slice(0, 2));
    expect(p.sharedSides).toEqual([{ id: expect.any(String), itemIds: res.ids.slice(0, 2) }]);
    expect(p.worktopJoints).toHaveLength(1);
    const keys = p.runParts!.map(runPartKey);
    expect(keys).toContain(p.worktopJoints![0].a);
    expect(keys).toContain(p.worktopJoints![0].b);
    expect(p.settings).toEqual({ plinthHeight: 90 });
    expect(p.cutting).toEqual({ kerf: 5 });
  });

  it.each([true, false])('the store adds them and one Undo removes them (refresh %s)', (auto) => {
    // A wardrobe has no worktop, so the inserted runs do not continue over the project's own piece.
    let own = newProject('Target');
    own = { ...own, items: [makeItem(own, t('wardrobe'))] };
    st().openProject({ ...own, runSettings: { scribe: 0, auto }, cutting: { kerf: 5 } });
    const before = structuredClone(st().project!);
    const ids = st().insertTemplate(templateFromProject(full(), 'Kitchen'));
    expect(ids).toHaveLength(4);
    const p = st().project!;
    expectJoined(p, ids);
    expect(cornerErrors(p)).toEqual([]);
    expect(p.cutting).toEqual({ kerf: 5 });
    st().undoProject();
    const back = st().project!;
    expect(back.items).toEqual(before.items);
    for (const f of ['hobs', 'common', 'sharedSides', 'worktopJoints', 'runParts'] as const)
      expect(back[f] ?? []).toEqual(before[f] ?? []);
  });
});

describe('template file, backup and restore (ADR-323)', () => {
  beforeEach(() => db.projectTemplates.clear());

  /** A project whose settings hold a board with a picture that no piece uses. */
  async function pictured(): Promise<Project> {
    await saveImage({
      id: 'img-set1',
      name: 'oak.jpg',
      type: 'image/jpeg',
      width: 2,
      height: 1,
      bytes: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]).buffer,
      createdAt: new Date().toISOString(),
    });
    const p = full();
    const body = {
      ...p.items[0].design.materials[0],
      id: 'settings-board',
      image: { id: 'img-set1', name: 'oak.jpg', tileLength: 1000, tileWidth: 500 },
    };
    return { ...p, settings: { ...settings, body }, cutting: { kerf: 3 } };
  }

  it('export and import keep every new field and the settings board picture', async () => {
    const tpl = templateFromProject(await pictured(), 'Kitchen');
    const file = JSON.parse(JSON.stringify(await projectTemplateFile(tpl)));
    expect(file.pictures.map((x: { id: string }) => x.id)).toEqual(['img-set1']);
    await deleteImages(['img-set1']);
    // Node has no picture decoder: the decode and re-encode stands in as a pass-through.
    const r = await readProjectTemplateFile(file, db, async (bytes, type) => ({
      ok: true,
      bytes,
      type,
      width: 2,
      height: 1,
      color: '#000000',
    }));
    if (!r.ok) throw new Error(r.error);
    expect(r.problems).toEqual([]);
    for (const f of NEW_FIELDS) expect(r.template[f], f).toEqual(tpl[f]);
    expect(await loadImage('img-set1')).toBeDefined();
  });

  it('a backup and restore keep every new field', async () => {
    const tpl = templateFromProject(await pictured(), 'Backed up');
    await saveProjectTemplate(tpl);
    const { blob } = await backupZip();
    const file = new File([await blob.arrayBuffer()], 'b.zip');
    await db.projectTemplates.clear();
    const plan = await restoreFromZip(file);
    expect(plan.skipped).toEqual([]);
    const [back] = await listProjectTemplates();
    expect(back.schemaVersion).toBe(5);
    for (const f of NEW_FIELDS) expect(back[f], f).toEqual(tpl[f]);
  });
});

describe('pictureHolders (ADR-323)', () => {
  it.each(['body', 'front', 'back'] as const)('includes the settings %s board', (role) => {
    const p = lKitchen();
    const board = {
      ...p.items[0].design.materials[0],
      image: { id: `img-${role}`, name: 'oak.jpg', tileLength: 1000, tileWidth: 500 },
    };
    const ids = pictureHolders({ ...p, settings: { [role]: board } }).flatMap((h) =>
      h.materials.flatMap((m) => (m.image ? [m.image.id] : [])),
    );
    expect(ids).toEqual([`img-${role}`]);
  });
});
