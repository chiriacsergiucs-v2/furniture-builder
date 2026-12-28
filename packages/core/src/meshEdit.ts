/**
 * Editing one mesh node of an imported 3D model (ADR-309): the typed move, turn and scale, and how they compose onto
 * the node's local matrix. Pure arithmetic; imports nothing from React, three or Dexie.
 *
 * Matrix convention: 16 numbers, column-major, as three.js and glTF store a node matrix (translation in elements
 * 12, 13, 14; the node's x, y, z axes are columns 0-2).
 *
 * Composition (translation, rotation and scale are edited one by one, never as a matrix product, so the result is
 * always exactly a translation, a rotation and a scale, with no shear): the node's matrix is split into T (column 3),
 * S (the lengths of the three axis columns, the x one negative when the node is mirrored) and R (the normalised
 * columns); then `T' = T + move / 1000` in the PARENT's axes (whole millimetres become metres), `R' = R · Ry(turn)`
 * about the node's OWN vertical axis, `S' = S ⊙ scale` along the node's OWN axes. A positive turn is counter-clockwise
 * seen from +y (three's `rotation.y`), so a turn of 90 degrees maps +x to -z. A matrix that already has shear, or an
 * axis of zero length, cannot be split: it is returned unchanged with a problem.
 *
 * Limits are software parameters, not physical facts (ADR-010): a typed value outside them is a problem shown to
 * the user, never clamped silently (ADR-008). Nothing here throws.
 *
 * Delete, hide and recolour (G-633): `leftOut` says which nodes the new file leaves out (a deleted or hidden node takes
 * its whole subtree with it: core glTF has no node visibility and three.js reads none, so a hidden node is left out of
 * the file, as three's exporter does with `onlyVisible`), and `parseColour` reads a typed base colour.
 */
import { t } from '@furniture-builder/i18n';

/** Smallest and largest scale factor accepted (software parameters). */
const MIN_SCALE = 0.001;
const MAX_SCALE = 1000;
/** Largest move along one axis, in whole millimetres (software parameter). */
const MAX_MOVE_MM = 1_000_000;
/** Largest turn, in whole degrees (software parameter; only the value modulo 360 matters). */
const MAX_TURN_DEG = 360_000;

export interface MeshEdit {
  /** Whole millimetres along the model's x, y, z. */
  move: [number, number, number];
  /** Whole degrees about the vertical (y) axis. */
  turnDeg: number;
  /** Factors above 0 along x, y, z. */
  scale: [number, number, number];
}

export type EditField = 'moveX' | 'moveY' | 'moveZ' | 'turn' | 'scaleX' | 'scaleY' | 'scaleZ';

export const NEUTRAL_EDIT: MeshEdit = { move: [0, 0, 0], turnDeg: 0, scale: [1, 1, 1] };

export function isNeutral(edit: MeshEdit): boolean {
  return edit.move.every((v) => v === 0) && edit.turnDeg === 0 && edit.scale.every((v) => v === 1);
}

type Problem = { field: EditField; text: string };

const INT = /^[+-]?\d+$/;
const DEC = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

const clean = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : v == null ? '' : '\u0000';

function whole(
  raw: unknown,
  neutral: number,
  max: number,
  field: EditField,
  name: 'Move' | 'Turn',
  out: Problem[],
) {
  const s = clean(raw);
  if (s === '') return neutral;
  if (!INT.test(s)) {
    out.push({
      field,
      text:
        name === 'Move'
          ? t('Move must be a whole number of millimetres.')
          : t('Turn must be a whole number of degrees.'),
    });
    return neutral;
  }
  const n = Number(s);
  if (!Number.isFinite(n) || Math.abs(n) > max) {
    out.push({
      field,
      text:
        name === 'Move'
          ? t('Move must be within ±{max} mm.', { max: String(max) })
          : t('Turn must be within ±{max} degrees.', { max: String(max) }),
    });
    return neutral;
  }
  return n === 0 ? 0 : n;
}

function factor(raw: unknown, field: EditField, out: Problem[]) {
  const s = clean(raw).replace(',', '.');
  if (s === '') return 1;
  const n = DEC.test(s) ? Number(s) : NaN;
  if (!Number.isFinite(n) || n <= 0) {
    out.push({ field, text: t('Scale must be a number above 0.') });
    return 1;
  }
  if (n < MIN_SCALE || n > MAX_SCALE) {
    out.push({
      field,
      text: t('Scale must be between {min} and {max}.', {
        min: String(MIN_SCALE),
        max: String(MAX_SCALE),
      }),
    });
    return 1;
  }
  return n;
}

/** Reads the typed fields. An empty field is the neutral value; every problem is returned, none is rounded away. */
export function parseEdit(input: {
  move: [string, string, string];
  turn: string;
  scale: [string, string, string];
}): { ok: true; edit: MeshEdit } | { ok: false; problems: { field: EditField; text: string }[] } {
  const problems: Problem[] = [];
  try {
    const mv = input?.move as unknown[] | undefined;
    const sc = input?.scale as unknown[] | undefined;
    const mf: EditField[] = ['moveX', 'moveY', 'moveZ'];
    const sf: EditField[] = ['scaleX', 'scaleY', 'scaleZ'];
    const move = mf.map((f, i) => whole(mv?.[i], 0, MAX_MOVE_MM, f, 'Move', problems)) as [
      number,
      number,
      number,
    ];
    const turnDeg = whole(input?.turn, 0, MAX_TURN_DEG, 'turn', 'Turn', problems);
    const scale = sf.map((f, i) => factor(sc?.[i], f, problems)) as [number, number, number];
    if (problems.length === 0) return { ok: true, edit: { move, turnDeg, scale } };
  } catch {
    problems.push({ field: 'turn', text: t('The values could not be read.') });
  }
  return { ok: false, problems };
}

/** Exact cosine and sine, so quarter turns give exact matrices. */
function cosSin(deg: number): [number, number] {
  const d = ((deg % 360) + 360) % 360;
  if (d === 0) return [1, 0];
  if (d === 90) return [0, 1];
  if (d === 180) return [-1, 0];
  if (d === 270) return [0, -1];
  const r = (d * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
}

const EPS = 1e-9;
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/**
 * The node's local matrix with the edit applied (see the header for the order), or the problem that stops it: values
 * that are not finite, a matrix that is not a 4x4 transform, a zero-length axis, or shear. Never throws.
 */
export function tryEdit(
  local: number[],
  edit: MeshEdit,
): { ok: true; matrix: number[] } | { ok: false; problem: string } {
  const bad = (problem: string) => ({ ok: false as const, problem });
  try {
    const m = local;
    const nums = [...edit.move, edit.turnDeg, ...edit.scale];
    if (
      !Array.isArray(m) ||
      m.length !== 16 ||
      !m.every(Number.isFinite) ||
      !nums.every(Number.isFinite)
    )
      return bad(t('The values could not be read.'));
    if (
      Math.abs(m[3]!) > EPS ||
      Math.abs(m[7]!) > EPS ||
      Math.abs(m[11]!) > EPS ||
      Math.abs(m[15]! - 1) > EPS
    )
      return bad(t('This node has a transform that cannot be edited here (shear or no size).'));
    const cols = [0, 4, 8].map((o) => [m[o]!, m[o + 1]!, m[o + 2]!]);
    const len = cols.map((c) => Math.hypot(c[0]!, c[1]!, c[2]!));
    if (len.some((l) => !(l > EPS)))
      return bad(t('This node has a transform that cannot be edited here (shear or no size).'));
    const [c0, c1, c2] = cols as [number[], number[], number[]];
    const det =
      c0[0]! * (c1[1]! * c2[2]! - c1[2]! * c2[1]!) -
      c0[1]! * (c1[0]! * c2[2]! - c1[2]! * c2[0]!) +
      c0[2]! * (c1[0]! * c2[1]! - c1[1]! * c2[0]!);
    // A mirrored node keeps its mirror on the x axis.
    const sc = [det < 0 ? -len[0]! : len[0]!, len[1]!, len[2]!];
    const r = cols.map((c, i) => c.map((v) => v / sc[i]!));
    // Rotation columns must be orthonormal; otherwise the matrix has shear.
    if (
      Math.abs(dot(r[0]!, r[1]!)) > 1e-6 ||
      Math.abs(dot(r[0]!, r[2]!)) > 1e-6 ||
      Math.abs(dot(r[1]!, r[2]!)) > 1e-6
    )
      return bad(t('This node has a transform that cannot be edited here (shear or no size).'));
    const [c, s] = cosSin(edit.turnDeg);
    const out = m.slice();
    for (let k = 0; k < 3; k++) {
      out[k] = (c * r[0]![k]! - s * r[2]![k]!) * (sc[0]! * edit.scale[0]);
      out[4 + k] = r[1]![k]! * (sc[1]! * edit.scale[1]);
      out[8 + k] = (s * r[0]![k]! + c * r[2]![k]!) * (sc[2]! * edit.scale[2]);
    }
    out[12] = m[12]! + edit.move[0] / 1000;
    out[13] = m[13]! + edit.move[1] / 1000;
    out[14] = m[14]! + edit.move[2] / 1000;
    return out.every(Number.isFinite)
      ? { ok: true, matrix: out }
      : bad(t('The values could not be read.'));
  } catch {
    return bad(t('The values could not be read.'));
  }
}

/** `tryEdit`'s matrix, or an unchanged copy of the input when there is a problem. */
export function applyEdit(local: number[], edit: MeshEdit): number[] {
  const r = tryEdit(local, edit);
  return r.ok ? r.matrix : Array.isArray(local) ? local.slice() : [];
}

/**
 * The nodes the new file leaves out, as two sorted id lists: `deleted` (the node or an ancestor is deleted) and `hidden`
 * (not deleted, but the node or an ancestor is hidden). `parents[id]` is the parent's id, or null for a top-level node.
 * A parent id that is not a node, or a loop, ends the walk up; nothing throws.
 */
export function leftOut(
  parents: readonly (number | null)[],
  deleted: Iterable<number>,
  hidden: Iterable<number>,
): { deleted: number[]; hidden: number[] } {
  const out = { deleted: [] as number[], hidden: [] as number[] };
  try {
    const del = new Set(deleted);
    const hid = new Set(hidden);
    for (let id = 0; id < parents.length; id++) {
      let gone = false;
      let off = false;
      const seen = new Set<number>();
      for (
        let at: number | null | undefined = id;
        typeof at === 'number' && at >= 0 && at < parents.length && !seen.has(at);
        at = parents[at]
      ) {
        seen.add(at);
        if (del.has(at)) gone = true;
        if (hid.has(at)) off = true;
      }
      if (gone) out.deleted.push(id);
      else if (off) out.hidden.push(id);
    }
  } catch {
    // Input that cannot be read leaves nothing out.
    return { deleted: [], hidden: [] };
  }
  return out;
}

const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f]{3})$/i;

/** A typed base colour, `#rrggbb` or `#rgb` (the # may be left out), as lower-case `#rrggbb`; anything else is a problem. */
export function parseColour(
  raw: unknown,
): { ok: true; hex: string } | { ok: false; problem: string } {
  const s = typeof raw === 'string' ? raw.trim() : '';
  const six = HEX6.exec(s)?.[1];
  if (six) return { ok: true, hex: `#${six.toLowerCase()}` };
  const short = HEX3.exec(s)?.[1];
  if (short)
    return {
      ok: true,
      hex: `#${[...short.toLowerCase()].map((c) => c + c).join('')}`,
    };
  return { ok: false, problem: t('A colour must be written as #rrggbb, for example #c8a27a.') };
}

/**
 * The panel that replaces a mesh (G-633): a box with the size and centre of the mesh's own bounding box, in the mesh's
 * own (local) units, so the node's move, turn and scale still apply to it. A box that is empty or not finite is a
 * problem; a flat mesh gives a box of zero thickness on that axis. Nothing throws.
 */
export function panelBox(
  min: readonly number[],
  max: readonly number[],
):
  | { ok: true; size: [number, number, number]; centre: [number, number, number] }
  | { ok: false; problem: string } {
  const bad = { ok: false as const, problem: t('This mesh has no size to replace with a panel.') };
  try {
    if (min?.length !== 3 || max?.length !== 3) return bad;
    const size = [0, 1, 2].map((i) => max[i]! - min[i]!) as [number, number, number];
    const centre = [0, 1, 2].map((i) => (max[i]! + min[i]!) / 2) as [number, number, number];
    if (![...size, ...centre].every(Number.isFinite) || size.some((v) => v < 0)) return bad;
    if (size.every((v) => v === 0)) return bad;
    return { ok: true, size, centre };
  } catch {
    return bad;
  }
}
