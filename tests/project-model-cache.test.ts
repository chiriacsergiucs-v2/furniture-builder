// A project model built through repeated store edits equals one built from scratch. Public behaviour only: the
// store's current `projectModel` (and the cut list and hardware derived from it) against `buildProjectModel` of a deep
// clone, whose new object identities defeat any identity-keyed reuse of earlier piece results.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import {
  buildProjectModel,
  makeItem,
  newProject,
  projectCutlist,
  projectHardware,
  type Project,
  type ProjectItem,
} from '@furniture-builder/core/project';
import type { CabinetParams } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';
import { addVariable, setBinding } from '@furniture-builder/core/variables';
import { withCab } from './helpers/cabinet';

const IDS = ['base-door', 'wall-cabinet', 'chest', 'bookcase', 'sideboard', 'wardrobe'];
const tpl = (id: string) => templates.find((x) => x.id === id)!.create();
const st = () => useDesign.getState();
const cabOf = (i: ProjectItem) => i.design.product.params as CabinetParams;

/** `n` pieces of six kinds, each placed beside the last. */
function projectOf(n: number, kinds = IDS): Project {
  let p = newProject('Cache');
  for (let i = 0; i < n; i++)
    p = { ...p, items: [...p.items, makeItem(p, tpl(kinds[i % kinds.length]))] };
  return p;
}

/** `n` base units side by side on the floor (suitable for common tops, shared sides, plinths). */
const bases = (n: number) => projectOf(n, ['base-door']);

const item = (n: number) => st().project!.items[n];
const widen = (n: number, by: number) => {
  const it = item(n);
  st().updateItem(it.id, { design: withCab(it.design, { width: cabOf(it).width + by }) });
};
const nudge = (n: number, dx: number) => {
  const it = item(n);
  st().updateItem(it.id, { position: { ...it.position, x: it.position.x + dx } });
};

/** What a model shows, as plain data: everything a view or print reads from it. */
function shown(project: Project, pm: ReturnType<typeof buildProjectModel>) {
  return {
    panels: pm.model.panels,
    hardware: pm.model.hardware,
    bounds: pm.model.bounds,
    piecePanels: pm.piecePanels,
    piecePanelsOfPieces: pm.pieces.map((pc) => pc.panels),
    pieceBounds: pm.pieces.map((pc) => pc.bounds),
    pieceHardware: pm.pieces.map((pc) => pc.model.hardware),
    materials: pm.materials,
    diagnostics: pm.diagnostics.map((d) => [d.code, d.message, d.nodeId]),
    blocked: pm.blocked,
    zones: pm.zones,
    extent: pm.extent,
    rows: projectCutlist(project, pm),
    projectHardware: projectHardware(project, pm),
  };
}

/** The store's model and everything derived from it equal a from-scratch build of a deep clone of its project. */
function expectFresh() {
  const { project, projectModel } = st();
  expect(project).toBeTruthy();
  expect(projectModel).toBeTruthy();
  const clone = structuredClone(project!);
  const fresh = buildProjectModel(clone);
  expect(shown(project!, projectModel!)).toEqual(shown(clone, fresh));
  expect(projectModel!.model.panels.length).toBeGreaterThan(0);
}

beforeEach(() => {
  st().setLinkAll(false);
});

describe('project model through repeated edits equals a fresh build', () => {
  it('1. edit one width, undo, redo', () => {
    st().openProject(projectOf(24));
    expectFresh();
    const before = st().project!;
    widen(3, 40);
    expect(cabOf(item(3)).width).toBe(cabOf(before.items[3]).width + 40);
    expectFresh();
    st().undoProject();
    expect(st().project!.items[3].design).toEqual(before.items[3].design);
    expectFresh();
    st().redoProject();
    expect(cabOf(item(3)).width).toBe(cabOf(before.items[3]).width + 40);
    expectFresh();
  });

  it('2. edit one piece, another, then the first again', () => {
    st().openProject(projectOf(24));
    widen(2, 30);
    expectFresh();
    widen(11, 20);
    expectFresh();
    widen(2, -10);
    expectFresh();
    nudge(11, 15);
    expectFresh();
    nudge(2, -15);
    expectFresh();
  });

  it('3. a room change and a project variable binding reach every affected piece', () => {
    st().openProject(projectOf(12));
    const room = (w: number, h: number) => ({
      height: h,
      outline: [
        [0, 0],
        [w, 0],
        [w, 3000],
        [0, 3000],
      ] as [number, number][],
      features: [],
    });
    st().setRoom(room(9000, 2600));
    expectFresh();
    st().setRoom(room(9000, 2400));
    expectFresh();
    // A smaller room changes the room checks for every piece.
    st().setRoom(room(1500, 2400));
    expectFresh();
    expect(st().projectModel!.diagnostics.length).toBeGreaterThan(0);

    // A project variable every base unit is bound to.
    const p = st().project!;
    const baseIds = p.items
      .filter((i) => i.design.product.kind === 'cabinet' && cabOf(i).height < 1000)
      .map((i) => i.id);
    expect(baseIds.length).toBeGreaterThan(1);
    const v = addVariable(p, 'h', '700');
    let next = v.project;
    for (const id of baseIds) next = setBinding(next, id, 'height', 'h');
    st().openProject(next);
    st().updateVariable(v.id, { expr: '720' });
    expectFresh();
    for (const id of baseIds)
      expect(cabOf(st().project!.items.find((i) => i.id === id)!).height).toBe(720);
    st().updateVariable(v.id, { expr: '760' });
    expectFresh();
    for (const id of baseIds)
      expect(cabOf(st().project!.items.find((i) => i.id === id)!).height).toBe(760);
    // An unrelated edit afterwards leaves the bound pieces equal to a fresh build.
    widen(0, 10);
    expectFresh();
    st().undoProject();
    expectFresh();
  });

  it('4. common top and shared sides between neighbours, edit a member', () => {
    st().openProject(bases(5));
    const ids = st().project!.items.map((i) => i.id);
    st().selectItems(ids.slice(0, 3));
    expect(st().setCommon('top', true)).toBe('');
    expect(st().project!.common).toHaveLength(1);
    expectFresh();
    st().selectItems(ids.slice(3));
    expect(st().setShared(true)).toBe('');
    expect(st().project!.sharedSides).toHaveLength(1);
    expectFresh();
    // Edit a member of each link, then a piece in neither.
    st().updateItem(ids[1], {
      design: withCab(item(1).design, { depth: cabOf(item(1)).depth + 20 }),
    });
    expectFresh();
    st().updateItem(ids[4], {
      design: withCab(item(4).design, { depth: cabOf(item(4)).depth + 20 }),
    });
    expectFresh();
    st().undoProject();
    expectFresh();
    st().redoProject();
    expectFresh();
    // Moving a member out of line breaks its link; the model still equals a fresh build.
    nudge(0, 500);
    expectFresh();
    // Built directly with the links: the same object twice, and a clone.
    const linked = bases(3);
    const lids = linked.items.map((i) => i.id);
    const direct: Project = {
      ...linked,
      common: [{ id: 'c1', kind: 'top', itemIds: lids }],
    };
    const a = shown(direct, buildProjectModel(direct));
    const b = shown(direct, buildProjectModel(direct));
    const clone = structuredClone(direct);
    expect(b).toEqual(a);
    expect(shown(clone, buildProjectModel(clone))).toEqual(a);
  });

  it('5. moving a piece changes plinth cover and run handles', () => {
    const p0 = bases(4);
    const ids = p0.items.map((i) => i.id);
    // A run plinth over the first three pieces: they drop their own plinths (ADR-054) while it is not stale.
    const bs = buildProjectModel(p0)
      .pieces.slice(0, 3)
      .map((pc) => pc.bounds);
    const x0 = Math.min(...bs.map((b) => b.x));
    const x1 = Math.max(...bs.map((b) => b.x + b.w));
    const mat = p0.items[0].design.materials[0];
    st().openProject({
      ...p0,
      runParts: [
        {
          id: 'pl1',
          kind: 'plinth',
          key: 'plinth|run',
          from: ids.slice(0, 3),
          label: 'Plinth',
          reason: 'test',
          box: { x: x0, y: 0, z: 500, w: x1 - x0, h: 100, d: 18 },
          material: { ...mat },
          thicknessAxis: 'z',
          grainAxis: 'x',
          banded: [],
        },
      ],
    });
    expectFresh();
    const own = (n: number) =>
      st().projectModel!.pieces[n].panels.filter((x) => x.role === 'plinth').length;
    // The covered pieces have no plinth of their own; the fourth keeps its own.
    expect(own(0)).toBe(0);
    expect(own(3)).toBeGreaterThan(0);
    // Move a covered piece: the run plinth goes stale and the diagnostics change.
    nudge(2, 700);
    expectFresh();
    expect(st().projectModel!.diagnostics.some((d) => d.code === 'run-part-stale')).toBe(true);
    st().undoProject();
    expectFresh();
    expect(st().projectModel!.diagnostics.some((d) => d.code === 'run-part-stale')).toBe(false);
    // A run handle across the run, then edit a piece of it and take a piece out of the handle's run.
    st().setRunHandle({
      id: 'rh1',
      from: ids,
      handle: { kind: 'bar', holeSpacing: 128 },
      height: 600,
    });
    expect(st().project!.runHandles).toHaveLength(1);
    expectFresh();
    widen(1, 30);
    expectFresh();
    nudge(3, 900);
    expectFresh();
    st().removeRunHandle('rh1');
    expectFresh();
  });

  it('6. a second build of the same project is equal and caller edits of the output do not leak', () => {
    const p = projectOf(12);
    const a = buildProjectModel(p);
    const snapshot = structuredClone(shown(p, a));
    // Mutate everything the caller could reach on the first result.
    a.model.panels.push({ ...a.model.panels[0], id: 'x:extra' });
    a.model.hardware.push({ ...a.model.hardware[0], nodeId: 'extra' });
    a.model.diagnostics.push({ severity: 'error', code: 'below-floor', message: 'extra' });
    a.piecePanels[0].push({ ...a.piecePanels[0][0], id: 'x:extra2' });
    a.piecePanels[1].length = 0;
    a.materials.push({ ...a.materials[0], id: 'extra' });
    a.zones.length = 0;
    a.blocked.push({ itemId: 'x', box: { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1 } });
    const b = buildProjectModel(p);
    expect(shown(p, b)).toEqual(snapshot);
    // The same object twice, and a clone, agree.
    const c = structuredClone(p);
    expect(shown(c, buildProjectModel(c))).toEqual(snapshot);
    // The input project is untouched by building.
    expect(p).toEqual(structuredClone(p));
    expect(p.items).toHaveLength(12);
  });

  it('6b. a store model edited by the caller does not change the next commit', () => {
    st().openProject(projectOf(12));
    const pm = st().projectModel!;
    pm.model.panels.push({ ...pm.model.panels[0], id: 'x:extra' });
    pm.piecePanels[0].push({ ...pm.piecePanels[0][0], id: 'x:extra2' });
    widen(5, 20);
    expectFresh();
    nudge(0, 10);
    expectFresh();
  });
});
