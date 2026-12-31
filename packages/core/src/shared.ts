/**
 * Neighbours share one side panel (ADR-190): of two touching cabinets the left one leaves out its right side and the
 * right one's left side serves both; outside sizes and places stay. Fronts meet over the middle of the shared side,
 * and the shared side carries shelf-pin rows on both faces. A link that no longer fits is not built and warned about.
 *
 * ADR-207 extends it: a blind corner unit shares a side at its straight end (the end away from its blind section) as
 * a cabinet does, and a desk shares a gable end with a cabinet: a gable stops under the worktop, so the cabinet's side
 * is always the one kept and the desk leaves its gable out. Two desks are refused with the reason.
 *
 * G-421 adds a desk's drawer unit, whose outer side is left out in the same way, and both wing ends of an L-shape, so a
 * row may run round the corner. Diagonal corners are refused.
 */
import { newId } from './design';
import { offFloor } from './mount';
import { t, tr } from '@furniture-builder/i18n';
import type { CommonBuild } from './common';
import { placeItem, widthAxis } from './projectPlace';
import { type Project, type ProjectItem, type QuarterTurn, type SharedSides } from './projectDoc';
import type { Design, Diagnostic, Mm, Panel, PinRows } from './types';

/** How a member is built while it shares a side. */
export interface SharedBuild {
  /** Its left side is the shared one. */
  left?: boolean;
  /** Its right side is left out, the right neighbour's left side serving. */
  right?: boolean;
  /** Its right side is the shared one: a desk's drawer unit stands there (G-421). */
  keepRight?: boolean;
  /** A desk (ADR-207): the ends whose gable or drawer-unit side it leaves out, the cabinet's side serving. */
  gable?: { left?: boolean; right?: boolean };
  /** The left neighbour's shelf-pin holes on the side they share, above this piece's base (G-739). */
  taken?: Mm[];
}

/** Does the piece leave a side out? Its own outline is then the one built without sharing. */
export const leavesSide = (s: SharedBuild | undefined): boolean =>
  !!(s?.right || s?.gable?.left || s?.gable?.right);

/** The design a member is built from while it shares a side (in memory only, never saved). */
export function sharedDesign(d: Design, s: SharedBuild | undefined): Design {
  const p = d.product;
  if (!s) return d;
  if (p.kind === 'desk' && (s.gable?.left || s.gable?.right))
    return { ...d, product: { ...p, params: { ...p.params, omitGable: { ...s.gable } } } };
  if (!s.left && !s.right) return d;
  const sides = { ...(s.left ? { left: true } : {}), ...(s.right ? { right: true } : {}) };
  if (p.kind === 'cabinet')
    return { ...d, product: { ...p, params: { ...p.params, shared: sides } } };
  if (p.kind === 'corner' && p.params.variant !== 'diagonal')
    return { ...d, product: { ...p, params: { ...p.params, shared: sides } } };
  return d;
}

/** What a member is to the shared-side rules (ADR-190, ADR-207). */
interface Member {
  kind: 'cabinet' | 'corner' | 'desk';
  height: number;
  /** The carcass depth (a desk: its gable depth). */
  depth: number;
  /** A desk stands on its gables: plinth 0. */
  plinth: number;
  /** A desk has no back to compare. */
  back?: string;
  bodyMaterialId: string;
  /** A blind corner's blind end. */
  blindAt?: 'left' | 'right';
  /** A desk's pedestal ends. */
  pedestal?: { left: boolean; right: boolean };
}

/** The member, or why the piece cannot share a side. */
function memberOf(it: ProjectItem): Member | string {
  const p = it.design.product;
  const name = tr(it.design.name);
  if (p.kind === 'cabinet') {
    const q = p.params;
    return {
      kind: 'cabinet',
      height: q.height,
      depth: q.depth,
      plinth: offFloor(q.mount) ? 0 : q.plinthHeight,
      back: q.back,
      bodyMaterialId: q.bodyMaterialId,
    };
  }
  if (p.kind === 'corner') {
    const q = p.params;
    if (q.variant === 'diagonal')
      return t('{name} is a diagonal corner unit; it keeps both its sides.', { name });
    return {
      kind: 'corner',
      height: q.height,
      depth: q.depth,
      plinth: offFloor(q.mount) ? 0 : q.plinthHeight,
      back: q.back,
      bodyMaterialId: q.bodyMaterialId,
      ...(q.variant === 'blind' ? { blindAt: q.side } : {}),
    };
  }
  if (p.kind === 'desk') {
    const q = p.params;
    return {
      kind: 'desk',
      height: q.height,
      depth: q.depth - q.frontOverhang,
      plinth: 0,
      bodyMaterialId: q.bodyMaterialId,
      pedestal: {
        left: q.support === 'pedestal-left' || q.support === 'two-pedestals',
        right: q.support === 'pedestal-right' || q.support === 'two-pedestals',
      },
    };
  }
  return t('{name} is not a cabinet, corner unit or desk.', { name });
}

interface SharedPlan {
  reason: string | null;
  /** Members, left to right in their own frame. */
  ids: string[];
  joints: Joint[];
}

/** Two members that meet, and whose side stays. */
interface Joint {
  left: string;
  right: string;
  kept: 'left' | 'right';
  /** At a desk's gable: the cabinet's fronts still cover its whole side (ADR-207). */
  gable: boolean;
  /** How far the rear edge of the side left out stands in front of the kept one's. */
  rear: Mm;
}

/**
 * Can these cabinets share their sides? Cabinets, counted once, turned the same way (each wing of an L-shape its own
 * way) with no extra angle, the same height, depth, plinth, back and side board thickness, standing in line and
 * touching with no gap. Never throws.
 */
export function sharedSideCheck(project: Project, itemIds: readonly string[]): SharedPlan {
  const items = itemIds.map((id) => project.items.find((i) => i.id === id));
  const fail = (reason: string): SharedPlan => ({ reason, ids: [...itemIds], joints: [] });
  if (items.length < 2) return fail(t('Select two or more items standing side by side.'));
  if (items.some((i) => !i)) return fail(t('An item of these shared sides was removed.'));
  const members = new Map<string, Member>();
  for (const it of items) {
    const name = tr(it!.design.name);
    const m = memberOf(it!);
    if (typeof m === 'string') return fail(m);
    members.set(it!.id, m);
    if (it!.quantity !== 1) return fail(t('{name} is counted more than once.', { name }));
  }
  const r = items[0]!.rotationY;
  const round = items.some((i) => {
    const p = i!.design.product;
    return p.kind === 'corner' && p.params.variant === 'l-shape';
  });
  if (items.some((i) => (!round && i!.rotationY !== r) || (i!.angle ?? 0) !== 0))
    return fail(t('The items are not turned the same way.'));
  const m0 = members.get(items[0]!.id)!;
  const backOf = items.map((i) => members.get(i!.id)!).find((m) => m.back !== undefined)?.back;
  const thick = (it: ProjectItem) =>
    it.design.materials.find((m) => m.id === members.get(it.id)!.bodyMaterialId)?.thickness;
  for (const it of items) {
    const p = members.get(it!.id)!;
    const name = tr(it!.design.name);
    if (p.height !== m0.height)
      return fail(t('{name} is not the same height or floor level.', { name }));
    if (p.depth !== m0.depth)
      return fail(t('{name} is not the same depth or not in line.', { name }));
    if (p.plinth !== m0.plinth) return fail(t('{name} has another plinth height.', { name }));
    if (p.back !== undefined && p.back !== backOf)
      return fail(t('{name} has another back.', { name }));
    if (thick(it!) !== thick(items[0]!))
      return fail(t('{name} has sides of another thickness.', { name }));
  }
  const ended = items.map((i): Ended => ({ item: i!, m: members.get(i!.id)!, ends: endsOf(i!) }));
  const row = inOrder(ended);
  const joints: Joint[] = [];
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1],
      b = row[i];
    // Beside a desk the cabinet's side is the one kept; otherwise the right member's (ADR-190).
    const [kept, out] =
      b.m.kind === 'desk' ? [a.ends.right, b.ends.left] : [b.ends.left, a.ends.right];
    const desk = a.m.kind === 'desk' || b.m.kind === 'desk';
    // A drawer unit's side may start further from the wall than the cabinet's, which then covers it (G-421).
    const covers = desk ? kept.rear <= out.rear : kept.rear === out.rear;
    if (!meet(a.ends.right, b.ends.left) || !covers)
      return fail(
        t('{a} and {b} do not touch.', { a: tr(a.item.design.name), b: tr(b.item.design.name) }),
      );
    if (kept.bottom !== out.bottom)
      return fail(
        t('{name} is not the same height or floor level.', { name: tr(b.item.design.name) }),
      );
    // ADR-207: the ends that meet. A blind corner only at its straight end; two desks never (a gable cannot carry the
    // other desk's worktop).
    if (a.m.kind === 'desk' && b.m.kind === 'desk')
      return fail(
        t('{a} and {b} are both desks; a desk shares a side only with a cabinet.', {
          a: tr(a.item.design.name),
          b: tr(b.item.design.name),
        }),
      );
    for (const [x, end] of [
      [a, 'right'],
      [b, 'left'],
    ] as const)
      if (x.m.blindAt === end)
        return fail(
          t('{name} meets its neighbour at its blind end; only its straight end shares a side.', {
            name: tr(x.item.design.name),
          }),
        );
    joints.push({
      left: a.item.id,
      right: b.item.id,
      kept: b.m.kind === 'desk' ? 'left' : 'right',
      gable:
        (a.m.kind === 'desk' && !a.m.pedestal?.right) ||
        (b.m.kind === 'desk' && !b.m.pedestal?.left),
      rear: out.rear - kept.rear,
    });
  }
  return { reason: null, ids: row.map((x) => x.item.id), joints };
}

/** An outer side of a piece in the room, seen from the piece's front: where it ends along the row and its depth. */
interface End {
  /** The quarter turn of the front it belongs to: an L-shape's side-wall wing faces another way than the unit. */
  rot: QuarterTurn;
  /** Its outer face, growing to the right. */
  at: Mm;
  /** Its rear and front edges, growing to the front. */
  rear: Mm;
  front: Mm;
  /** Its bottom edge above the floor. */
  bottom: Mm;
}
interface Ended {
  item: ProjectItem;
  m: Member;
  ends: { left: End; right: End };
}

/** A piece's two outer sides, built on its own. */
function endsOf(it: ProjectItem): { left: End; right: End } {
  const q = it.design.product;
  const wing = q.kind === 'corner' && q.params.variant === 'l-shape' ? q.params.side : null;
  const sides = placeItem(it).panels.filter((p) => p.role === 'side' || p.role === 'gable');
  const end = (side: 'left' | 'right'): End => {
    // The side-wall wing faces away from its wall: a quarter turn from the unit.
    const rot = ((it.rotationY + (wing !== side ? 0 : side === 'left' ? 90 : 270)) %
      360) as QuarterTurn;
    const along = widthAxis(rot);
    const forward = rot === 0 || rot === 90;
    const own = sides
      .filter((p) => p.thicknessAxis === along.axis)
      .map(({ box: b }) => {
        const [x0, x1, z0, z1] = [b.x, b.x + b.w, b.z, b.z + b.d];
        const [w0, w1, d0, d1] = along.axis === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
        const [lo, hi] = along.forward ? [w0, w1] : [-w1, -w0];
        const [rear, front] = forward ? [d0, d1] : [-d1, -d0];
        return { at: side === 'left' ? lo : hi, rear, front, bottom: b.y };
      });
    const at = own.map((o) => o.at);
    const outer = side === 'left' ? Math.min(...at) : Math.max(...at);
    return {
      rot,
      ...(own.find((o) => o.at === outer) ?? { at: NaN, rear: NaN, front: NaN, bottom: NaN }),
    };
  };
  return { left: end('left'), right: end('right') };
}

const meet = (a: End, b: End) => a.rot === b.rot && a.at === b.at && a.front === b.front;

/**
 * The members left to right: along the wall, or, with an L-shape, end to end round the corner (G-421). Members that
 * meet no other follow, so the joint check names them.
 */
function inOrder(all: Ended[]): Ended[] {
  if (all.every((x) => x.ends.left.rot === x.ends.right.rot))
    return [...all].sort((a, b) => a.ends.left.at - b.ends.left.at);
  const left = [...all];
  const row: Ended[] = [];
  while (left.length) {
    const last = row.at(-1);
    let i = last ? left.findIndex((x) => meet(last.ends.right, x.ends.left)) : -1;
    if (i < 0)
      i = left.findIndex((x) => !left.some((y) => y !== x && meet(y.ends.right, x.ends.left)));
    row.push(...left.splice(Math.max(0, i), 1));
  }
  return row;
}

/** Keep only items still in the project; a list left with fewer than two goes. Same object when unchanged. */
export function pruneShared(project: Project): Project {
  if (!project.sharedSides) return project;
  const ids = new Set(project.items.map((i) => i.id));
  const was = project.sharedSides;
  const next: SharedSides[] = was
    .map((c) => ({ ...c, itemIds: c.itemIds.filter((x) => ids.has(x)) }))
    .filter((c) => c.itemIds.length >= 2);
  const same =
    next.length === was.length && next.every((c, i) => c.itemIds.length === was[i].itemIds.length);
  if (same) return project;
  const { sharedSides: _gone, ...rest } = project;
  void _gone;
  return next.length ? { ...rest, sharedSides: next } : rest;
}

/** The project with `ids` sharing their sides, or no longer; `reason` when they cannot. */
export function withSharedSides(
  project: Project,
  ids: string[],
  on: boolean,
): { reason: string } | { reason: null; project: Project } {
  const others = (project.sharedSides ?? []).filter((c) => !c.itemIds.some((x) => ids.includes(x)));
  let next = others;
  if (on) {
    const plan = sharedSideCheck(project, ids);
    if (plan.reason) return { reason: plan.reason };
    next = [...others, { id: newId(), itemIds: plan.ids }];
  }
  const { sharedSides: _was, ...rest } = project;
  void _was;
  return { reason: null, project: next.length ? { ...rest, sharedSides: next } : rest };
}

/**
 * How each item is built (by id), the pin rows each kept side gets from the neighbour without one (face `-x` on the
 * member's left side, `+x` on its right), and the warnings for links that are not built.
 * `common`: how the members of a common top or bottom are built (ADR-165), which moves their insides and sides (G-740).
 */
export function sharedBuilds(
  project: Project,
  common: ReadonlyMap<string, CommonBuild>,
): {
  builds: Map<string, SharedBuild>;
  pins: Map<string, PinRows[]>;
  diagnostics: Diagnostic[];
} {
  const builds = new Map<string, SharedBuild>();
  const pins = new Map<string, PinRows[]>();
  const diagnostics: Diagnostic[] = [];
  const joints: Joint[] = [];
  for (const s of project.sharedSides ?? []) {
    const plan = sharedSideCheck(project, s.itemIds);
    if (plan.reason) {
      diagnostics.push({
        severity: 'warning',
        code: 'shared-side-broken',
        message: t('The shared sides are not built: {reason} The items keep both their sides.', {
          reason: plan.reason,
        }),
        nodeId: `shared:${s.id}`,
        itemIds: [...s.itemIds],
      });
      continue;
    }
    joints.push(...plan.joints);
    for (const j of plan.joints) {
      const add = (id: string, x: SharedBuild) => {
        const was = builds.get(id);
        const gable = was?.gable || x.gable ? { gable: { ...was?.gable, ...x.gable } } : {};
        builds.set(id, { ...was, ...x, ...gable });
      };
      // A desk leaves its own upright out (ADR-207); over a gable the cabinet's fronts stay as they are.
      if (j.kept === 'left') {
        add(j.right, { gable: { left: true } });
        if (!j.gable) add(j.left, { keepRight: true });
      } else {
        const desk = project.items.find((x) => x.id === j.left)!.design.product.kind === 'desk';
        add(j.left, desk ? { gable: { right: true } } : { right: true });
        if (!j.gable) add(j.right, { left: true });
      }
    }
  }
  const itemOf = (id: string) => project.items.find((x) => x.id === id)!;
  const built = (id: string) =>
    placeItem(itemOf(id), { shared: builds.get(id), common: common.get(id) }).model;
  // How far the first piece's base stands above the second's.
  const above = (a: string, b: string) => itemOf(a).position.y - itemOf(b).position.y;
  // Left to right, each member's pins keep clear of its left neighbour's on the other face of their side (G-739).
  for (const j of leftToRight(joints)) {
    const holes =
      j.kept === 'left'
        ? endSide(built(j.left).panels, itemOf(j.left).design, 'right')
        : { box: { y: 0 }, pinRows: built(j.left).sharedPins?.filter((r) => r.face === '-x') };
    const up = (holes?.box.y ?? 0) + above(j.left, j.right);
    const taken = (holes?.pinRows ?? []).flatMap((r) => r.holes.map((h) => h + up));
    if (taken.length) builds.set(j.right, { ...builds.get(j.right), taken });
  }
  // The rows each member that leaves a side out needs on the neighbour's, measured from that side's rear edge and the
  // neighbour's base.
  for (const j of joints) {
    const [from, to, face] =
      j.kept === 'left' ? ([j.right, j.left, '+x'] as const) : ([j.left, j.right, '-x'] as const);
    const rows = (built(from).sharedPins ?? [])
      .filter((r) => r.face === face)
      .map((r) => ({
        ...r,
        rows: r.rows.map((z) => z + j.rear),
        holes: r.holes.map((h) => h + above(from, to)),
      }));
    if (rows.length) pins.set(to, [...(pins.get(to) ?? []), ...rows]);
  }
  return { builds, pins, diagnostics };
}

/** Joints so that each member's left one comes before its right one, over all the lists. */
function leftToRight(joints: readonly Joint[]): Joint[] {
  const left = [...joints];
  const out: Joint[] = [];
  while (left.length) {
    const i = left.findIndex((j) => !left.some((k) => k !== j && k.right === j.left));
    out.push(...left.splice(Math.max(0, i), 1));
  }
  return out;
}

/** The side-wall wing's end of an L-shape, whose side stands across the side wall. */
const wingEnd = (d: Design) => {
  const q = d.product;
  return q.kind === 'corner' && q.params.variant === 'l-shape' ? q.params.side : null;
};

/** A piece's outermost side at an end (local panels); an L-shape's side-wall end is its one side across that wall. */
function endSide(panels: Panel[], design: Design, end: 'left' | 'right'): Panel | undefined {
  const axis = wingEnd(design) === end ? 'z' : 'x';
  const sides = panels.filter((p) => p.role === 'side' && p.thicknessAxis === axis);
  const xs = sides.map((p) => p.box.x);
  return sides.find((p) => p.box.x === (end === 'left' ? Math.min(...xs) : Math.max(...xs)));
}

/**
 * A member's shared sides with the pin rows its neighbours need on them (local panels, before placing): face `-x` on its
 * left end, `+x` on its right (G-421), an L-shape's side-wall end `+z`. The rows' holes are above the piece's base; on
 * the side they are measured from its bottom edge (G-739).
 */
export function withSharedPins(
  panels: Panel[],
  rows: PinRows[] | undefined,
  design: Design,
): Panel[] {
  if (!rows?.length) return panels;
  let out = panels;
  for (const end of ['left', 'right'] as const) {
    const own = rows.filter((r) => r.face === (end === 'left' ? '-x' : '+x'));
    if (!own.length) continue;
    const target = endSide(out, design, end);
    if (!target) continue;
    const add = own.map((r): PinRows => ({
      ...r,
      face: wingEnd(design) === end ? '+z' : r.face,
      holes: r.holes.map((h) => h - target.box.y),
    }));
    out = out.map((p) => (p === target ? { ...p, pinRows: [...(p.pinRows ?? []), ...add] } : p));
  }
  return out;
}
