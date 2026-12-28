// Neighbours share one side panel (ADR-190).
import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import {
  buildProjectModel,
  makeItem,
  newProject,
  PROJECT_SCHEMA,
  projectCutlist,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import { pruneShared, sharedSideCheck } from '@furniture-builder/core/shared';
import type { CabinetParams, Design, Panel } from '@furniture-builder/core/types';
import { withCab } from './helpers/cabinet';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
function pair(a: Partial<CabinetParams> = {}, b: Partial<CabinetParams> = {}): Project {
  const p = newProject('Shared');
  const A = { ...makeItem(p, withCab(t('base-door'), a)), position: { x: 0, y: 0, z: 0 } };
  const B = { ...makeItem(p, withCab(t('base-door'), b)), position: { x: 600, y: 0, z: 0 } };
  return { ...p, items: [A, B] };
}
const linked = (p: Project): Project => ({
  ...p,
  sharedSides: [{ id: 's', itemIds: p.items.map((i) => i.id) }],
});
const of = (p: Project, itemId: string, role: string): Panel[] =>
  buildProjectModel(p).model.panels.filter((x) => x.id.startsWith(`${itemId}:`) && x.role === role);
const codes = (p: Project) => buildProjectModel(p).diagnostics.map((d) => d.code);
const errors = (p: Project) =>
  buildProjectModel(p).diagnostics.filter((d) => d.severity === 'error');

describe('shared sides (ADR-190)', () => {
  it('two linked 600 mm cabinets: 3 sides, places and carcasses unchanged, the left inside one thickness wider', () => {
    const p = pair();
    const [A, B] = p.items;
    const sides = (q: Project) =>
      buildProjectModel(q).model.panels.filter((x) => x.role === 'side');
    expect(sides(p)).toHaveLength(4);
    const q = linked(p);
    expect(sides(q)).toHaveLength(3);
    expect(of(q, A.id, 'side').map((x) => x.label)).toEqual(['Left side']);
    expect(q.items.map((i) => i.position)).toEqual(p.items.map((i) => i.position));
    // Outside sizes stay: the left item's outline is its own, though its door reaches over the shared side.
    expect(buildProjectModel(q).pieces.map((pc) => pc.bounds)).toEqual(
      buildProjectModel(p).pieces.map((pc) => pc.bounds),
    );
    // The carcass boxes (tops) stay where they were.
    expect(of(q, A.id, 'top')[0].box).toEqual(of(p, A.id, 'top')[0].box);
    expect(of(q, B.id, 'top')[0].box).toEqual(of(p, B.id, 'top')[0].box);
    // The left inside reaches the shared side: its shelf is one thickness (18 mm) wider.
    expect(of(q, A.id, 'shelf')[0].box.w - of(p, A.id, 'shelf')[0].box.w).toBe(18);
    expect(errors(q)).toEqual([]);
    expect(
      projectCutlist(q)
        .filter((r) => r.labels.some((l) => / side$/.test(l)))
        .reduce((n, r) => n + r.quantity, 0),
    ).toBe(3);
  });

  it('fronts meet over the middle of the shared side, a front gap apart; outer edges unchanged', () => {
    const p = pair();
    const q = linked(p);
    const [A, B] = q.items;
    const a = of(q, A.id, 'door')[0].box,
      b = of(q, B.id, 'door')[0].box;
    const g = 3; // the base unit's front gap
    expect(b.x - (a.x + a.w)).toBe(g);
    // The middle of B's left side (x 600–618) is 609: A's door stops short of it, B's starts past it.
    expect(a.x + a.w).toBeLessThan(609);
    expect(b.x).toBeGreaterThan(609);
    expect(of(q, A.id, 'door')[0].box.x).toBe(of(p, A.id, 'door')[0].box.x);
    expect(b.x + b.w).toBe(of(p, B.id, 'door')[0].box.x + of(p, B.id, 'door')[0].box.w);
  });

  it('the shared side carries pin rows on both faces when both have adjustable shelves', () => {
    const shelves = { interior: { id: 'i', kind: 'shelves' as const, count: 2, adjustable: true } };
    const q = linked(pair(shelves, shelves));
    const left = buildProjectModel(q).model.panels.find(
      (x) => x.id.startsWith(`${q.items[1].id}:`) && x.label === 'Left side',
    )!;
    const faces = new Set((left.pinRows ?? []).map((r) => r.face));
    expect(faces.size).toBe(2);
    expect(buildProjectModel(q).diagnostics.map((d) => d.code)).not.toContain('pin-rows-no-panel');
  });

  it('refuses with the reason; a moved member breaks the link; schema 18; pruning', () => {
    const ids = (p: Project) => p.items.map((i) => i.id);
    const ok = pair();
    expect(sharedSideCheck(ok, ids(ok)).reason).toBeNull();
    const h = pair({}, { height: 700 });
    expect(sharedSideCheck(h, ids(h)).reason).toMatch(/height/);
    const d = pair({}, { depth: 500 });
    expect(sharedSideCheck(d, ids(d)).reason).toMatch(/depth/);
    let w = newProject('W');
    w = { ...w, items: [{ ...makeItem(w, t('base-door')), position: { x: 0, y: 0, z: 0 } }] };
    w = {
      ...w,
      items: [...w.items, { ...makeItem(w, t('corner-blind')), position: { x: 600, y: 0, z: 0 } }],
    };
    // ADR-207: a blind corner may share a side, but not at its blind end (here its left end meets the cabinet).
    expect(sharedSideCheck(w, ids(w)).reason).toMatch(
      /^Blind corner base meets its neighbour at its blind end; only its straight end shares a side\.$/,
    );
    const q = linked(pair());
    const moved = {
      ...q,
      items: q.items.map((it, i) =>
        i === 1 ? { ...it, position: { ...it.position, x: 610 } } : it,
      ),
    };
    expect(codes(moved)).toContain('shared-side-broken');
    expect(buildProjectModel(moved).model.panels.filter((x) => x.role === 'side')).toHaveLength(4);
    expect(PROJECT_SCHEMA).toBeGreaterThanOrEqual(20);
    expect(validateProject(JSON.parse(JSON.stringify(q)))).toEqual([]);
    expect(validateProject({ ...q, schemaVersion: 19 })).toContain(
      'Shared sides need project schemaVersion 20',
    );
    // Every older version still loads without the field.
    for (let v = 1; v <= 19; v++)
      expect(
        validateProject({ ...pair(), schemaVersion: v } as never).filter((e) =>
          e.includes('schemaVersion'),
        ),
        String(v),
      ).toEqual([]);
    expect(pruneShared({ ...q, items: [q.items[0]] }).sharedSides).toBeUndefined();
    expect(pruneShared(q)).toBe(q);
  });
});

// ADR-207 (G-354): a blind corner unit at its straight end and a desk at a gable end share a side with a cabinet.
describe('shared sides with blind corners and desks (ADR-207)', () => {
  const ids = (p: Project) => p.items.map((i) => i.id);
  /** Pieces at the given x, in that order, on the floor at the back. */
  function at(...pieces: [Design, number][]): Project {
    const p = newProject('Shared 207');
    return {
      ...p,
      items: pieces.map(([d, x]) => ({ ...makeItem(p, d), position: { x, y: 0, z: 0 } })),
    };
  }
  const corner = (side: 'left' | 'right'): Design => {
    const d = t('corner-blind');
    return d.product.kind === 'corner'
      ? { ...d, product: { ...d.product, params: { ...d.product.params, side } } }
      : d;
  };
  const roleCount = (p: Project, itemId: string, roles: string[]) =>
    buildProjectModel(p).model.panels.filter(
      (x) => x.id.startsWith(`${itemId}:`) && roles.includes(x.role),
    ).length;
  const labels = (p: Project, itemId: string, role: string) =>
    of(p, itemId, role).map((x) => x.label);
  const bounds = (p: Project) => buildProjectModel(p).pieces.map((pc) => pc.bounds);
  const allSides = (p: Project) =>
    buildProjectModel(p).model.panels.filter((y) => y.role === 'side').length;
  /**
   * A cabinet the desk's size: its height, its gable depth (depth − front overhang), no plinth, and an inset back so
   * its sides run its full depth as a desk's gables do.
   */
  const deskCab = (depth = 570) =>
    withCab(t('base-door'), {
      height: 750,
      depth,
      plinthHeight: 0,
      plinthSetback: 0,
      back: 'inset',
    });

  it('a blind corner beside a cabinet at its straight end: one side less, outlines unchanged', () => {
    // Cabinet on the left, a blind corner on the right with its blind section right: its straight end meets.
    const p = at([t('base-door'), 0], [corner('right'), 600]);
    expect(sharedSideCheck(p, ids(p)).reason).toBeNull();
    const q = linked(p);
    const [A] = q.items;
    expect(allSides(q)).toBe(allSides(p) - 1);
    // ADR-190: the right member's side is shared, so the left cabinet leaves out its right side.
    expect(labels(q, A.id, 'side')).toEqual(['Left side']);
    expect(bounds(q)).toEqual(bounds(p));
    expect(errors(q)).toEqual([]);
    expect(codes(q)).not.toContain('shared-side-broken');
    // A blind corner on the left, its straight end (right) against a cabinet: shared too.
    const r = at([corner('left'), 0], [t('base-door'), 1000]);
    expect(sharedSideCheck(r, ids(r)).reason).toBeNull();
    const rq = linked(r);
    expect(allSides(rq)).toBe(allSides(r) - 1);
    expect(labels(rq, rq.items[1].id, 'side')).toEqual(['Left side', 'Right side']);
    expect(bounds(rq)).toEqual(bounds(r));
    expect(errors(rq)).toEqual([]);
  });

  it('a desk beside a cabinet: the cabinet keeps its side, the desk drops its gable; outlines unchanged', () => {
    const p = at([deskCab(), 0], [t('desk-gables'), 600]);
    expect(sharedSideCheck(p, ids(p)).reason).toBeNull();
    const q = linked(p);
    const [cab, desk] = q.items;
    expect(roleCount(q, cab.id, ['side'])).toBe(2);
    expect(roleCount(p, desk.id, ['gable'])).toBe(2);
    expect(labels(q, desk.id, 'gable')).toEqual(['Right gable']);
    expect(bounds(q)).toEqual(bounds(p));
    expect(errors(q)).toEqual([]);
    // The desk on the left: its right gable goes, the cabinet keeps both sides.
    const r = linked(at([t('desk-gables'), 0], [deskCab(), 1200]));
    expect(labels(r, r.items[0].id, 'gable')).toEqual(['Left gable']);
    expect(roleCount(r, r.items[1].id, ['side'])).toBe(2);
    expect(errors(r)).toEqual([]);
  });

  it('cabinet pairs are built as before (ADR-190 unchanged)', () => {
    const q = linked(pair());
    const [A, B] = q.items;
    expect(labels(q, A.id, 'side')).toEqual(['Left side']);
    expect(roleCount(q, B.id, ['side'])).toBe(2);
  });

  it('desk with desk, a diagonal corner, a blind end and loose panels are refused with the reason', () => {
    const dd = at([t('desk-gables'), 0], [t('desk-gables'), 1200]);
    expect(sharedSideCheck(dd, ids(dd)).reason).toBe(
      'Panel desk and Panel desk are both desks; a desk shares a side only with a cabinet.',
    );
    const cl = t('corner-l');
    if (cl.product.kind === 'corner') cl.product.params.variant = 'diagonal';
    const l = at([t('base-door'), 0], [cl, 600]);
    expect(sharedSideCheck(l, ids(l)).reason).toBe(
      'L-shaped corner base is a diagonal corner unit; it keeps both its sides.',
    );
    const blind = at([t('base-door'), 0], [corner('left'), 600]);
    expect(sharedSideCheck(blind, ids(blind)).reason).toMatch(/at its blind end/);
    const loose = at([t('base-door'), 0], [t('panels'), 600]);
    expect(sharedSideCheck(loose, ids(loose)).reason).toBe(
      'Loose panels is not a cabinet, corner unit or desk.',
    );
    // A refused link is warned about and not built: the pieces keep both their gables.
    const broken = linked(dd);
    expect(codes(broken)).toContain('shared-side-broken');
    expect(roleCount(broken, broken.items[0].id, ['gable'])).toBe(2);
    expect(errors(broken)).toEqual([]);
  });
});

/** Pieces at the given place and quarter turn, sharing their sides. */
function placed(...pieces: [Design, Partial<Project['items'][number]>][]): Project {
  const p = newProject('Shared');
  return {
    ...p,
    items: pieces.map(([d, x]) => ({ ...makeItem(p, d), position: { x: 0, y: 0, z: 0 }, ...x })),
  };
}
const modelOf = (p: Project) => buildProjectModel(p).model.panels;
const sideRows = (p: Project) =>
  projectCutlist(p)
    .filter((r) => r.labels.some((l) => /(Left|Right) side$/.test(l)))
    .reduce((n, r) => n + r.quantity, 0);
/** The holes a side carries on its two faces never meet. */
const bothFaces = (x: Panel) => {
  const faces = [...new Set((x.pinRows ?? []).map((r) => r.face))];
  const on = (f: string) => x.pinRows!.filter((r) => r.face === f).flatMap((r) => r.holes);
  return faces.length === 2 && !on(faces[0]).some((h) => on(faces[1]).includes(h));
};

/** Every row of pin holes in the room has one facing it at the same heights, so the shelves lie level (G-739). */
const level = (p: Project) => {
  const rows = modelOf(p).flatMap((x) =>
    (x.pinRows ?? []).map((r) => ({ face: r.face, at: r.holes.map((h) => h + x.box.y).join() })),
  );
  const facing = (sign: string, axis: string) =>
    rows
      .filter((r) => r.face === sign + axis)
      .map((r) => r.at)
      .sort();
  expect(rows.length).toBeGreaterThan(0);
  for (const axis of ['x', 'z']) expect(facing('+', axis)).toEqual(facing('-', axis));
};

describe('shared sides on every wall', () => {
  it('a pair turned 90, 180 or 270 degrees keeps its two outer sides and one at the joint', () => {
    for (const r of [0, 90, 180, 270] as const) {
      const along = r % 180 === 0 ? ('x' as const) : ('z' as const);
      const q = linked(
        placed(
          [t('base-door'), { rotationY: r }],
          [t('base-door'), { rotationY: r, position: { x: 0, y: 0, z: 0, [along]: 600 } }],
        ),
      );
      const at = modelOf(q)
        .filter((x) => x.role === 'side')
        .map((x) => x.box[along])
        .sort((a, b) => a - b);
      // The one side at the joint is the right member's left side, on either side of the joint line.
      expect(at, String(r)).toEqual([0, r === 0 || r === 270 ? 600 : 582, 1182]);
      expect(errors(q)).toEqual([]);
    }
  });

  it('two hung cabinets at different heights share no side', () => {
    const wall = t('wall-cabinet');
    const w = wall.product.kind === 'cabinet' ? wall.product.params.width : 0;
    const p = placed(
      [wall, { position: { x: 0, y: 1400, z: 0 } }],
      [t('wall-cabinet'), { position: { x: w, y: 1500, z: 0 } }],
    );
    const free = { ...p, items: p.items.map(({ placement: _p, ...i }) => (void _p, i)) };
    expect(
      sharedSideCheck(
        free,
        free.items.map((i) => i.id),
      ).reason,
    ).toMatch(/floor level/);
  });
});

// G-421: both wing ends of an L-shape corner and a desk's drawer unit.
describe('shared sides with L-shape corners and desk drawer units (G-421)', () => {
  const shelves = (id: string) => ({ id, kind: 'shelves' as const, count: 2, adjustable: true });
  const cabinet = (loose = false) => {
    const d = t('base-door');
    return loose && d.product.kind === 'cabinet'
      ? withCab(d, { interior: { ...d.product.params.interior, ...shelves('i') } })
      : d;
  };
  const cornerL = (side: 'left' | 'right', fixed = true): Design => {
    const d = t('corner-l');
    if (d.product.kind === 'corner') {
      d.product.params.side = side;
      if (!fixed) d.product.params.interior = { ...d.product.params.interior, ...shelves('a') };
    }
    return d;
  };
  /** A row round a corner, left to right: a cabinet, the corner unit, a cabinet; the outer ones on two walls. */
  const round = (side: 'left' | 'right', loose = false): Project =>
    side === 'left'
      ? placed(
          [cabinet(loose), { rotationY: 90, position: { x: 0, y: 0, z: 900 } }],
          [cornerL('left', !loose), {}],
          [cabinet(loose), { position: { x: 900, y: 0, z: 0 } }],
        )
      : placed(
          [cabinet(loose), {}],
          [cornerL('right', !loose), { position: { x: 600, y: 0, z: 0 } }],
          // Its back on the right wall (x = 1500), its 18 mm door in front of 560 mm.
          [cabinet(loose), { rotationY: 270, position: { x: 1500 - 578, y: 0, z: 900 } }],
        );
  const grown = (p: Project, q: Project, itemId: string, role: string) => {
    const size = (x: Panel) => x.box.w + x.box.d + x.box.h;
    const was = of(p, itemId, role),
      now = of(q, itemId, role);
    expect(now).toHaveLength(was.length);
    return now.map((x, i) => size(x) - size(was[i]));
  };

  it('a row round the corner loses one side at each wing end; insides grow by one thickness, places stay', () => {
    for (const side of ['left', 'right'] as const) {
      const p = round(side);
      // The order of selection does not matter.
      const back = [...p.items].reverse().map((i) => i.id);
      expect(sharedSideCheck(p, back)).toMatchObject({
        reason: null,
        ids: p.items.map((i) => i.id),
      });
      const q = linked(p);
      const [A, L, B] = q.items;
      expect(sideRows(p), side).toBe(7);
      expect(sideRows(q), side).toBe(5);
      expect(of(q, A.id, 'side')).toHaveLength(1);
      expect(of(q, L.id, 'side')).toHaveLength(2);
      expect(of(q, B.id, 'side')).toHaveLength(2);
      // The left member's shelf reaches the corner's side; the corner's own right wing reaches the next cabinet's.
      expect(grown(p, q, A.id, 'shelf')).toEqual([18]);
      expect(grown(p, q, L.id, 'shelf')).toEqual(side === 'left' ? [18, 0] : [0, 18]);
      expect(grown(p, q, B.id, 'shelf')).toEqual([0]);
      expect(buildProjectModel(q).pieces.map((x) => x.bounds)).toEqual(
        buildProjectModel(p).pieces.map((x) => x.bounds),
      );
      expect(errors(q)).toEqual(errors(p));
      expect(codes(q)).not.toContain('shared-side-broken');
    }
  });

  it('the doors at both joints meet over the middle of the kept side, one front gap apart', () => {
    for (const side of ['left', 'right'] as const) {
      const q = linked(round(side));
      const doors = modelOf(q).filter((x) => x.role === 'door');
      const gap = (axis: 'x' | 'z', near: number, mid: number) => {
        const size = axis === 'x' ? 'w' : 'd';
        const flat = doors.filter((x) => x.thicknessAxis === (axis === 'x' ? 'z' : 'x'));
        const ends = flat
          .map((x) => x.box[axis] + x.box[size])
          .filter((e) => Math.abs(e - near) < 20);
        const starts = flat.map((x) => x.box[axis]).filter((e) => Math.abs(e - near) < 20);
        expect([ends.length, starts.length], side + axis).toEqual([1, 1]);
        expect(starts[0] - ends[0]).toBe(3);
        expect(Math.abs((starts[0] + ends[0]) / 2 - mid)).toBeLessThanOrEqual(1);
      };
      // Along the back wall the right member's side is kept (just right of the joint).
      if (side === 'left') gap('x', 900, 909);
      else gap('x', 600, 609);
      // Along the side wall right runs towards the corner on the left wall, away from it on the right wall.
      gap('z', 900, side === 'left' ? 891 : 909);
    }
  });

  it('the kept sides carry pin rows on both faces, holes never meeting', () => {
    for (const side of ['left', 'right'] as const) {
      const q = linked(round(side, true));
      const [A, L, B] = q.items;
      level(q);
      expect(codes(q)).not.toContain('pin-rows-no-panel');
      const both = [A, L, B].map((i) => of(q, i.id, 'side').filter(bothFaces).length);
      // Wing A holds the loose shelves; the side-wall wing's are fixed.
      expect(both, side).toEqual(side === 'left' ? [0, 0, 1] : [0, 1, 0]);
      // The side-wall wing's kept side has the neighbour's rows on its outer face, at the same rows as its own side.
      if (side === 'left') {
        const wing = of(q, L.id, 'side').find((x) => x.thicknessAxis === 'z')!;
        expect(wing.pinRows?.map((r) => r.face)).toEqual(['+z']);
        expect(wing.pinRows![0].rows).toEqual(of(q, A.id, 'side')[0].pinRows![0].rows);
      }
    }
  });

  it('a corner unit moved away or turned the wrong way is refused', () => {
    const p = round('left');
    const off = {
      ...p,
      items: p.items.map((i, n) => (n ? i : { ...i, position: { ...i.position, z: 910 } })),
    };
    expect(
      sharedSideCheck(
        off,
        off.items.map((i) => i.id),
      ).reason,
    ).toMatch(/do not touch/);
    const turned = {
      ...p,
      items: p.items.map((i, n) => (n ? i : { ...i, rotationY: 0 as const })),
    };
    expect(
      sharedSideCheck(
        turned,
        turned.items.map((i) => i.id),
      ).reason,
    ).toMatch(/do not touch/);
  });

  const deskCab = (patch: Partial<CabinetParams> = {}) =>
    withCab(cabinet(true), {
      height: 750,
      depth: 670,
      plinthHeight: 0,
      plinthSetback: 0,
      back: 'inset',
      ...patch,
    });
  const desk = (support: 'pedestal-left' | 'pedestal-right' | 'two-pedestals', loose = false) => {
    const d = t('desk-pedestal');
    if (d.product.kind === 'desk') {
      const p = d.product.params;
      p.support = support;
      p.width = 1600;
      if (loose) p.pedestal = { ...p.pedestal, left: shelves('l'), right: shelves('r') };
    }
    return d;
  };
  const x = (n: number) => ({ position: { x: n, y: 0, z: 0 } });

  it('a drawer unit beside a cabinet leaves its outer side out at either end; its drawers and boards grow to it', () => {
    const p = placed([deskCab(), x(0)], [desk('two-pedestals'), x(600)], [deskCab(), x(2200)]);
    expect(
      sharedSideCheck(
        p,
        p.items.map((i) => i.id),
      ).reason,
    ).toBeNull();
    const q = linked(p);
    const [A, D, B] = q.items;
    expect([sideRows(p), sideRows(q)]).toEqual([8, 6]);
    expect(of(q, A.id, 'side')).toHaveLength(2);
    expect(of(q, B.id, 'side')).toHaveLength(2);
    // The inner sides stay, at the knee space.
    expect(of(q, D.id, 'side').map((s) => s.box.x)).toEqual([600 + 420 - 18, 2200 - 420]);
    expect(grown(p, q, D.id, 'bottom')).toEqual([18, 18]);
    expect(grown(p, q, D.id, 'back')).toEqual([0, 0]);
    expect(grown(p, q, D.id, 'worktop')).toEqual([0]);
    // Drawer boxes run on the cabinet's side: one thickness wider.
    const widest = (m: Project) => Math.max(...of(m, D.id, 'drawer-bottom').map((b) => b.box.w), 0);
    expect(widest(q) - widest(p)).toBe(18);
    expect(buildProjectModel(q).pieces.map((c) => c.bounds)).toEqual(
      buildProjectModel(p).pieces.map((c) => c.bounds),
    );
    expect(errors(q)).toEqual([]);
    // Fronts meet over the middle of the cabinets' sides (582 to 600 and 2200 to 2218).
    const spans = (id: string, role: string) =>
      of(q, id, role).map((f) => [f.box.x, f.box.x + f.box.w]);
    const fronts = spans(D.id, 'drawer-front');
    const [l, r] = [Math.min(...fronts.map((f) => f[0])), Math.max(...fronts.map((f) => f[1]))];
    expect(l - Math.max(...spans(A.id, 'door').map((f) => f[1]))).toBe(3);
    expect(Math.min(...spans(B.id, 'door').map((f) => f[0])) - r).toBe(3);
    expect(Math.abs(l - 592)).toBeLessThanOrEqual(1);
    expect(Math.abs(r - 2208)).toBeLessThanOrEqual(1);
  });

  it("a drawer unit's loose shelves rest on the cabinet's side, at the unit's own row places", () => {
    const p = placed(
      [deskCab(), x(0)],
      [desk('two-pedestals', true), x(600)],
      [deskCab(), x(2200)],
    );
    const q = linked(p);
    const [A, D, B] = q.items;
    expect(errors(q)).toEqual([]);
    const rear = (s: Panel, face: string) =>
      s.box.z + s.pinRows!.find((r) => r.face === face)!.rows[0];
    const [inL, inR] = of(q, D.id, 'side');
    const right = of(q, A.id, 'side').find((s) => s.box.x === 582)!;
    const left = of(q, B.id, 'side').find((s) => s.box.x === 2200)!;
    expect([bothFaces(right), bothFaces(left)]).toEqual([true, true]);
    level(q);
    // The unit's side starts in front of its back, the cabinet's at the wall: the rows line up in the room.
    expect(rear(right, '+x')).toBe(rear(inL, '-x'));
    expect(rear(left, '-x')).toBe(rear(inR, '+x'));
  });

  it('a gable end stays as it was, and a cabinet whose side does not cover the drawer unit is refused', () => {
    const p = placed([desk('pedestal-left'), x(0)], [deskCab(), x(1600)]);
    const q = linked(p);
    const [D, C] = q.items;
    expect(of(q, D.id, 'gable')).toHaveLength(0);
    expect(of(q, D.id, 'side')).toHaveLength(2);
    expect(of(q, C.id, 'door').map((d) => d.box)).toEqual(of(p, C.id, 'door').map((d) => d.box));
    // A 3 mm back lets the drawer unit's side start nearer the wall than the cabinet's behind its 18 mm back.
    const thin = desk('pedestal-left');
    thin.materials = [...thin.materials, { ...thin.materials[0], id: 'thin3', thickness: 3 }];
    if (thin.product.kind === 'desk')
      thin.product.params.drawers = { ...thin.product.params.drawers, bottomMaterialId: 'thin3' };
    const short = placed([deskCab({ back: 'applied' }), x(0)], [thin, x(600)]);
    expect(
      sharedSideCheck(
        short,
        short.items.map((i) => i.id),
      ).reason,
    ).toMatch(/do not touch/);
  });

  it('an L-shape beside a drawer unit keeps its side, on either wing', () => {
    const l = (side: 'left' | 'right') => {
      const d = cornerL(side);
      if (d.product.kind === 'corner')
        Object.assign(d.product.params, {
          height: 750,
          depth: 670,
          width: 1100,
          wingWidth: 1100,
          plinthHeight: 0,
          plinthSetback: 0,
          back: 'none',
        });
      return d;
    };
    const left = placed([l('left'), {}], [desk('pedestal-left', true), x(1100)]);
    const right = placed(
      [l('right'), {}],
      // The desk's back on the right wall (x = 1100), its worktop 700 deep.
      [desk('pedestal-left', true), { rotationY: 270, position: { x: 400, y: 0, z: 1100 } }],
    );
    for (const p of [left, right]) {
      expect(
        sharedSideCheck(
          p,
          p.items.map((i) => i.id),
        ).reason,
      ).toBeNull();
      const q = linked(p);
      expect(sideRows(p) - sideRows(q)).toBe(1);
      expect(of(q, q.items[0].id, 'side')).toHaveLength(3);
      level(q);
      expect(errors(q)).toEqual(errors(p));
      expect(of(q, q.items[0].id, 'side').filter((s) => s.pinRows?.length)).toHaveLength(1);
    }
  });
});
