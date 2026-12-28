/**
 * The room of a project (ADR-058, ADR-059): an outline of walls parallel to x or z, a height, and doors, windows
 * and obstacles. Whole millimetres; x along the back wall, z away from it (ADR-003). Pieces are checked against it:
 * outside the room or into an obstacle is an error; in a door's swing or above a window sill against its wall is a
 * warning. Pipes and outlets (ADR-072) are zones on a wall: a back, plinth or worktop over one, or an outlet hidden
 * behind a piece, is a warning. Optional on a project: absent = no room checks, as before.
 */
import { footprintOf } from './geometry';
import { isTile, MAX_TILE } from './surface';
import type { Box, Diagnostic, Mm } from './types';
import { t, tr } from '@furniture-builder/i18n';
import { isHexColour, isObj, isInt } from './guards';
import type { Pt } from './outline';

export type { Pt };

/** Starting height for a new room; the user sets their own (the field says so). */
export const DEFAULT_ROOM_HEIGHT = 2500;

const ROOM_FEATURE_KINDS = ['door', 'window', 'obstacle', 'pipe', 'outlet'] as const;
type RoomFeatureKind = (typeof ROOM_FEATURE_KINDS)[number];
/** Pipes and outlets (ADR-072): service zones on a wall, checked against backs, plinths and worktops. */
export const isService = (k: RoomFeatureKind): k is 'pipe' | 'outlet' =>
  k === 'pipe' || k === 'outlet';
/** Starting zone sizes for a new pipe and outlet (ADR-072 open question); the user edits them. */
export const DEFAULT_PIPE_ZONE = 100;
export const DEFAULT_OUTLET_ZONE = 80;

export interface RoomFeature {
  id: string;
  kind: RoomFeatureKind;
  /** Index of the wall (outline[i] → outline[i+1]); null = a free-standing obstacle on the floor at x, z. */
  wall: number | null;
  /** Distance from the wall's start corner to the opening or obstacle, along the wall. */
  from: Mm;
  width: Mm;
  /** Height above the floor where it starts (window sill, obstacle or pipe/outlet zone bottom); 0 for doors. */
  sill: Mm;
  height: Mm;
  /** How far an obstacle comes into the room (or its size along z on the floor). */
  depth: Mm;
  /** Free-standing obstacles: left-back corner. */
  x?: Mm;
  z?: Mm;
  label: string;
}

export interface Room {
  height: Mm;
  /** Corners in order; every wall is parallel to x or z (ADR-059). */
  outline: Pt[];
  features: RoomFeature[];
  /** The ready shape and sizes it was made from; absent once walls are drawn or edited one by one. */
  shape?: { kind: RoomShape; sizes: ShapeSizes };
  /** Wall backgrounds (ADR-145, project schemaVersion 14), at most one per wall. Absent = the plain see-through grey. */
  walls?: WallFinish[];
  /**
   * The floor's background (ADR-208, project schemaVersion 21): a colour, or a picture from this device with its
   * average colour. A picture's `fit` is in plan mm: `x` from the left, `y` the distance from the back (z). Absent =
   * the plain floor.
   */
  floor?: FloorFinish;
  /**
   * The distances the user wants between an outlet and a sink, a hob or a pipe (ADR-299, project schemaVersion 22):
   * their own rule, never a built-in value or a regulation (ADR-010). An absent distance is not checked.
   */
  outletDistances?: OutletDistances;
}

/** What an outlet is kept away from by the user's rule (ADR-299): a sink or hob cut-out, or a pipe on a wall. */
const OUTLET_TARGETS = ['sink', 'hob', 'pipe'] as const;
type OutletTarget = (typeof OUTLET_TARGETS)[number];
/** The user's outlet distances (ADR-299), whole mm, at least 1; absent = no check for that kind. */
export type OutletDistances = Partial<Record<OutletTarget, Mm>>;

/** A floor background (ADR-208): the wall finish's shape without a wall number. */
export interface FloorFinish {
  colour: string;
  image?: WallImage;
}

/** The plan rectangle a floor picture covers (ADR-208): its `fit` (x, then z as `y`), or the outline's bounds. */
export function floorRect(r: Room, img: WallImage): { x: Mm; z: Mm; w: Mm; d: Mm } {
  if (img.fit) return { x: img.fit.x, z: img.fit.y, w: img.fit.w, d: img.fit.h };
  const xs = r.outline.map((p) => p[0]),
    zs = r.outline.map((p) => p[1]);
  const x = Math.min(...xs),
    z = Math.min(...zs);
  return { x, z, w: Math.max(1, Math.max(...xs) - x), d: Math.max(1, Math.max(...zs) - z) };
}

/** How deep a wall's colour band reaches into the room on the plan (ADR-208). */
export const WALL_BAND: Mm = 50;

/**
 * The colour bands of the walls with a background on the plan (ADR-208): a `WALL_BAND` mm strip inside each wall
 * line, in the wall's colour (a picture's average colour). Empty while the outline has problems.
 */
export function wallBands(r: Room): { wall: number; colour: string; box: Box }[] {
  if (outlineIssues(r.outline).length) return [];
  return (r.walls ?? [])
    .filter((f) => f.wall >= 0 && f.wall < r.outline.length)
    .map((f) => ({
      wall: f.wall,
      colour: f.colour,
      box: wallBox(r, f.wall, 0, wallLength(r, f.wall), WALL_BAND, 0, 0),
    }));
}

/**
 * A wall's background (ADR-145): a colour, or a picture from this device (stored like board pictures, ADR-048). With a
 * picture, `colour` is its average colour, shown on the wall around the picture.
 */
export interface WallFinish {
  /** Index of the wall (outline[i] → outline[i+1]), as for features. */
  wall: number;
  colour: string;
  image?: WallImage;
}
/**
 * A wall picture (ADR-146): it covers one rectangle of its wall once, `fit`, or the whole wall when absent. Seen from
 * inside the room, `x` runs from the wall's left end and `y` up from the floor (`packages/core/src/wallPicture.ts`).
 */
export interface WallImage {
  id: string;
  name: string;
  fit?: WallRect;
  /**
   * The wall's corners in the photo (bottom-left, bottom-right, top-right, top-left), in ten-thousandths of the
   * photo's width and height from its top-left corner: that part of the photo, straightened, fills `fit`.
   */
  straighten?: [Pt, Pt, Pt, Pt];
  /** The repeat size of ADR-145, kept as read from older projects; no longer used (ADR-146: pictures do not repeat). */
  tileWidth?: Mm;
  tileHeight?: Mm;
}
/** A rectangle on a wall in mm: `x` from the wall's left end seen from inside the room, `y` up from the floor. */
export interface WallRect {
  x: Mm;
  y: Mm;
  w: Mm;
  h: Mm;
}

/** The finish of wall `i`, if it has one. */
export const wallFinish = (r: Room, i: number): WallFinish | undefined =>
  r.walls?.find((f) => f.wall === i);

/** The room with wall `i` set to `f` (undefined = back to plain); finishes of walls the outline no longer has go. */
export function setWallFinish(r: Room, i: number, f: Omit<WallFinish, 'wall'> | undefined): Room {
  const rest = (r.walls ?? []).filter((x) => x.wall !== i && x.wall < r.outline.length);
  const walls = f ? [...rest, { ...f, wall: i }].sort((a, b) => a.wall - b.wall) : rest;
  const { walls: _w, ...base } = r;
  void _w;
  return walls.length ? { ...base, walls } : base;
}

/** Finishes kept for a new outline: only walls it still has (a redrawn room, ADR-145). */
export function keepWallFinishes(walls: WallFinish[] | undefined, outline: Pt[]) {
  const kept = walls?.filter((f) => f.wall < outline.length);
  return kept?.length ? { walls: kept } : {};
}

export type RoomShape = 'rectangle' | 'l-shape' | 'u-shape' | 'alcove';
/** Shape sizes: width and depth of the room, then the cut-out (L), notch (U) or alcove: its width, depth and offset. */
export interface ShapeSizes {
  width: Mm;
  depth: Mm;
  cutWidth: Mm;
  cutDepth: Mm;
  offset: Mm;
}

/** Smallest side of a suggested new room (ADR-232, moved from the Room section): a starting size the user edits. */
const SUGGESTED_ROOM_MIN: Mm = 3000;
/** Free floor a suggested new room leaves in front of the deepest piece (ADR-232): a starting size, not a rule. */
const SUGGESTED_ROOM_FRONT: Mm = 1000;
/** Starting cut-out, notch or alcove width, depth and offset of a new shaped room (ADR-232); the user edits them. */
export const SUGGESTED_ROOM_CUT: Mm = 1000;
/** Suggested sizes are rounded up to this step. */
const SUGGESTED_ROOM_STEP: Mm = 100;

/**
 * The starting size of a new room for these pieces (ADR-232): wide enough for the rightmost piece and deep enough
 * for the deepest one plus free floor in front, rounded up to 100 mm, never under 3000 mm. A suggestion the user
 * edits; the room checks judge it.
 */
export function suggestRoomSize(
  pieces: readonly { bounds: Pick<Box, 'x' | 'z' | 'w' | 'd'> }[],
): ShapeSizes {
  const right = pieces.length ? Math.max(...pieces.map((pc) => pc.bounds.x + pc.bounds.w)) : 0;
  const deep = pieces.length ? Math.max(...pieces.map((pc) => pc.bounds.z + pc.bounds.d)) : 0;
  const up = (v: number) => Math.ceil(v / SUGGESTED_ROOM_STEP) * SUGGESTED_ROOM_STEP;
  return {
    width: Math.max(SUGGESTED_ROOM_MIN, up(right)),
    depth: Math.max(SUGGESTED_ROOM_MIN, up(deep + SUGGESTED_ROOM_FRONT)),
    cutWidth: SUGGESTED_ROOM_CUT,
    cutDepth: SUGGESTED_ROOM_CUT,
    offset: SUGGESTED_ROOM_CUT,
  };
}

export function shapeOutline(shape: RoomShape, s: ShapeSizes): Pt[] {
  const { width: W, depth: D, cutWidth: a, cutDepth: b, offset: o } = s;
  switch (shape) {
    case 'rectangle':
      return [
        [0, 0],
        [W, 0],
        [W, D],
        [0, D],
      ];
    case 'l-shape':
      return [
        [0, 0],
        [W, 0],
        [W, D - b],
        [W - a, D - b],
        [W - a, D],
        [0, D],
      ];
    case 'u-shape':
      return [
        [0, 0],
        [W, 0],
        [W, D],
        [o + a, D],
        [o + a, D - b],
        [o, D - b],
        [o, D],
        [0, D],
      ];
    case 'alcove':
      return [
        [0, 0],
        [o, 0],
        [o, -b],
        [o + a, -b],
        [o + a, 0],
        [W, 0],
        [W, D],
        [0, D],
      ];
  }
}

/** The size a problem names (ADR-193), so the form can mark that field. */
export type RoomSizeField = keyof ShapeSizes | 'height';
type RoomSizeIssue = Diagnostic & { field: RoomSizeField };

/**
 * Problems with a ready shape's sizes (ADR-193): every size it uses is a whole number of mm above 0, and the cut-out
 * (L), notch (U) or alcove lies inside the room's width (and, for L and U, its depth), not on or past its edge,
 * where a wall would have no length. Diagnostics, never a clamp (ADR-008).
 */
export function checkRoomSizes(shape: RoomShape, s: ShapeSizes, height: Mm): RoomSizeIssue[] {
  const out: RoomSizeIssue[] = [];
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;
  const pos = (field: RoomSizeField, v: unknown, label: string) => {
    if (!ok(v))
      out.push({
        severity: 'error',
        code: 'room-size',
        field,
        message: t('{label} must be a whole number of mm above 0.', { label }),
      });
  };
  const outside = (field: RoomSizeField, message: string) =>
    out.push({ severity: 'error', code: 'room-size', field, message });
  pos('width', s.width, t('Width'));
  pos('depth', s.depth, t('Depth'));
  pos('height', height, t('Room height'));
  if (shape === 'rectangle') return out;
  pos('cutWidth', s.cutWidth, t('Cut width'));
  pos('cutDepth', s.cutDepth, t('Cut depth'));
  if (shape !== 'l-shape') pos('offset', s.offset, t('Cut offset'));
  const { width: W, depth: D, cutWidth: a, cutDepth: b, offset: o } = s;
  // The cut's width is checked on its own, so it is named even while the offset is wrong.
  if (ok(W) && ok(a) && a >= W)
    outside('cutWidth', t('Cut width {a} mm must be less than the width, {w} mm.', { a, w: W }));
  if (shape !== 'alcove' && ok(D) && ok(b) && b >= D)
    outside('cutDepth', t('Cut depth {b} mm must be less than the depth, {d} mm.', { b, d: D }));
  if (shape !== 'l-shape' && ok(W) && ok(a) && a < W && ok(o) && o + a >= W)
    outside(
      'offset',
      t('Cut offset {o} mm plus cut width {a} mm must be less than the width, {w} mm.', {
        o,
        a,
        w: W,
      }),
    );
  return out;
}

export function wallEnds(r: Room, i: number): [Pt, Pt] {
  const n = r.outline.length;
  return [r.outline[i % n], r.outline[(i + 1) % n]];
}
export function wallLength(r: Room, i: number): Mm {
  const [a, b] = wallEnds(r, i);
  return Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
}

/** Point inside the outline or on a wall. */
export function inside(outline: Pt[], x: number, z: number): boolean {
  let inn = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, zi] = outline[i],
      [xj, zj] = outline[j];
    if (onSegment(x, z, xi, zi, xj, zj)) return true;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inn = !inn;
  }
  return inn;
}
function onSegment(x: number, z: number, x1: number, z1: number, x2: number, z2: number) {
  return (
    x >= Math.min(x1, x2) &&
    x <= Math.max(x1, x2) &&
    z >= Math.min(z1, z2) &&
    z <= Math.max(z1, z2) &&
    (x1 === x2 ? x === x1 : z === z1)
  );
}

/** A floor rectangle lies inside the room: corners inside and no wall passes through it. */
export function rectInside(outline: Pt[], x0: number, z0: number, x1: number, z1: number): boolean {
  if (
    ![
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ].every(([x, z]) => inside(outline, x, z))
  )
    return false;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i],
      [bx, bz] = outline[(i + 1) % outline.length];
    if (ax === bx) {
      if (ax > x0 && ax < x1 && Math.max(az, bz) > z0 && Math.min(az, bz) < z1) return false;
    } else if (az > z0 && az < z1 && Math.max(ax, bx) > x0 && Math.min(ax, bx) < x1) return false;
  }
  return true;
}

/** The codes of a piece that does not fit the room, through a wall or above the ceiling: one repair family (ADR-296). */
export const ROOM_FIT_CODES: ReadonlySet<string> = new Set(['outside-room', 'taller-than-room']);

/**
 * A box's floor outline lies inside the room (ADR-121): a turned box by its four corners, and no corner of the walls
 * strictly inside it (walls are straight along x or z, so that is the only way one can pass through it).
 */
export function boxInside(outline: Pt[], b: Box): boolean {
  if (!b.yaw) return rectInside(outline, b.x, b.z, b.x + b.w, b.z + b.d);
  const pts = footprintOf(b);
  if (!pts.every(([x, z]) => inside(outline, x, z))) return false;
  return !outline.some(([x, z]) => strictlyInConvex(pts, x, z));
}

function strictlyInConvex(poly: [number, number][], x: number, z: number): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i],
      [bx, bz] = poly[(i + 1) % poly.length];
    const c = (bx - ax) * (z - az) - (bz - az) * (x - ax);
    if (Math.abs(c) < 1e-6) return false;
    const s = Math.sign(c);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/** Far above any real room; the crossing check is O(n²), so a crafted file would hang the tab. */
const MAX_ROOM_CORNERS = 200;
const MAX_ROOM_FEATURES = 500;
const tooManyCorners = () => t('A room has at most {max} corners.', { max: MAX_ROOM_CORNERS });

/** Problems with the outline itself; room checks are skipped while there are any (ADR-008). */
export function outlineIssues(outline: Pt[]): string[] {
  const n = outline.length;
  if (n < 4) return [t('A room needs at least four walls.')];
  if (n > MAX_ROOM_CORNERS) return [tooManyCorners()];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [outline[i], outline[(i + 1) % n]];
    if (a[0] !== b[0] && a[1] !== b[1])
      out.push(
        t(
          'Wall {n} is not straight along the room: change another wall by {a} or {b} mm so the walls close square.',
          { n: i + 1, a: Math.abs(b[0] - a[0]), b: Math.abs(b[1] - a[1]) },
        ),
      );
    else if (a[0] === b[0] && a[1] === b[1]) out.push(t('Wall {n} has no length.', { n: i + 1 }));
  }
  if (out.length) return out;
  // Walls that are not neighbours must not touch or cross.
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsMeet(outline[i], outline[(i + 1) % n], outline[j], outline[(j + 1) % n])) {
        out.push(t('Walls {a} and {b} cross.', { a: i + 1, b: j + 1 }));
        return out;
      }
    }
  return out;
}
function segmentsMeet(a: Pt, b: Pt, c: Pt, d: Pt) {
  const ax0 = Math.min(a[0], b[0]),
    ax1 = Math.max(a[0], b[0]),
    az0 = Math.min(a[1], b[1]),
    az1 = Math.max(a[1], b[1]);
  const cx0 = Math.min(c[0], d[0]),
    cx1 = Math.max(c[0], d[0]),
    cz0 = Math.min(c[1], d[1]),
    cz1 = Math.max(c[1], d[1]);
  return ax0 <= cx1 && cx0 <= ax1 && az0 <= cz1 && cz0 <= az1;
}

/** Unit direction of a wall and the normal pointing into the room. */
/** The way into the room from wall `i`, as a unit step in x and z. */
export function wallInward(r: Room, i: number): Pt {
  const { nx, nz } = frame(r, i);
  // + 0 turns −0 into 0.
  return [nx + 0, nz + 0];
}

function frame(r: Room, i: number) {
  const [a, b] = wallEnds(r, i);
  const dx = Math.sign(b[0] - a[0]),
    dz = Math.sign(b[1] - a[1]);
  const len = wallLength(r, i);
  const mx = a[0] + (dx * len) / 2,
    mz = a[1] + (dz * len) / 2;
  let nx = -dz,
    nz = dx;
  if (!inside(r.outline, mx + nx, mz + nz)) {
    nx = -nx;
    nz = -nz;
  }
  return { a, dx, dz, nx, nz };
}

/** A box on a wall: `from`..`from + width` along it, `depth` into the room, `y0`..`y0 + h` high. */
export function wallBox(r: Room, i: number, from: Mm, width: Mm, depth: Mm, y0: Mm, h: Mm): Box {
  const { a, dx, dz, nx, nz } = frame(r, i);
  const p = [a[0] + dx * from, a[1] + dz * from],
    q = [p[0] + dx * width, p[1] + dz * width];
  const xs = [p[0], q[0], p[0] + nx * depth, q[0] + nx * depth],
    zs = [p[1], q[1], p[1] + nz * depth, q[1] + nz * depth];
  const x = Math.min(...xs),
    z = Math.min(...zs);
  return { x, y: y0, z, w: Math.max(...xs) - x, h, d: Math.max(...zs) - z };
}

/** The space a feature takes or keeps free: an obstacle's body, a door's swing (as deep as it is wide), a window strip. */
export function featureBox(r: Room, f: RoomFeature): Box | null {
  if (f.wall === null)
    return f.kind === 'obstacle'
      ? { x: f.x ?? 0, y: f.sill, z: f.z ?? 0, w: f.width, h: f.height, d: f.depth }
      : null;
  if (f.wall < 0 || f.wall >= r.outline.length) return null;
  if (f.kind === 'door') return wallBox(r, f.wall, f.from, f.width, f.width, 0, f.height);
  if (f.kind === 'window') return wallBox(r, f.wall, f.from, f.width, 50, f.sill, f.height);
  // A pipe or outlet zone: the strip just in front of the wall where a back, plinth or worktop would cover it.
  if (isService(f.kind)) return wallBox(r, f.wall, f.from, f.width, NEAR_WALL, f.sill, f.height);
  return wallBox(r, f.wall, f.from, f.width, f.depth, f.sill, f.height);
}

/**
 * A door's swing on the plan (ADR-058): hinged at the start of its opening, the leaf turns a quarter circle from
 * the wall into the room. `hinge`, the closed leaf end and the open leaf end are floor points (x, z); `sweep` is
 * the SVG arc direction from closed to open in plan coordinates (x right, z down).
 */
export function doorSwing(
  r: Room,
  f: RoomFeature,
): { hinge: Pt; closed: Pt; open: Pt; radius: Mm; sweep: 0 | 1 } | null {
  if (f.kind !== 'door' || f.wall === null || f.wall < 0 || f.wall >= r.outline.length) return null;
  const { a, dx, dz, nx, nz } = frame(r, f.wall);
  const hinge: Pt = [a[0] + dx * f.from, a[1] + dz * f.from];
  const closed: Pt = [hinge[0] + dx * f.width, hinge[1] + dz * f.width];
  const open: Pt = [hinge[0] + nx * f.width, hinge[1] + nz * f.width];
  return { hinge, closed, open, radius: f.width, sweep: dx * nz - dz * nx > 0 ? 1 : 0 };
}

/**
 * What the front view shows of the room (ADR-058): its x range and height, and the doors, windows and obstacles on
 * the back wall (a wall along x at the smallest z of the outline) at their x range and heights. Empty while the
 * outline has problems.
 */
export function roomFrontView(r: Room): {
  x0: Mm;
  x1: Mm;
  height: Mm;
  /** The back walls along x, for their backgrounds (ADR-145). */
  walls: { wall: number; x: Mm; w: Mm }[];
  features: { id: string; kind: RoomFeature['kind']; label: string; x: Mm; w: Mm; y: Mm; h: Mm }[];
} | null {
  if (outlineIssues(r.outline).length) return null;
  const xs = r.outline.map((p) => p[0]);
  const minZ = Math.min(...r.outline.map((p) => p[1]));
  const back = r.outline
    .map((_, i) => i)
    .filter((i) => {
      const [a, b] = wallEnds(r, i);
      return a[1] === minZ && b[1] === minZ;
    });
  const features = r.features
    .filter((f) => f.wall !== null && back.includes(f.wall))
    .map((f) => {
      const b = wallBox(r, f.wall!, f.from, f.width, 0, 0, 0);
      const y = f.kind === 'door' ? 0 : f.sill;
      return { id: f.id, kind: f.kind, label: f.label, x: b.x, w: b.w, y, h: f.height };
    });
  const walls = back.map((i) => {
    const [a, b] = wallEnds(r, i);
    return { wall: i, x: Math.min(a[0], b[0]), w: Math.abs(b[0] - a[0]) };
  });
  return { x0: Math.min(...xs), x1: Math.max(...xs), height: r.height, walls, features };
}

export const NEAR_WALL = 50;

export const boxesOverlap = (a: Box, b: Box) =>
  a.x < b.x + b.w &&
  b.x < a.x + a.w &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h &&
  a.z < b.z + b.d &&
  b.z < a.z + a.d;

/**
 * Check pieces (their footprint `bounds` and a panel test) against the room. `hitsPanels` says whether any panel of a
 * piece enters a box. Returns diagnostics and the obstacles for the opening-clearance check (ADR-057).
 */
export function roomChecks(
  room: Room,
  pieces: {
    id: string;
    name: string;
    bounds: Box;
    /** The piece as one box, turned when typed at an angle (ADR-121); absent = `bounds`. */
    outline?: Box;
    hitsPanels: (b: Box) => boolean;
    /** The back, plinth or worktop panel (its role) that enters a feature's box, or null (ADR-072, ADR-205). */
    covers?: (b: Box, featureId?: string) => string | null;
    clearances: { label: string; box: Box; need: Mm; panelId?: string }[];
  }[],
): {
  diagnostics: Diagnostic[];
  obstacles: { label: string; box: Box }[];
  clearanceIssues: Diagnostic[];
} {
  const diagnostics: Diagnostic[] = [];
  const bad = outlineIssues(room.outline);
  if (bad.length)
    return {
      diagnostics: bad.map((m) => ({
        severity: 'error',
        code: 'room-outline',
        message: t('Room: {problem}', { problem: m }),
      })),
      obstacles: [],
      clearanceIssues: [],
    };
  const obstacles: { label: string; box: Box }[] = [];
  for (const f of room.features) {
    const b = featureBox(room, f);
    if (!b) {
      diagnostics.push({
        severity: 'error',
        code: 'room-feature',
        message: t('{name} is on a wall the room does not have.', { name: tr(f.label) }),
      });
      continue;
    }
    if (f.wall !== null) {
      const len = wallLength(room, f.wall);
      if (f.from + f.width > len)
        diagnostics.push({
          severity: 'error',
          code: 'room-feature',
          message: t(
            '{name} runs {mm} mm past the end of wall {n} ({len} mm long): move it or make it narrower.',
            { name: tr(f.label), mm: f.from + f.width - len, n: f.wall + 1, len },
          ),
        });
    } else if (!rectInside(room.outline, b.x, b.z, b.x + b.w, b.z + b.d))
      diagnostics.push({
        severity: 'error',
        code: 'room-feature',
        message: t('{name} is outside the room: move it inside the walls.', { name: tr(f.label) }),
      });
    if (f.kind === 'obstacle') obstacles.push({ label: f.label, box: b });
  }
  const clearanceIssues: Diagnostic[] = [];
  for (const pc of pieces) {
    const b = pc.bounds;
    if (!boxInside(room.outline, pc.outline ?? b)) {
      // ADR-071: how far it has to move to stand inside (the shortest move along the floor), when it fits at all.
      const way = movesInside(room.outline, b)[0];
      const amount = way ? Math.abs(way.dx) + Math.abs(way.dz) : undefined;
      diagnostics.push({
        severity: 'error',
        code: 'outside-room',
        message: amount
          ? t('{name} is outside the room (through a wall): it is {mm} mm too far out.', {
              name: pc.name,
              mm: amount,
            })
          : t('{name} is outside the room (through a wall).', { name: pc.name }),
        nodeId: pc.id,
        itemIds: [pc.id],
        box: b,
        ...(amount ? { amount } : {}),
      });
    } else if (b.y + b.h > room.height)
      diagnostics.push({
        severity: 'error',
        code: 'taller-than-room',
        message: t('{name} is {mm} mm taller than the room.', {
          name: pc.name,
          mm: b.y + b.h - room.height,
        }),
        nodeId: pc.id,
        itemIds: [pc.id],
        box: b,
        amount: b.y + b.h - room.height,
      });
    for (const f of room.features) {
      const fb = featureBox(room, f);
      if (!fb) continue;
      if (f.kind === 'obstacle' && boxesOverlap(b, fb) && pc.hitsPanels(fb))
        diagnostics.push({
          severity: 'error',
          code: 'hits-obstacle',
          message: t('{name} runs into {other}.', { name: pc.name, other: tr(f.label) }),
          nodeId: pc.id,
        });
      if (f.kind === 'door' && boxesOverlap(b, fb) && pc.hitsPanels(fb))
        diagnostics.push({
          severity: 'warning',
          code: 'blocks-door',
          message: t('{name} is in the way of {door} (it needs {mm} mm to swing).', {
            name: pc.name,
            door: tr(f.label),
            mm: f.width,
          }),
          nodeId: pc.id,
        });
      if (f.kind === 'window' && f.wall !== null) {
        const strip = wallBox(room, f.wall, f.from, f.width, NEAR_WALL, 0, room.height);
        if (boxesOverlap(b, strip) && b.y + b.h > f.sill)
          diagnostics.push({
            severity: 'warning',
            code: 'covers-window',
            message: t(
              '{name} covers the window {window}: it stands against its wall and is {mm} mm higher than its sill.',
              { name: pc.name, window: tr(f.label), mm: b.y + b.h - f.sill },
            ),
            nodeId: pc.id,
          });
      }
    }
    diagnostics.push(...serviceChecks(room, pc));
    // Opening clearances that reach through a wall (ADR-057).
    for (const c of pc.clearances) {
      const cb = c.box;
      if (!boxInside(room.outline, cb))
        clearanceIssues.push({
          severity: 'warning',
          code: 'opening-blocked',
          message: t('{front} of {name} cannot open fully: it hits a wall (needs {need} mm).', {
            front: tr(c.label),
            name: pc.name,
            need: c.need,
          }),
          nodeId: pc.id,
          itemIds: [pc.id],
          box: cb,
          ...(c.panelId ? { panelIds: [c.panelId] } : {}),
        });
    }
  }
  return { diagnostics, obstacles, clearanceIssues };
}

/**
 * The moves along the floor (dx, dz) that bring a piece's footprint `b` inside the room, shortest first (ADR-071).
 * Candidates line an edge of the piece up with a corner coordinate of the outline, along x, z or both; empty when
 * none fits (a piece wider than the room).
 */
export function movesInside(outline: Pt[], b: Box): { dx: Mm; dz: Mm }[] {
  const shifts = (lo: Mm, size: Mm, coords: Mm[]) => [
    ...new Set([0, ...coords.flatMap((c) => [c - lo, c - (lo + size)])]),
  ];
  const sx = shifts(
    b.x,
    b.w,
    outline.map((p) => p[0]),
  );
  const sz = shifts(
    b.z,
    b.d,
    outline.map((p) => p[1]),
  );
  const out: { dx: Mm; dz: Mm }[] = [];
  for (const dx of sx)
    for (const dz of sz)
      if ((dx || dz) && rectInside(outline, b.x + dx, b.z + dz, b.x + b.w + dx, b.z + b.d + dz))
        out.push({ dx, dz });
  const cost = (m: { dx: Mm; dz: Mm }) => Math.abs(m.dx) + Math.abs(m.dz);
  return out.sort(
    (p, q) => cost(p) - cost(q) || Math.abs(p.dx) - Math.abs(q.dx) || p.dx - q.dx || p.dz - q.dz,
  );
}

/**
 * A tall unit for the outlet check (ADR-072): at least as high as the smallest tall cabinet in the catalog (ADR-036
 * dims). A default to confirm, listed under the ADR's open questions.
 */
const TALL_UNIT_HEIGHT = 1600;

/**
 * A pipe or outlet zone against a piece (ADR-072), warnings only: an outlet whose whole zone (width and height) a
 * tall unit stands in front of is hidden; otherwise a back, plinth or worktop panel in the zone covers it. A piece
 * without a back over a pipe (a sink base) is expected and gives nothing. Nothing is cut automatically (ADR-010).
 */
export function serviceChecks(
  room: Room,
  pc: {
    id: string;
    name: string;
    bounds: Box;
    covers?: (b: Box, featureId?: string) => string | null;
  },
): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const f of room.features) {
    const zone = isService(f.kind) ? featureBox(room, f) : null;
    const d = zone && boxesOverlap(pc.bounds, zone) ? serviceIssue(f, zone, pc) : null;
    if (d) out.push(d);
  }
  return out;
}
function serviceIssue(
  f: RoomFeature,
  zone: Box,
  pc: {
    id: string;
    name: string;
    bounds: Box;
    covers?: (b: Box, featureId?: string) => string | null;
  },
): Diagnostic | null {
  const b = pc.bounds;
  if (
    f.kind === 'outlet' &&
    b.h >= TALL_UNIT_HEIGHT &&
    b.x <= zone.x &&
    b.x + b.w >= zone.x + zone.w &&
    b.y <= zone.y &&
    b.y + b.h >= zone.y + zone.h
  )
    return {
      severity: 'warning',
      code: 'outlet-hidden',
      message: t('{outlet} is hidden behind {name}: move the outlet or the piece.', {
        outlet: tr(f.label),
        name: pc.name,
      }),
      nodeId: pc.id,
    };
  const part = pc.covers?.(zone, f.id);
  if (!part) return null;
  return {
    severity: 'warning',
    code: 'covers-service',
    message: t(
      f.kind === 'pipe'
        ? 'Pipe behind {name} ({label}): cut the {part} or move the piece.'
        : 'Outlet behind {name} ({label}): cut the {part} or move the piece.',
      { name: pc.name, label: tr(f.label), part },
    ),
    nodeId: pc.id,
    // A back can be cut around it (ADR-205, "Cut the back around it").
    ...(part === 'back' ? { featureId: f.id, itemIds: [pc.id] } : {}),
  };
}

/** The shortest straight-line gap between two boxes, squared (0 when they touch or overlap), mm². */
function gapSquared(a: Box, b: Box): number {
  const g = (a0: Mm, as: Mm, b0: Mm, bs: Mm) => Math.max(0, b0 - (a0 + as), a0 - (b0 + bs));
  const x = g(a.x, a.w, b.x, b.w),
    y = g(a.y, a.h, b.y, b.h),
    z = g(a.z, a.d, b.z, b.d);
  return x * x + y * y + z * z;
}

/**
 * Outlets nearer a sink, a hob or a pipe than the distance the user set (ADR-299): warnings, labelled as the user's
 * rule; a distance the user left empty is not checked, and nothing here is a built-in value or a regulation (ADR-010).
 * Measured as the shortest straight-line gap from the outlet's zone on the wall face to the cut-out in the worktop
 * (`cutoutOutlines`) or to the pipe's zone on the wall face, whole mm rounded down.
 */
export function outletDistanceChecks(
  room: Room,
  cutouts: readonly { id: string; kind: 'sink' | 'hob'; box: Box }[],
): Diagnostic[] {
  const rule = room.outletDistances;
  if (!rule || outlineIssues(room.outline).length) return [];
  const face = (f: RoomFeature) =>
    f.wall !== null && f.wall >= 0 && f.wall < room.outline.length
      ? wallBox(room, f.wall, f.from, f.width, 0, f.sill, f.height)
      : null;
  const out: Diagnostic[] = [];
  for (const o of room.features) {
    const ob = o.kind === 'outlet' ? face(o) : null;
    if (!ob) continue;
    const near = (
      kind: OutletTarget,
      box: Box,
      nodeId: string | undefined,
      pipe: string | undefined,
    ) => {
      const limit = rule[kind];
      const sq = gapSquared(ob, box);
      if (limit === undefined || sq >= limit * limit) return;
      const v = { outlet: tr(o.label), mm: Math.floor(Math.sqrt(sq)), limit };
      // One literal text per kind, so the printed warnings find each (ADR-265).
      const message =
        kind === 'sink'
          ? t(
              '{outlet} is {mm} mm from a sink cut-out, closer than the {limit} mm you set (your rule).',
              v,
            )
          : kind === 'hob'
            ? t(
                '{outlet} is {mm} mm from a hob cut-out, closer than the {limit} mm you set (your rule).',
                v,
              )
            : t(
                '{outlet} is {mm} mm from {pipe}, closer than the {limit} mm you set (your rule).',
                {
                  ...v,
                  pipe: pipe ?? '',
                },
              );
      out.push({
        severity: 'warning',
        code: 'outlet-near',
        message,
        ...(nodeId ? { nodeId } : {}),
      });
    };
    for (const c of cutouts) near(c.kind, c.box, c.id, undefined);
    for (const p of room.features) {
      const pb = p.kind === 'pipe' ? face(p) : null;
      if (pb) near('pipe', pb, undefined, tr(p.label));
    }
  }
  return out;
}

/**
 * Change one wall's length by stretching the room: every corner at or beyond the wall's far end (along the wall's
 * direction) moves by the difference, so the walls stay square and closed.
 */
export function setWallLength(r: Room, i: number, length: Mm): Room {
  const [a, b] = wallEnds(r, i);
  const axis = a[0] !== b[0] ? 0 : 1;
  const dir = Math.sign(b[axis] - a[axis]);
  const delta = length - wallLength(r, i);
  if (!delta || length <= 0) return r;
  const end = b[axis];
  const outline = r.outline.map((p): Pt => {
    if (dir > 0 ? p[axis] < end : p[axis] > end) return p;
    const q: Pt = [p[0], p[1]];
    q[axis] += dir * delta;
    return q;
  });
  const { shape: _s, ...rest } = r;
  void _s;
  return { ...rest, outline };
}

/** Next corner while drawing: the new wall runs along x or z (the longer way), snapped to `step` mm. */
export function snapCorner(prev: Pt | undefined, x: number, z: number, step = 10, first?: Pt): Pt {
  const s = (v: number) => Math.round(v / step) * step || 0;
  if (!prev) return [s(x), s(z)];
  // Within 50 mm of the first corner's line, the wall ends on it, so the room closes square.
  const near = (v: number, k: 0 | 1) =>
    first && Math.abs(v - first[k]) <= CLOSE_SNAP ? first[k] : s(v);
  return Math.abs(x - prev[0]) >= Math.abs(z - prev[1])
    ? [near(x, 0), prev[1]]
    : [prev[0], near(z, 1)];
}
const CLOSE_SNAP = 50;

/** Close a drawn outline: when the last corner does not line up with the first, one corner is added to square it. */
export function closeOutline(points: Pt[]): Pt[] {
  if (points.length < 3) return points;
  const first = points[0],
    last = points[points.length - 1];
  if (last[0] === first[0] || last[1] === first[1]) return points;
  const prev = points[points.length - 2];
  // Carry on in the last wall's direction to line up with the first corner, then turn to it.
  const extra: Pt = prev[1] === last[1] ? [first[0], last[1]] : [last[0], first[1]];
  return [...points, extra];
}

/** A fitted picture's rectangle (ADR-146): whole mm, at least 1 mm, within `MAX_TILE` of the wall. */
const isWallRect = (v: unknown) =>
  isObj(v) &&
  isInt(v.x, -MAX_TILE) &&
  isInt(v.y, -MAX_TILE) &&
  isInt(v.w, 1) &&
  isInt(v.h, 1) &&
  [v.x, v.y, v.w, v.h].every((n) => (n as number) <= MAX_TILE);

/** Four photo corners (ADR-146) in 0–10000 that make a convex quadrilateral: none crossed, no three in a line. */
export function isQuad(v: unknown): boolean {
  if (
    !Array.isArray(v) ||
    v.length !== 4 ||
    !v.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((n) => isInt(n, 0) && (n as number) <= 10_000),
    )
  )
    return false;
  const q = v as Pt[];
  const turns = q.map((a, k) => {
    const b = q[(k + 1) % 4],
      c = q[(k + 2) % 4];
    return Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
  });
  return turns[0] !== 0 && turns.every((t) => t === turns[0]);
}

export function validateRoom(r: unknown): string[] {
  if (!isObj(r)) return [t('Invalid room')];
  const errs: string[] = [];
  if (!isInt(r.height, 1)) errs.push(t('Room height must be whole mm'));
  if (
    !Array.isArray(r.outline) ||
    r.outline.length < 4 ||
    !r.outline.every((p) => Array.isArray(p) && p.length === 2 && isInt(p[0]) && isInt(p[1]))
  )
    errs.push(t('Room outline must be at least four whole-mm corners'));
  else if (r.outline.length > MAX_ROOM_CORNERS) return [...errs, tooManyCorners()];
  if (Array.isArray(r.features) && r.features.length > MAX_ROOM_FEATURES)
    return [...errs, t('A room has at most {max} features.', { max: MAX_ROOM_FEATURES })];
  if (!Array.isArray(r.features)) errs.push(t('Room features missing'));
  else
    for (const f of r.features) {
      if (
        !isObj(f) ||
        typeof f.id !== 'string' ||
        !(ROOM_FEATURE_KINDS as readonly unknown[]).includes(f.kind) ||
        typeof f.label !== 'string' ||
        !(f.wall === null || isInt(f.wall, 0)) ||
        !isInt(f.from, 0) ||
        !isInt(f.width, 1) ||
        !isInt(f.sill, 0) ||
        !isInt(f.height, 1) ||
        !isInt(f.depth, 0) ||
        (f.x !== undefined && !isInt(f.x)) ||
        (f.z !== undefined && !isInt(f.z))
      )
        errs.push(t('Invalid room feature'));
    }
  if (
    r.shape !== undefined &&
    !(
      isObj(r.shape) &&
      ['rectangle', 'l-shape', 'u-shape', 'alcove'].includes(r.shape.kind as string) &&
      isObj(r.shape.sizes) &&
      ['width', 'depth', 'cutWidth', 'cutDepth', 'offset'].every((k) =>
        isInt((r.shape as { sizes: Record<string, unknown> }).sizes[k], 0),
      )
    )
  )
    errs.push(t('Invalid room shape'));
  if (r.walls !== undefined) {
    const seen = new Set<number>();
    if (!Array.isArray(r.walls)) errs.push(t('Invalid wall backgrounds'));
    else
      for (const f of r.walls) {
        const img = isObj(f) ? f.image : undefined;
        if (
          !isObj(f) ||
          !isInt(f.wall, 0) ||
          seen.has(f.wall as number) ||
          (Array.isArray(r.outline) && (f.wall as number) >= r.outline.length) ||
          typeof f.colour !== 'string' ||
          !isHexColour(f.colour) ||
          (img !== undefined &&
            !(
              isObj(img) &&
              typeof img.id === 'string' &&
              !!img.id &&
              img.id.length <= 200 &&
              typeof img.name === 'string' &&
              img.name.length <= 500 &&
              (img.tileWidth === undefined || isTile(img.tileWidth)) &&
              (img.tileHeight === undefined || isTile(img.tileHeight)) &&
              (img.fit === undefined || isWallRect(img.fit)) &&
              (img.straighten === undefined || isQuad(img.straighten))
            ))
        )
          errs.push(t('Invalid wall background'));
        else seen.add(f.wall as number);
      }
  }
  if (r.floor !== undefined) {
    const f = r.floor;
    if (!isObj(f) || typeof f.colour !== 'string' || !isHexColour(f.colour) || !validImage(f.image))
      errs.push(t('Invalid floor background'));
  }
  if (r.outletDistances !== undefined) {
    const o = r.outletDistances;
    if (
      !isObj(o) ||
      !Object.entries(o).every(
        ([k, v]) => (OUTLET_TARGETS as readonly string[]).includes(k) && isInt(v, 1),
      )
    )
      errs.push(t('Invalid outlet distances'));
  }
  return errs;
}

/** A wall or floor picture reference (ADR-145, ADR-146, ADR-208), or none. */
const validImage = (img: unknown) =>
  img === undefined ||
  (isObj(img) &&
    typeof img.id === 'string' &&
    !!img.id &&
    img.id.length <= 200 &&
    typeof img.name === 'string' &&
    img.name.length <= 500 &&
    (img.tileWidth === undefined || isTile(img.tileWidth)) &&
    (img.tileHeight === undefined || isTile(img.tileHeight)) &&
    (img.fit === undefined || isWallRect(img.fit)) &&
    (img.straighten === undefined || isQuad(img.straighten)));

/**
 * Walls for the 3D view (ADR-058): thin boxes just outside the outline, full room height, with door and window
 * openings left as gaps; obstacles as their own boxes. Display only.
 */
export function roomDisplayBoxes(
  r: Room,
  thick = 20,
): { walls: Box[]; wallOf: number[]; inward: Pt[]; obstacles: Box[] } {
  if (outlineIssues(r.outline).length) return { walls: [], wallOf: [], inward: [], obstacles: [] };
  const walls: Box[] = [];
  /** The wall each box belongs to and the way into the room from it (ADR-145: its background, faced inward). */
  const wallOf: number[] = [];
  const inward: Pt[] = [];
  for (let i = 0; i < r.outline.length; i++) {
    const len = wallLength(r, i);
    const open = r.features
      .filter((f) => f.wall === i && (f.kind === 'door' || f.kind === 'window'))
      .map((f) => ({
        a: Math.max(0, f.from),
        b: Math.min(len, f.from + f.width),
        y0: f.kind === 'door' ? 0 : f.sill,
        y1: (f.kind === 'door' ? 0 : f.sill) + f.height,
      }))
      .filter((o) => o.b > o.a)
      .sort((p, q) => p.a - q.a);
    let at = 0;
    const seg = (a: number, b: number, y0: number, y1: number) => {
      if (b > a && y1 > y0) {
        walls.push(wallBox(r, i, a, b - a, -thick, y0, y1 - y0));
        wallOf.push(i);
        const { nx, nz } = frame(r, i);
        inward.push([nx, nz]);
      }
    };
    for (const o of open) {
      seg(at, o.a, 0, r.height);
      seg(o.a, o.b, 0, o.y0);
      seg(o.a, o.b, o.y1, r.height);
      at = Math.max(at, o.b);
    }
    seg(at, len, 0, r.height);
  }
  const obstacles = r.features
    .filter((f) => f.kind === 'obstacle')
    .map((f) => featureBox(r, f))
    .filter((b): b is Box => !!b);
  return { walls, wallOf, inward, obstacles };
}
