/**
 * Editing one mesh node of an imported 3D model (ADR-309): the typed move, turn and scale, and how they compose onto
 * the node's local matrix. Pure arithmetic; imports nothing from React, three or Dexie.
 *
 * Matrix convention: 16 numbers, column-major, as three.js and glTF store a node matrix (translation in elements
 * 12, 13, 14; the node's x, y, z axes are columns 0-2).
 *
 * Composition: `new local = T(move / 1000, in the PARENT frame) · local · R(turn about the node's own y axis) ·
 * S(scale along the node's own axes)`. So the move shifts the node in its parent (whole millimetres become metres),
 * while the turn and the scale act about the node's own origin. A positive turn is counter-clockwise seen from +y
 * (three's `rotation.y`), so a turn of 90 degrees maps +x to -z.
 *
 * Limits are software parameters, not physical facts (ADR-010): a typed value outside them is a problem shown to
 * the user, never clamped silently (ADR-008). Nothing here throws.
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

/** The node's local matrix with the edit applied (see the header for the order). Bad input comes back as a copy. */
export function applyEdit(local: number[], edit: MeshEdit): number[] {
  const m = Array.isArray(local) ? local.slice() : [];
  try {
    const nums = [...edit.move, edit.turnDeg, ...edit.scale];
    if (m.length !== 16 || !m.every(Number.isFinite) || !nums.every(Number.isFinite)) return m;
    const [c, s] = cosSin(edit.turnDeg);
    const out = m.slice();
    for (let r = 0; r < 4; r++) {
      const a0 = m[r]!;
      const a2 = m[8 + r]!;
      out[r] = (c * a0 - s * a2) * edit.scale[0];
      out[4 + r] = m[4 + r]! * edit.scale[1];
      out[8 + r] = (s * a0 + c * a2) * edit.scale[2];
    }
    out[12] = m[12]! + edit.move[0] / 1000;
    out[13] = m[13]! + edit.move[1] / 1000;
    out[14] = m[14]! + edit.move[2] / 1000;
    return out.every(Number.isFinite) ? out : m;
  } catch {
    return m;
  }
}
