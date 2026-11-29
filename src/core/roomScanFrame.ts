/**
 * How a scanned model sits in the room made from it (ADR-146 wall pictures from a GLB). The scan is turned about the
 * vertical axis by `rotationDeg` and shifted by `originM` so its inside corner is the plan's 0, 0; the floor is at
 * `floorM`. Pure: the lazy renderer (src/persist/gltfRoom.ts) only places a camera from what this module computes.
 *
 * Software parameters (not physical facts, ADR-010): `MIN_COVERAGE` is the share of the room's wall length, per axis,
 * that must lie on slice segments for the found shift to be believed; below it `scanOrigin` returns undefined and no
 * wall picture is offered, rather than drawing from a frame that was guessed. `BIN_M` and `MATCH_M` are the histogram
 * bin and the match distance.
 */
import { wallLength, type Pt, type Room } from './room';
import { wallAxes } from './wallPicture';

export interface ScanFrame {
  /** The angle footprintFromSegments reported: scan points were turned by minus this to make the plan axes. */
  rotationDeg: number;
  /** Turned scan x and z (metres) that sit at plan 0, 0. */
  originM: [number, number];
  /** Floor height of the scan (metres). */
  floorM: number;
}

/** A scan point (world x, z in metres) as a plan point in millimetres, not rounded. */
export function worldToPlan(f: ScanFrame, x: number, z: number): [number, number] {
  const p = (f.rotationDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(p), Math.sin(p)];
  return [(x * c + z * s - f.originM[0]) * 1000, (-x * s + z * c - f.originM[1]) * 1000];
}

/** Share of wall length that must match (software parameter, see the header). */
export const MIN_COVERAGE = 0.6;
const BIN_M = 0.005;
const MATCH_M = 0.025;

/**
 * Where the plan's 0, 0 lies in the turned scan, found by laying the room's walls on the slice segments: for each
 * axis, the shift that puts the most wall length on segment positions. Undefined when no shift matches any wall.
 */
export function scanOrigin(
  segments: [number, number, number, number][],
  outline: Pt[],
  rotationDeg: number,
): [number, number] | undefined {
  const p = (rotationDeg * Math.PI) / 180;
  const [c, s] = [Math.cos(p), Math.sin(p)];
  const turn = (x: number, z: number): [number, number] => [x * c + z * s, -x * s + z * c];
  // Position histograms of near-straight segments: bins of 5 mm, weighted by length.
  const hist: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  for (const [x1, z1, x2, z2] of segments) {
    const [ax, az] = turn(x1, z1),
      [bx, bz] = turn(x2, z2);
    const dx = bx - ax,
      dz = bz - az,
      len = Math.hypot(dx, dz);
    if (!(len > 0)) continue;
    // axis 0: a wall at constant x (segment runs along z); axis 1: constant z.
    const axis: 0 | 1 | null =
      Math.abs(dx) <= len * 0.05 ? 0 : Math.abs(dz) <= len * 0.05 ? 1 : null;
    if (axis === null) continue;
    const k = Math.round((axis === 0 ? ax + bx : az + bz) / 2 / BIN_M);
    hist[axis].set(k, (hist[axis].get(k) ?? 0) + len);
  }
  const out: number[] = [];
  for (const axis of [0, 1] as const) {
    const walls: { v: number; len: number }[] = [];
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length];
      if (axis === 0 ? a[0] === b[0] && a[1] !== b[1] : a[1] === b[1] && a[0] !== b[0])
        walls.push({
          v: a[axis] / 1000,
          len: (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) / 1000,
        });
    }
    const candidates = new Set<number>();
    for (const k of hist[axis].keys())
      for (const w of walls) candidates.add(Math.round((k * BIN_M - w.v) * 1000));
    let best = 0,
      bestO: number | undefined;
    for (const cand of [...candidates].sort((a, b) => a - b)) {
      const o = cand / 1000;
      let score = 0,
        sum = 0,
        weight = 0;
      for (const w of walls) {
        let onWall = 0;
        for (const [k, len] of hist[axis]) {
          const d = k * BIN_M - (w.v + o);
          if (Math.abs(d) <= MATCH_M) {
            onWall += len;
            sum += len * (k * BIN_M - w.v);
            weight += len;
          }
        }
        score += Math.min(onWall, w.len);
      }
      if (score > best + 1e-9) {
        best = score;
        bestO = weight ? sum / weight : o;
      }
    }
    const total = walls.reduce((n, w) => n + w.len, 0);
    if (bestO === undefined || !(total > 0) || best / total < MIN_COVERAGE) return undefined;
    out.push(bestO);
  }
  return [out[0], out[1]];
}

/** Wall `i` as a flat picture: the camera frame in plan metres (x, z; y up from the floor), the size it must cover. */
export interface WallView {
  /** Centre of the wall rectangle: x, y (up), z in metres. */
  centre: [number, number, number];
  /** Unit step into the room, and to the right when seen from inside. */
  inward: Pt;
  right: Pt;
  widthM: number;
  heightM: number;
}

export function wallView(room: Room, wall: number): WallView {
  const { left, right, inward } = wallAxes(room, wall);
  const len = wallLength(room, wall);
  return {
    centre: [
      (left[0] + (right[0] * len) / 2) / 1000,
      room.height / 2000,
      (left[1] + (right[1] * len) / 2) / 1000,
    ],
    inward,
    right,
    widthM: len / 1000,
    heightM: room.height / 1000,
  };
}

/**
 * The right-hand direction (x, z) of a camera that looks along minus `inward` with y up: forward × up. A wall picture
 * runs left to right along `right` (src/core/wallPicture.ts), so the two must be equal or the picture is mirrored.
 */
export function cameraRight(inward: Pt): Pt {
  // (−nx, 0, −nz) × (0, 1, 0) = (nz, 0, −nx)
  return [inward[1] + 0, -inward[0] + 0];
}
