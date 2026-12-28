// The 3D view's pure part (ADR-326): the model's panels as boards, and the camera's maths. View only (ADR-014), and
// every size comes from the model (ADR-004). Millimetres; x width, y height, z depth from the back. No expo or
// react-native here.
import { FRONT_ROLES } from '@furniture-builder/core/panelRoles';
import { rotateAbout, type V3 } from '@furniture-builder/core/shape';
import type { Panel } from '@furniture-builder/core/types';

/**
 * One panel as a flat outline pushed through a depth. A point [a, b] of the outline, t along the depth, is at
 * origin + a·u + b·v + t·w; u, v and w are unit and right-handed, so a mesh built this way is not mirrored.
 */
export interface Board {
  id: string;
  materialId: string;
  outline: [number, number][];
  holes: [number, number][][];
  depth: number;
  origin: V3;
  u: V3;
  v: V3;
  w: V3;
}

const rect = (a: number, b: number): [number, number][] => [
  [0, 0],
  [a, 0],
  [a, b],
  [0, b],
];

/** The panel where it lies before any tilt or turn. */
function flatBoard(p: Panel): Board {
  const { x, y, z, w, h, d } = p.box;
  const base = { id: p.id, materialId: p.materialId, holes: [] as [number, number][][] };
  // A moulding (ADR-209): its cross-section [across, up] along the box's length.
  if (p.section && p.section.length >= 3)
    return {
      ...base,
      outline: p.section,
      depth: w,
      origin: [x + w, y, z],
      u: [0, 0, 1],
      v: [0, 1, 0],
      w: [-1, 0, 0],
    };
  const own = p.shape?.kind === 'profile' && p.shape.points.length >= 3 ? p.shape : null;
  const holes = own?.holes ?? [];
  if (p.thicknessAxis === 'x')
    return {
      ...base,
      outline: own?.points ?? rect(h, d),
      holes,
      depth: w,
      origin: [x, y, z],
      u: [0, 1, 0],
      v: [0, 0, 1],
      w: [1, 0, 0],
    };
  // x by z faces down, so this one is pushed from the top downwards.
  if (p.thicknessAxis === 'y')
    return {
      ...base,
      outline: own?.points ?? rect(w, d),
      holes,
      depth: h,
      origin: [x, y + h, z],
      u: [1, 0, 0],
      v: [0, 0, 1],
      w: [0, -1, 0],
    };
  return {
    ...base,
    outline: own?.points ?? rect(w, h),
    holes,
    depth: d,
    origin: [x, y, z],
    u: [1, 0, 0],
    v: [0, 1, 0],
    w: [0, 0, 1],
  };
}

const ZERO: V3 = [0, 0, 0];

/** The board turned about the line along `axis` through `pivot`. */
const turned = (b: Board, axis: 'x' | 'y' | 'z', deg: number, pivot: V3): Board => ({
  ...b,
  origin: rotateAbout(b.origin, axis, deg, pivot),
  u: rotateAbout(b.u, axis, deg, ZERO),
  v: rotateAbout(b.v, axis, deg, ZERO),
  w: rotateAbout(b.w, axis, deg, ZERO),
});

/** A panel placed: its shape, its tilt (ADR-040), then its piece's angle (ADR-121). */
function boardOf(p: Panel): Board {
  let board = flatBoard(p);
  const s = p.shape;
  if (s?.kind === 'tilt')
    board = turned(board, s.axis, s.angleDeg, [
      p.box.x + s.pivot[0],
      p.box.y + s.pivot[1],
      p.box.z + s.pivot[2],
    ]);
  const yaw = p.box.yaw;
  return yaw ? turned(board, 'y', yaw.deg, [yaw.cx, 0, yaw.cz]) : board;
}

/** The boards to draw; `inside` leaves out doors and drawer fronts. */
export const boards = (panels: readonly Panel[], inside: boolean): Board[] =>
  panels.filter((p) => !(inside && FRONT_ROLES.has(p.role))).map(cachedBoard);

// One board object per panel, so turning the view does not rebuild the meshes.
const made = new WeakMap<Panel, Board>();
function cachedBoard(panel: Panel): Board {
  let board = made.get(panel);
  if (!board) made.set(panel, (board = boardOf(panel)));
  return board;
}

/** A worktop's rounded or bevelled edge (ADR-209) is not drawn: such a board has a square edge here. */
export const hasShapedEdge = (panels: readonly Panel[]): boolean =>
  panels.some((p) => !!p.edgeProfile);

export interface Sphere {
  centre: V3;
  radius: number;
}

/** A sphere around the box that holds every board. */
export function boundingSphere(list: readonly Board[]): Sphere {
  const lo: V3 = [Infinity, Infinity, Infinity];
  const hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const b of list)
    for (const [a, c] of b.outline)
      for (const t of [0, b.depth])
        for (const i of [0, 1, 2] as const) {
          const at = b.origin[i] + a * b.u[i] + c * b.v[i] + t * b.w[i];
          lo[i] = Math.min(lo[i], at);
          hi[i] = Math.max(hi[i], at);
        }
  if (lo[0] > hi[0]) return { centre: [0, 0, 0], radius: 1000 };
  return {
    centre: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    radius: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 || 1000,
  };
}

/** The camera round the model: angles in radians (yaw 0 = from the front) and distance as a share of the fitted one. */
export interface Orbit {
  yaw: number;
  pitch: number;
  zoom: number;
}

export const HOME: Orbit = { yaw: 0.5, pitch: 0.3, zoom: 1 };
/** The camera's vertical angle of view, degrees. */
export const FOV = 35;

const RADIANS_PER_POINT = 0.01;
const within = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** A one-finger drag by (dx, dy) screen points: the model follows the finger. */
export const orbitBy = (o: Orbit, dx: number, dy: number): Orbit => ({
  ...o,
  yaw: o.yaw - dx * RADIANS_PER_POINT,
  pitch: within(o.pitch + dy * RADIANS_PER_POINT, -1.4, 1.4),
});

/** A pinch: `ratio` is the fingers' distance now over before; apart comes closer. */
export const zoomBy = (o: Orbit, ratio: number): Orbit =>
  ratio > 0 ? { ...o, zoom: within(o.zoom / ratio, 0.25, 3) } : o;

/** How far the camera is when the whole sphere just fits a view of this width over height. */
export function fitDistance(radius: number, aspect: number): number {
  const half = (FOV * Math.PI) / 360;
  return radius / Math.sin(Math.min(half, Math.atan(Math.tan(half) * aspect)));
}

export function cameraAt(o: Orbit, sphere: Sphere, aspect: number) {
  const distance = fitDistance(sphere.radius, aspect) * o.zoom;
  const flat = distance * Math.cos(o.pitch);
  const [x, y, z] = sphere.centre;
  return {
    position: [
      x + flat * Math.sin(o.yaw),
      y + distance * Math.sin(o.pitch),
      z + flat * Math.cos(o.yaw),
    ] as V3,
    near: distance / 100,
    far: distance + sphere.radius * 4,
  };
}
