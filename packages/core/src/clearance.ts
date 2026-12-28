/**
 * Opening clearance (ADR-057): the space a door, drawer or flap needs in front of its piece to open, as
 * axis-aligned boxes in the piece's own coordinates (front towards +z). Derived from the built model, never stored.
 * A hinged door needs a box as deep as it is wide (the envelope of its swing); a drawer the depth of its box (full
 * travel); a flap its own height, upwards or downwards. Sliding doors move in their own plane and need none.
 * G-011: a hinged door's box also carries its swing, the quarter circle about its hinge edge (`arc`); the check counts
 * only what reaches into that circle, on angled pieces too (G-612). A handle depth the user entered (ADR-330) widens the
 * swing: the radius reaches the handle's far point and the box grows past the hinge by the depth; without one nothing
 * is added (ADR-010). The diagonal corner door swings in a box turned with it (`box.yaw`); other shaped doors keep the
 * plain box.
 */
import { footprintOf, rotateBox, yawPoint } from './geometry';
import type { Box, FurnitureModel, Mm, Yaw } from './types';

export interface Clearance {
  /** Panel id of the front that opens. */
  panelId: string;
  label: string;
  box: Box;
  /** How far in front of the front it reaches, mm. */
  need: Mm;
  /** Which way it opens when that is not the piece's front (a drawer facing sideways, ADR-331). */
  facing?: { axis: 'x' | 'z'; sign: 1 | -1 };
  /**
   * A hinged door's swing (G-011): the quarter circle about `pivot` (plan x, z: the hinge edge on the front face, a
   * corner of `box`) with squared radius `r2`, inside `box`. Absent = the whole box is needed. When `box` is turned
   * (`box.yaw`, ADR-121), `pivot` is given before that turn, in the same frame as `box.x` and `box.z`.
   */
  arc?: { pivot: [Mm, Mm]; r2: number };
}

/**
 * The hinge side of door panel `p` (left or right as seen from the front), from the model: a pair hinges on its outer
 * edges; a single door on the side its hinge plates go on (the hinge schedule's panels, ADR-207). Null when the model
 * does not say (the plates' panel is in another piece, or the door is shaped or faces another way).
 */
export function hingeSide(
  model: FurnitureModel,
  p: FurnitureModel['panels'][number],
): 'left' | 'right' | null {
  if (p.role !== 'door' || p.shape || p.thicknessAxis !== 'z') return null;
  if (p.hinge) return p.hinge;
  if (p.front !== 'hinged') return null;
  const plates = model.hardware.find((h) => h.kind === 'hinge' && h.nodeId === p.nodeId)?.panelIds;
  const at = (plates ?? [])
    .map((id) => model.panels.find((q) => q.id === id)?.box)
    .filter((b): b is Box => !!b);
  if (!at.length) return null;
  // Twice the centres, so the comparison stays in whole millimetres.
  const left = at.every((b) => 2 * b.x + b.w < 2 * p.box.x + p.box.w);
  const right = at.every((b) => 2 * b.x + b.w > 2 * p.box.x + p.box.w);
  return left ? 'left' : right ? 'right' : null;
}

type Point = [number, number];

/**
 * A hinged door's opening, in the frame where its front faces +z: the quarter circle about the hinge edge, as wide as
 * the door, or as far as the far point of a handle of the entered depth (ADR-330), which at 90° also passes the hinge
 * by that depth.
 */
function swing(
  p: FurnitureModel['panels'][number],
  hinge: 'left' | 'right' | null,
): Pick<Clearance, 'box' | 'need' | 'arc'> {
  const b = p.box;
  const front = b.z + b.d;
  const h = p.handleDepth ?? 0;
  // The handle's holes are measured from the part's left edge; without a hinge, from whichever edge is farther.
  const reach2 = (h ? (p.handleHoles?.at ?? []) : []).map(([u]) => {
    const from = hinge === 'left' ? u : hinge === 'right' ? b.w - u : Math.max(u, b.w - u);
    return from * from + h * h;
  });
  const r2 = Math.max(b.w * b.w, ...reach2);
  const r = Math.ceil(Math.sqrt(r2));
  const past = hinge ? h : 0;
  return {
    need: r,
    box: {
      x: hinge === 'left' ? b.x - past : hinge === 'right' ? b.x + b.w - r : b.x,
      y: b.y,
      z: front,
      w: hinge ? r + past : b.w,
      h: b.h,
      d: r,
    },
    ...(hinge ? { arc: { pivot: [hinge === 'left' ? b.x : b.x + b.w, front], r2 } } : {}),
  };
}

/**
 * The swing of a door whose front faces along x (an L-corner's side wing): worked out with the model turned so that
 * the front faces +z, then turned back. It faces away from the space behind it.
 */
function sideSwing(model: FurnitureModel, p: FurnitureModel['panels'][number]): Clearance {
  const behind = model.spaces.find((s) => s.nodeId === p.nodeId)?.box ?? model.bounds;
  const sign: 1 | -1 = 2 * p.box.x + p.box.w > 2 * behind.x + behind.w ? 1 : -1;
  const [to, back] = sign > 0 ? ([270, 90] as const) : ([90, 270] as const);
  const panels = model.panels.map((q) => ({ ...q, box: rotateBox(q.box, to) }));
  const own = { ...p, box: rotateBox(p.box, to), thicknessAxis: 'z' as const };
  const c = swing(own, hingeSide({ ...model, panels }, own));
  const pivot = c.arc
    ? rotateBox({ x: c.arc.pivot[0], y: 0, z: c.arc.pivot[1], w: 0, h: 0, d: 0 }, back)
    : null;
  return {
    panelId: p.id,
    label: p.label,
    need: c.need,
    facing: { axis: 'x', sign },
    box: rotateBox(c.box, back),
    ...(c.arc && pivot ? { arc: { pivot: [pivot.x, pivot.z], r2: c.arc.r2 } } : {}),
  };
}

/** A hair of tolerance for the square roots and turns, far below the whole millimetres of the model. */
const EPS = 1e-6;

/** Floor points moved into the frame of a box turned by `yaw`, before that turn; unchanged without one. */
const unturn = (points: Point[], yaw: Yaw | undefined): Point[] =>
  yaw ? points.map(([x, z]) => yawPoint({ ...yaw, deg: -yaw.deg }, x, z)) : points;

/** The part of the convex floor outline `poly` inside the floor rectangle of `b`, taken without its yaw. */
function clipToRect(poly: Point[], b: Box): Point[] {
  const sides: [0 | 1, 1 | -1, number][] = [
    [0, 1, b.x],
    [0, -1, b.x + b.w],
    [1, 1, b.z],
    [1, -1, b.z + b.d],
  ];
  let out = poly;
  for (const [k, sign, at] of sides) {
    const input = out;
    out = [];
    input.forEach((p, i) => {
      const q = input[(i + 1) % input.length];
      const dp = sign * (p[k] - at),
        dq = sign * (q[k] - at);
      if (dp >= 0) out.push(p);
      if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
        const f = dp / (dp - dq);
        out.push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])]);
      }
    });
  }
  return out;
}

/**
 * Whether the convex outline `poly`, cut by the circle `disc` when one is given, comes nearer `at` than `r`. The nearest
 * point is `at` itself, lies on an edge or a corner of the outline, on the circle straight towards `at`, or where the
 * circle crosses an edge.
 */
function comesNearer(
  poly: Point[],
  at: Point,
  r: number,
  disc?: { at: Point; r: number },
): boolean {
  if (!poly.length) return false;
  const edges = poly.map((p, i): [Point, Point] => [p, poly[(i + 1) % poly.length]]);
  const area = Math.abs(edges.reduce((s, [p, q]) => s + p[0] * q[1] - q[0] * p[1], 0)) / 2;
  const inside = ([x, z]: Point) => {
    if (area <= EPS) return false;
    let left = false,
      right = false;
    for (const [p, q] of edges) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < EPS) continue;
      const side = ((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0])) / len;
      if (side > EPS) left = true;
      else if (side < -EPS) right = true;
    }
    return !(left && right);
  };
  const points: Point[] = [...poly];
  if (inside(at)) points.push(at);
  for (const [p, q] of edges) {
    const dx = q[0] - p[0],
      dz = q[1] - p[1];
    const len2 = dx * dx + dz * dz;
    if (len2 < EPS * EPS) continue;
    const on = (f: number): Point => [p[0] + f * dx, p[1] + f * dz];
    points.push(on(Math.min(1, Math.max(0, ((at[0] - p[0]) * dx + (at[1] - p[1]) * dz) / len2))));
    if (!disc) continue;
    const half = (p[0] - disc.at[0]) * dx + (p[1] - disc.at[1]) * dz;
    const under =
      half * half - len2 * ((p[0] - disc.at[0]) ** 2 + (p[1] - disc.at[1]) ** 2 - disc.r ** 2);
    if (under < 0) continue;
    for (const f of [(-half - Math.sqrt(under)) / len2, (-half + Math.sqrt(under)) / len2])
      if (f >= 0 && f <= 1) points.push(on(f));
  }
  if (disc) {
    const between = Math.hypot(at[0] - disc.at[0], at[1] - disc.at[1]);
    const towards: Point = [
      disc.at[0] + (disc.r * (at[0] - disc.at[0])) / between,
      disc.at[1] + (disc.r * (at[1] - disc.at[1])) / between,
    ];
    if (between > 0 && inside(towards)) points.push(towards);
  }
  return points.some(
    ([x, z]) =>
      (!disc || Math.hypot(x - disc.at[0], z - disc.at[1]) <= disc.r + EPS) &&
      Math.hypot(x - at[0], z - at[1]) < r - EPS,
  );
}

/**
 * Whether box `hit` reaches into clearance `c` (G-011): for a door swing, whether the part of `hit` inside the box comes
 * nearer the hinge than the door's width (squared distances, exact for whole millimetres); touching is not reaching.
 * Callers have already found that the boxes overlap. A turned box (ADR-121) is compared on the floor in the swing's
 * own frame.
 */
export function reachesArc(c: Clearance, hit: Box): boolean {
  if (!c.arc) return true;
  const b = c.box;
  if (b.yaw || hit.yaw)
    return comesNearer(
      clipToRect(unturn(footprintOf(hit), b.yaw), b),
      c.arc.pivot,
      Math.sqrt(c.arc.r2),
    );
  const x0 = Math.max(hit.x, b.x),
    x1 = Math.min(hit.x + hit.w, b.x + b.w),
    z0 = Math.max(hit.z, b.z),
    z1 = Math.min(hit.z + hit.d, b.z + b.d);
  const [px, pz] = c.arc.pivot;
  const dx = px < x0 ? x0 - px : px > x1 ? px - x1 : 0;
  const dz = pz < z0 ? z0 - pz : pz > z1 ? pz - z1 : 0;
  return dx * dx + dz * dz < c.arc.r2;
}

/**
 * Whether two openings, whose boxes overlap, take the same floor (G-612): two door swings only where their quarter
 * circles meet, a swing and a box (a drawer, a flap) as `reachesArc`; touching is not meeting. Two swings: the point of
 * the first, within both boxes, that is nearest the second's hinge, compared in the first's own frame (ADR-121).
 */
export function openingsMeet(a: Clearance, b: Clearance): boolean {
  if (!a.arc || !b.arc) return a.arc ? reachesArc(a, b.box) : reachesArc(b, a.box);
  const turned = b.box.yaw ? yawPoint(b.box.yaw, ...b.arc.pivot) : b.arc.pivot;
  return comesNearer(
    clipToRect(unturn(footprintOf(b.box), a.box.yaw), a.box),
    unturn([turned], a.box.yaw)[0],
    Math.sqrt(b.arc.r2),
    { at: a.arc.pivot, r: Math.sqrt(a.arc.r2) },
  );
}

export function localClearances(model: FurnitureModel): Clearance[] {
  const out: Clearance[] = [];
  for (const p of model.panels) {
    const b = p.box;
    const front = b.z + b.d;
    // The role says door or drawer front; the panel's `front` tells a sliding door, a flap and a fixed front apart
    // (ADR-304, G-492).
    if (p.role === 'door') {
      if (p.front === 'sliding') continue;
      if (p.thicknessAxis === 'x' && p.front !== 'flap-up' && p.front !== 'flap-down')
        out.push(sideSwing(model, p));
      else if (p.front === 'flap-up' || p.front === 'flap-down') {
        const up = p.front === 'flap-up';
        out.push({
          panelId: p.id,
          label: p.label,
          need: b.h,
          box: { x: b.x, y: up ? b.y : b.y - b.h, z: front, w: b.w, h: 2 * b.h, d: b.h },
        });
      } else {
        const s = p.shape;
        if (s?.kind === 'tilt' && s.axis === 'y' && p.hinge) {
          // The diagonal corner door (ADR-330): its swing, worked out before the turn, turned about the same pivot.
          const c = swing(p, p.hinge);
          const yaw = { deg: s.angleDeg, cx: b.x + s.pivot[0], cz: b.z + s.pivot[2] };
          out.push({ panelId: p.id, label: p.label, ...c, box: { ...c.box, yaw } });
        } else out.push({ panelId: p.id, label: p.label, ...swing(p, hingeSide(model, p)) });
      }
    } else if (p.role === 'drawer-front' && p.front !== 'fixed') {
      // A fixed front has no travel.
      const sides = model.panels.filter((q) => q.role === 'drawer-side' && q.nodeId === p.nodeId);
      // A front facing sideways (a wing, drawers under a bed, ADR-331) travels along x, away from its box.
      const across = p.thicknessAxis === 'x';
      const travel = Math.max(0, ...sides.map((q) => (across ? q.box.w : q.box.d)));
      if (across && travel > 0) {
        const sign = sides[0].box.x < b.x ? 1 : -1;
        out.push({
          panelId: p.id,
          label: p.label,
          need: travel,
          facing: { axis: 'x', sign },
          box: {
            x: sign > 0 ? b.x + b.w : b.x - travel,
            y: b.y,
            z: b.z,
            w: travel,
            h: b.h,
            d: b.d,
          },
        });
      } else if (travel > 0)
        out.push({
          panelId: p.id,
          label: p.label,
          need: travel,
          box: { x: b.x, y: b.y, z: front, w: b.w, h: b.h, d: travel },
        });
    }
  }
  return out;
}
