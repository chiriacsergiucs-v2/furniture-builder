/**
 * Room creation by typed walls and wall editing (ADR-308): pure functions over the room's outline. Every wall stays
 * parallel to x or z (ADR-059), corners are whole mm (ADR-003), nothing here throws or clamps (ADR-008): an edit that
 * cannot be made returns the room unchanged with a `reason`; an edit that makes a bad outline is returned as made
 * and `outlineIssues` names the problem. Placed pieces are never moved by a wall edit; `roomChecks` judges them.
 */
import { t } from '@furniture-builder/i18n';
import type { Mm } from './types';
import {
  closeOutline,
  outlineIssues,
  wallEnds,
  wallInward,
  wallLength,
  type Pt,
  type Room,
  type RoomFeature,
  type WallFinish,
} from './room';

/** Snap step for wall lengths and wall moves, mm (ADR-308 default; the user can type any whole mm). */
const WALL_STEP: Mm = 10;

/** The result of a wall edit: the room, and why nothing changed when it did not. */
interface RoomEdit {
  room: Room;
  reason?: string;
  /** The index, in the edited room, of the wall that was edited (moving a wall can add step walls before it). */
  wall?: number;
}

const same = (a: Pt, b: Pt) => a[0] === b[0] && a[1] === b[1];
const dirOf = (a: Pt, b: Pt): Pt => [Math.sign(b[0] - a[0]) + 0, Math.sign(b[1] - a[1]) + 0];
const parallel = (u: Pt, v: Pt) => u[0] * v[0] + u[1] * v[1] !== 0;

/** An edited room: the shape tag no longer matches the walls, so it goes (as `setWallLength` does). */
function edited(r: Room, outline: Pt[], features: RoomFeature[], walls?: WallFinish[]): Room {
  const { shape: _shape, walls: _walls, ...rest } = r;
  void _shape;
  void _walls;
  return { ...rest, outline, features, ...(walls?.length ? { walls } : {}) };
}

/** `v` rounded to the wall step. */
export const snapStep = (v: number, step: Mm = WALL_STEP): Mm => Math.round(v / step) * step || 0;

/** Which way round the corners go: the sign of the enclosed area. */
const winding = (o: Pt[]) =>
  Math.sign(
    o.reduce((sum, a, k) => {
      const b = o[(k + 1) % o.length];
      return sum + a[0] * b[1] - b[0] * a[1];
    }, 0),
  );

/**
 * Move wall `i` sideways by `delta` mm along the way into the room (positive = into the room, so the room shrinks;
 * negative = out). The wall keeps its length: its two corners slide along the neighbouring walls, which grow or
 * shrink. Where a neighbour runs the same way as the wall (after a split), the corner stays and a short step wall is
 * added instead of tilting the neighbour. Features on the wall move with it; features on the neighbours keep their
 * place in the room; free obstacles stay. Never moves a piece. Refused, with a reason, when a neighbour's feature would
 * end up before its wall's new start (a room like that does not validate, so the saved project would not open).
 */
export function moveWall(r: Room, i: number, delta: Mm): RoomEdit {
  const n = r.outline.length;
  if (!Number.isInteger(delta))
    return { room: r, reason: t('Move a wall by a whole number of mm.') };
  if (i < 0 || i >= n || outlineIssues(r.outline).length) return { room: r, reason: undefined };
  if (!delta) return { room: r };
  const [a, b] = wallEnds(r, i);
  const along = dirOf(a, b);
  const [nx, nz] = wallInward(r, i);
  const shift: Pt = [nx * delta, nz * delta];
  const prev = r.outline[(i - 1 + n) % n],
    next = r.outline[(i + 2) % n];
  const stepA = parallel(dirOf(prev, a), along),
    stepB = parallel(dirOf(b, next), along);
  const moved = (p: Pt): Pt => [p[0] + shift[0], p[1] + shift[1]];

  const outline: Pt[] = [];
  /** Old wall index → index of the wall that now starts where the old one did. */
  const newIndex: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = r.outline[k];
    if (k === i) {
      if (stepA) outline.push(p);
      newIndex[k] = outline.length;
      outline.push(moved(p));
    } else if (k === (i + 1) % n) {
      outline.push(moved(p));
      if (stepB) outline.push(p);
      newIndex[k] = outline.length - 1;
    } else {
      newIndex[k] = outline.length;
      outline.push(p);
    }
  }

  // Moved past the opposite wall, the room comes out mirrored: square walls, so nothing else would refuse it.
  if (!outlineIssues(outline).length && winding(outline) !== winding(r.outline))
    return { room: r, reason: t('A wall cannot move past the other walls.') };

  // A neighbour's start corner moved: its features keep their place in the room, so `from` follows.
  const nextWall = (i + 1) % n;
  const features = r.features.map((f): RoomFeature => {
    if (f.wall === null || f.wall < 0 || f.wall >= n) return f;
    const wall = newIndex[f.wall];
    if (f.wall === nextWall && !stepB) {
      const d = dirOf(b, next);
      return { ...f, wall, from: f.from - (shift[0] * d[0] + shift[1] * d[1]) };
    }
    return { ...f, wall };
  });
  const cut = features.find((f) => f.from < 0);
  if (cut)
    return {
      room: r,
      reason: t('{name} would be left before the start of its wall. Move it first.', {
        name: cut.label,
      }),
    };
  const walls = r.walls
    ?.filter((w) => w.wall >= 0 && w.wall < n)
    .map((w): WallFinish => ({ ...w, wall: newIndex[w.wall] }));
  return { room: edited(r, outline, features, walls), wall: newIndex[i] };
}

/**
 * Add a corner on wall `i`, `at` mm from its start, so the two halves can be moved on their own (a step, a notch).
 * Refused, with a reason, when `at` is not inside the wall, when a door, window, pipe, outlet or obstacle spans the
 * cut, or when the wall carries a picture (a picture's fit cannot be cut in two without losing part of it).
 * A plain wall colour is kept on both halves.
 */
export function splitWall(r: Room, i: number, at: Mm): RoomEdit {
  const n = r.outline.length;
  if (i < 0 || i >= n || outlineIssues(r.outline).length) return { room: r };
  const len = wallLength(r, i);
  if (!Number.isInteger(at) || at <= 0 || at >= len)
    return {
      room: r,
      reason: t('Split inside the wall: a whole number of mm above 0 and below {len}.', { len }),
    };
  const span = r.features.find((f) => f.wall === i && f.from < at && f.from + f.width > at);
  if (span)
    return {
      room: r,
      reason: t('{name} is across that point. Move it or split elsewhere.', { name: span.label }),
    };
  if (r.walls?.some((w) => w.wall === i && w.image))
    return { room: r, reason: t('Remove the picture on this wall first.') };
  const [a, b] = wallEnds(r, i);
  const d = dirOf(a, b);
  const cut: Pt = [a[0] + d[0] * at, a[1] + d[1] * at];
  const outline = [...r.outline.slice(0, i + 1), cut, ...r.outline.slice(i + 1)];
  const features = r.features.map((f): RoomFeature => {
    if (f.wall === null || f.wall < 0 || f.wall >= n) return f;
    if (f.wall > i) return { ...f, wall: f.wall + 1 };
    if (f.wall === i && f.from >= at) return { ...f, wall: i + 1, from: f.from - at };
    return f;
  });
  const walls: WallFinish[] = [];
  for (const w of r.walls ?? []) {
    if (w.wall > i) walls.push({ ...w, wall: w.wall + 1 });
    else if (w.wall === i) walls.push(w, { ...w, wall: i + 1 });
    else walls.push(w);
  }
  return { room: edited(r, outline, features, walls), wall: i };
}

/** True when walls `i` and `i + 1` run the same way, so the corner between them can be removed. */
export function canMergeWalls(r: Room, i: number): boolean {
  const n = r.outline.length;
  if (n < 5 || i < 0 || i >= n || outlineIssues(r.outline).length) return false;
  const [a, b] = wallEnds(r, i);
  const c = r.outline[(i + 2) % n];
  return dirOf(a, b)[0] === dirOf(b, c)[0] && dirOf(a, b)[1] === dirOf(b, c)[1];
}

/**
 * Remove the corner between wall `i` and wall `i + 1` when they run the same way: the two become one wall. Features
 * and a plain colour of the second part join the first; refused, with a reason, when the walls do not line up, the
 * room would have fewer than four walls, or both parts carry different backgrounds (nothing is dropped silently).
 */
export function mergeWalls(r: Room, i: number): RoomEdit {
  const n = r.outline.length;
  if (!canMergeWalls(r, i))
    return { room: r, reason: t('Only two walls in a straight line can be joined.') };
  const j = (i + 1) % n;
  const fa = r.walls?.find((w) => w.wall === i),
    fb = r.walls?.find((w) => w.wall === j);
  const sameFinish = fa?.colour === fb?.colour && !fa?.image && !fb?.image;
  if ((fa || fb) && !sameFinish)
    return {
      room: r,
      reason: t('The two walls have different backgrounds. Make them the same first.'),
    };
  const firstLen = wallLength(r, i);
  const outline = r.outline.filter((_, k) => k !== j);
  const wallAfter = (w: number) => (w > j ? w - 1 : w);
  const features = r.features.map((f): RoomFeature => {
    if (f.wall === null || f.wall < 0 || f.wall >= n) return f;
    if (f.wall === j) return { ...f, wall: wallAfter(i), from: f.from + firstLen };
    return { ...f, wall: wallAfter(f.wall) };
  });
  const walls = (r.walls ?? [])
    .filter((w) => w.wall !== j)
    .map((w): WallFinish => ({ ...w, wall: wallAfter(w.wall) }));
  return { room: edited(r, outline, features, walls), wall: wallAfter(i) };
}

/** One typed wall of a room being walked: its length, and the turn at its end. */
export interface WalkStep {
  length: Mm;
  turn: 'left' | 'right';
}

/**
 * The outline of a room typed wall by wall, the way it is measured with a tape (ADR-308): the first wall runs along
 * x from the back-left corner, each wall turns left or right at its end (plan view, x right, z down), and the
 * wall that closes the room is the one left over, not typed. A closing corner is added when the last typed wall does
 * not line up with the start. `issues` names every problem; a length that is not whole mm above 0 is reported and
 * skipped, never rounded.
 */
export function walkOutline(steps: readonly WalkStep[]): { outline: Pt[]; issues: string[] } {
  const issues: string[] = [];
  const pts: Pt[] = [[0, 0]];
  let dir: Pt = [1, 0];
  steps.forEach((s, k) => {
    if (!Number.isInteger(s.length) || s.length <= 0) {
      issues.push(t('Wall {n} must be a whole number of mm above 0.', { n: k + 1 }));
      return;
    }
    const p = pts[pts.length - 1];
    pts.push([p[0] + dir[0] * s.length, p[1] + dir[1] * s.length]);
    // Plan y points down: a right turn from +x goes to +z.
    dir = s.turn === 'right' ? [-dir[1], dir[0]] : [dir[1], -dir[0]];
  });
  if (pts.length >= 3 && same(pts[pts.length - 1], pts[0])) pts.pop();
  const outline = closeOutline(pts);
  if (!issues.length) issues.push(...outlineIssues(outline));
  return { outline, issues };
}
