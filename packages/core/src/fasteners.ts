/**
 * Fastener counts (ADR-074): how many joints, shelf pins, backs, hanging brackets, worktops and pieces on a plinth
 * the model has, counted from its panels and scheduled hardware. The app counts; it never names a screw, dowel,
 * length, spacing or load (ADR-010). What the user fixes each joint type with, and how many per joint, is the
 * user's own fastener list, saved on this device. Every line is labelled guidance.
 */
import { onLang, t } from '@furniture-builder/i18n';
import { pt, type PrintKey } from '@furniture-builder/i18n/print';
import { buildModel } from './build';
import type { CutRow } from './cutlist';
import type { RunPart } from './projectDoc';
import type { ShopLine } from './shopping-types';
import { AXES, inPlaneAxes } from './geometry';
import { FRAME_ROLES } from './panelRoles';
import type { Axis, Box, FurnitureModel, Mm, Panel, PanelRole } from './types';

export type JointType =
  'carcass-joint' | 'shelf-pin' | 'back-fixing' | 'hanging-point' | 'worktop-fixing' | 'foot';

export interface JointInfo {
  id: JointType;
  /** Name in the fastener list and on the Hardware tab. */
  title: string;
  /** Shopping-list name of the line ("Joint fixings: 48 joints"). */
  line: string;
  /** What is counted, singular and plural. */
  one: string;
  many: string;
  /** How it is counted, shown as guidance. */
  how: string;
}

/** Default joint types (ADR-074 open question, default list). */
export const JOINTS: JointInfo[] = [
  {
    id: 'carcass-joint',
    get title() {
      return t('Carcass joint');
    },
    get line() {
      return t('Joint fixings');
    },
    one: 'joint',
    many: 'joints',
    get how() {
      return t(
        'each place two carcass boards meet: sides, top, bottom, dividers, fixed shelves, rails',
      );
    },
  },
  {
    id: 'shelf-pin',
    get title() {
      return t('Shelf pin');
    },
    get line() {
      return t('Shelf pins');
    },
    one: 'pin',
    many: 'pins',
    get how() {
      return t('the shelf pins and supports in the hardware schedule');
    },
  },
  {
    id: 'back-fixing',
    get title() {
      return t('Back fixing');
    },
    get line() {
      return t('Back fixings');
    },
    one: 'back',
    many: 'backs',
    get how() {
      return t('each back panel, fixed round its perimeter');
    },
  },
  {
    id: 'hanging-point',
    get title() {
      return t('Hanging point');
    },
    get line() {
      return t('Hanging point fixings');
    },
    one: 'bracket',
    many: 'brackets',
    get how() {
      return t('each hanging bracket of a wall-hung piece');
    },
  },
  {
    id: 'worktop-fixing',
    get title() {
      return t('Worktop fixing');
    },
    get line() {
      return t('Worktop fixings');
    },
    one: 'worktop',
    many: 'worktops',
    get how() {
      return t('each worktop, run or desk top');
    },
  },
  {
    id: 'foot',
    get title() {
      return t('Foot');
    },
    get line() {
      return t('Feet');
    },
    one: 'piece on a plinth',
    many: 'pieces on a plinth',
    get how() {
      return t('each piece standing on a plinth');
    },
  },
];
export const JOINT_BY_ID = new Map(JOINTS.map((j) => [j.id, j]));

export interface FastenerCount {
  joint: JointType;
  count: number;
  /** Back perimeter or worktop length in mm, for the line's detail; 0 when not meaningful. */
  lengthMm: Mm;
}

/** The user's fastener for one joint type: their own name and how many per joint. */
export interface FastenerChoice {
  joint: JointType;
  name: string;
  /** Whole number ≥ 1. */
  per: number;
  /**
   * Carcass joints (ADR-209): mm from each end of a joint to the first and last fixing, typed by the user (no default,
   * ADR-010). Only with it are drilling positions drawn. Saved on this device with the choice.
   */
  edge?: Mm;
  /**
   * Back fixings (G-439): the largest gap in mm between two fixings along each side of a back, typed by the user (no
   * default, ADR-010). With `edge` (mm in from the back's edges) it draws the back's drilling positions. Saved on this
   * device with the choice.
   */
  spacing?: Mm;
}

/** Boards that are screwed or doweled to each other in a carcass. Fronts, backs, plinths, drawer boxes and worktops are not. */
const JOINED = new Set<PanelRole>([
  'side',
  'top',
  'bottom',
  'divider',
  'shelf',
  'rail',
  'gable',
  'modesty',
]);

const span = (b: Box, a: 0 | 1 | 2): [number, number] =>
  a === 0 ? [b.x, b.x + b.w] : a === 1 ? [b.y, b.y + b.h] : [b.z, b.z + b.d];

/** The axis two boxes touch on, when they meet with an area (touch on one axis, overlap on the other two). */
function contactAxis(a: Box, b: Box): Axis | null {
  let touch: Axis | null = null;
  for (const ax of [0, 1, 2] as const) {
    const [a0, a1] = span(a, ax),
      [b0, b1] = span(b, ax);
    const overlap = Math.min(a1, b1) - Math.max(a0, b0);
    if (overlap > 0) continue;
    if (overlap < 0 || touch) return null;
    touch = AXES[ax];
  }
  return touch;
}

/** A joint: one board's edge or face against another board's face (two edges butted together are not one). */
const isJoint = (a: Panel, b: Panel): boolean => {
  const ax = contactAxis(a.box, b.box);
  return ax !== null && (a.thicknessAxis === ax || b.thicknessAxis === ax);
};

const perimeter = (p: Panel): Mm => {
  const [u, v] =
    p.thicknessAxis === 'x'
      ? [p.box.h, p.box.d]
      : p.thicknessAxis === 'y'
        ? [p.box.w, p.box.d]
        : [p.box.w, p.box.h];
  return 2 * (u + v);
};

/**
 * Counts for one piece (ADR-074), from its model: carcass joints are pairs of carcass boards that meet edge or face
 * to face; adjustable shelves (with scheduled shelf pins) and frame members are left out of them.
 */
/** The pairs of carcass boards that meet edge or face to face (ADR-074); the assembly steps share them (ADR-174). */
export function carcassJointPairs(model: FurnitureModel): [Panel, Panel][] {
  const pinned = new Set(model.hardware.filter((h) => h.kind === 'shelf-pin').map((h) => h.nodeId));
  // In frame furniture, rails are frame members too (ADR-038), joined by the maker's own joinery.
  const frame = model.panels.some((p) => FRAME_ROLES.has(p.role));
  const joined = model.panels.filter(
    (p) =>
      JOINED.has(p.role) &&
      !(frame && p.role === 'rail') &&
      !(p.role === 'shelf' && pinned.has(p.nodeId)) &&
      !p.shape,
  );
  const out: [Panel, Panel][] = [];
  for (let i = 0; i < joined.length; i++)
    for (let j = i + 1; j < joined.length; j++)
      if (isJoint(joined[i], joined[j])) out.push([joined[i], joined[j]]);
  return out;
}

export function fastenerCounts(model: FurnitureModel): FastenerCount[] {
  const joints = carcassJointPairs(model).length;
  const hw = (kind: string) =>
    model.hardware.reduce((n, h) => n + (h.kind === kind ? h.quantity : 0), 0);
  const backs = model.panels.filter((p) => p.role === 'back');
  const worktops = model.panels.filter((p) => p.role === 'worktop');
  return [
    { joint: 'carcass-joint', count: joints, lengthMm: 0 },
    { joint: 'shelf-pin', count: hw('shelf-pin'), lengthMm: 0 },
    {
      joint: 'back-fixing',
      count: backs.length,
      lengthMm: backs.reduce((s, p) => s + perimeter(p), 0),
    },
    { joint: 'hanging-point', count: hw('wall-bracket'), lengthMm: 0 },
    {
      joint: 'worktop-fixing',
      count: worktops.length,
      lengthMm: worktops.reduce((s, p) => s + Math.max(p.box.w, p.box.d), 0),
    },
    {
      joint: 'foot',
      count: model.panels.some((p) => p.role === 'plinth') ? 1 : 0,
      lengthMm: 0,
    },
  ];
}

/** Adds counts of the same joint type. */
function addCounts(lists: { counts: FastenerCount[]; times: number }[]): FastenerCount[] {
  return JOINTS.map((j) => {
    let count = 0,
      lengthMm = 0;
    for (const { counts, times } of lists)
      for (const c of counts)
        if (c.joint === j.id) {
          count += c.count * times;
          lengthMm += c.lengthMm * times;
        }
    return { joint: j.id, count, lengthMm };
  });
}

/** Counts per design object, so moving one piece on the plan does not rebuild every piece. */
const cache = new WeakMap<object, FastenerCount[]>();
function designCounts(d: Parameters<typeof buildModel>[0]): FastenerCount[] {
  let c = cache.get(d);
  if (!c) cache.set(d, (c = fastenerCounts(buildModel(d))));
  return c;
}

/**
 * Counts for a whole project: each piece's own counts times its quantity, plus worktops that are run parts. A run
 * plinth replaces the pieces' own plinths, but each piece still stands on it, so feet stay counted per piece.
 */
export function projectFastenerCounts(project: {
  items: { design: Parameters<typeof buildModel>[0]; quantity: number }[];
  runParts?: RunPart[];
}): FastenerCount[] {
  const runWorktops = (project.runParts ?? []).filter((rp) => rp.kind === 'worktop');
  return addCounts([
    ...project.items.map((i) => ({
      counts: designCounts(i.design),
      times: i.quantity,
    })),
    {
      counts: [
        {
          joint: 'worktop-fixing',
          count: runWorktops.length,
          lengthMm: runWorktops.reduce((s, rp) => s + Math.max(rp.box.w, rp.box.d), 0),
        },
      ],
      times: 1,
    },
  ]);
}

const COUNTED: Record<JointType, (n: number) => string> = {
  'carcass-joint': (n) => t('{n|# joint|# joints}', { n }),
  'shelf-pin': (n) => t('{n|# pin|# pins}', { n }),
  'back-fixing': (n) => t('{n|# back|# backs}', { n }),
  'hanging-point': (n) => t('{n|# bracket|# brackets}', { n }),
  'worktop-fixing': (n) => t('{n|# worktop|# worktops}', { n }),
  foot: (n) => t('{n|# piece on a plinth|# pieces on a plinth}', { n }),
};
export const plural = (n: number, j: JointInfo) => COUNTED[j.id](n);
export let GUIDANCE = t('Guidance: counted from the model');
// Made again when the language changes: the phone app sets it after this module has loaded.
onLang(() => {
  GUIDANCE = t('Guidance: counted from the model');
});

/** Counted joints of a type in the print language ("4 îmbinări"), for the CSV and printed sheets (ADR-185, ADR-202). */
export const COUNTED_PT: Record<JointType, PrintKey> = {
  'carcass-joint': '{n|# îmbinare|# îmbinări}',
  'shelf-pin': '{n|# suport de raft|# suporți de raft}',
  'back-fixing': '{n|# panou de spate|# panouri de spate}',
  'hanging-point': '{n|# agățătoare|# agățători}',
  'worktop-fixing': '{n|# blat|# blaturi}',
  foot: '{n|# piesă pe soclu|# piese pe soclu}',
};
/** The shopping-list line name of a joint type in the print language (ADR-202). */
const LINE_PT: Record<JointType, PrintKey> = {
  'carcass-joint': 'Fixare îmbinări',
  'shelf-pin': 'Suporți de raft',
  'back-fixing': 'Fixare panouri de spate',
  'hanging-point': 'Fixare agățători',
  'worktop-fixing': 'Fixare blaturi',
  foot: 'Picioare',
};
/** How a joint type is counted, in the print language (ADR-202). */
const HOW_PT: Record<JointType, PrintKey> = {
  'carcass-joint':
    'fiecare loc unde se întâlnesc două plăci ale corpului: laterale, capac, bază, despărțitori, rafturi fixe, traverse',
  'shelf-pin': 'suporții de raft din lista de feronerie',
  'back-fixing': 'fiecare panou de spate, fixat pe tot perimetrul',
  'hanging-point': 'fiecare agățătoare a unei piese suspendate',
  'worktop-fixing': 'fiecare blat, de linie sau de birou',
  foot: 'fiecare piesă așezată pe soclu',
};
/** The footer of the shopping CSV and printed list, in the print language (ADR-202, replaces `NOT_COUNTED` there). */
export function notCountedPrint(): string {
  return pt(
    'Șuruburile, diblurile și excentricii sunt numărați doar ca îmbinări, orientativ; elementul de fixare îl alegeți dvs. ({path}). Lipiciul nu este numărat.',
    { path: pt('Setări › Elemente de fixare') },
  );
}

/** A whole number from `min` to `max` (ADR-003), the one rule for the fastener fields. */
function wholeIn(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}
/** Fixings per joint: whole, 1 or more. */
export const fastenerPerOk = (n: unknown): n is number => wholeIn(n, 1, Number.MAX_SAFE_INTEGER);
/** Distance from each end or edge to the first fixing (ADR-209): whole mm from 0 to 5000. */
export const fastenerEdgeOk = (n: unknown): n is number => wholeIn(n, 0, 5000);
/** Largest spacing between back fixings (G-439): whole mm from 1 to 5000. */
export const fastenerSpacingOk = (n: unknown): n is number => wholeIn(n, 1, 5000);

/** A choice the app can use: a joint type it knows, a name, a whole count per joint ≥ 1. */
export function validFastenerChoice(c: unknown): c is FastenerChoice {
  if (!c || typeof c !== 'object') return false;
  const r = c as Record<string, unknown>;
  return (
    typeof r.joint === 'string' &&
    JOINT_BY_ID.has(r.joint as JointType) &&
    typeof r.name === 'string' &&
    !!r.name.trim() &&
    fastenerPerOk(r.per) &&
    (r.edge === undefined || fastenerEdgeOk(r.edge)) &&
    (r.spacing === undefined || fastenerSpacingOk(r.spacing))
  );
}

/** A part with drilling positions (ADR-209): its face size along its two in-plane axes and the positions on it. */
export interface FixingPart {
  /** The face's size along its first and second in-plane axes (x, y, z order), mm. */
  u: Mm;
  v: Mm;
  /** Positions [u, v] from the face's minimum corner, whole mm. */
  at: [Mm, Mm][];
}

/** Whole-mm positions of `per` fixings along a joint `length` long: one centred, else from `edge` to length − `edge`. */
export function fixingSpots(length: Mm, per: number, edge: Mm): Mm[] | null {
  // One fixing: centred, the length split in two exact parts (ADR-003), the first taking a spare millimetre.
  if (per === 1) return length > 0 ? [Math.ceil(length / 2)] : null;
  const span = length - 2 * edge;
  if (span < per - 1 || edge < 0) return null;
  // Exact integer gaps (ADR-003): the first ones take the spare millimetres.
  const q = Math.floor(span / (per - 1)),
    r = span - q * (per - 1);
  const out = [edge];
  for (let i = 0; i < per - 1; i++) out.push(out[i] + q + (i < r ? 1 : 0));
  return out;
}

/**
 * Drilling positions of the carcass joints (ADR-209), only once the user typed `edge` on their carcass-joint fastener:
 * `per` positions along each joint's contact line at the other board's mid-thickness, drawn on the board that is
 * drilled through (the one whose face takes the joint). Projected from the model (ADR-004), never saved. No diameter,
 * depth or screw (ADR-010). Joints shorter than twice `edge` get none and are counted in `tooShort`.
 */
export function fixingPositions(
  model: Pick<FurnitureModel, 'panels' | 'hardware'>,
  choice: FastenerChoice | undefined,
  prefix = '',
): { parts: Map<string, FixingPart>; tooShort: number } {
  const parts = new Map<string, FixingPart>();
  let tooShort = 0;
  if (!choice || choice.joint !== 'carcass-joint' || choice.edge === undefined)
    return { parts, tooShort };
  for (const [a, b] of carcassJointPairs(model as FurnitureModel)) {
    const ax = contactAxis(a.box, b.box);
    if (!ax) continue;
    const face = a.thicknessAxis === ax ? a : b;
    const edgeBoard = face === a ? b : a;
    const others = AXES.filter((x) => x !== ax);
    const lap = others.map((x) => {
      const i = AXES.indexOf(x) as 0 | 1 | 2;
      const [f0, f1] = span(face.box, i),
        [e0, e1] = span(edgeBoard.box, i);
      return { axis: x, lo: Math.max(f0, e0), hi: Math.min(f1, e1) };
    });
    const [line, across] = lap[0].hi - lap[0].lo >= lap[1].hi - lap[1].lo ? lap : [lap[1], lap[0]];
    const len = line.hi - line.lo;
    const spots = fixingSpots(len, choice.per, choice.edge);
    if (!spots) {
      tooShort++;
      continue;
    }
    // Across the line: the other board's mid-thickness when its thickness lies across, else the middle of the contact.
    const t = edgeBoard.thicknessAxis === across.axis;
    const i = AXES.indexOf(across.axis) as 0 | 1 | 2;
    const [c0, c1] = t ? span(edgeBoard.box, i) : [across.lo, across.hi];
    const mid = c0 + Math.floor((c1 - c0) / 2);
    const [ua, va] = inPlaneAxes(face.thicknessAxis);
    const lo = (x: Axis) => span(face.box, AXES.indexOf(x) as 0 | 1 | 2)[0];
    const size = (x: Axis) => {
      const [s0, s1] = span(face.box, AXES.indexOf(x) as 0 | 1 | 2);
      return s1 - s0;
    };
    const key = prefix + face.id;
    const cur = parts.get(key) ?? { u: size(ua), v: size(va), at: [] };
    for (const s of spots) {
      const at = (x: Axis) => (x === line.axis ? line.lo + s : x === across.axis ? mid : lo(x));
      cur.at.push([at(ua) - lo(ua), at(va) - lo(va)]);
    }
    parts.set(key, cur);
  }
  return { parts, tooShort };
}

/** `from` plus whole-mm stops splitting `length` into the fewest equal gaps no longer than `spacing` (exact, ADR-003). */
function stops(from: Mm, length: Mm, spacing: Mm): Mm[] {
  const gaps = Math.max(1, Math.ceil(length / spacing));
  const q = Math.floor(length / gaps),
    r = length - q * gaps;
  const out = [from];
  for (let i = 0; i < gaps; i++) out.push(out[i] + q + (i < r ? 1 : 0));
  return out;
}

/**
 * Drilling positions of the back fixings (G-439), only once the user typed both `edge` and `spacing` on their
 * back-fixing fastener: round each back's perimeter, `edge` in from its edges, a fixing at each corner of that line and
 * between them no more than `spacing` apart, split exactly (ADR-003). Drawn on the back's face, projected from the model
 * (ADR-004), never saved. No diameter, depth or screw (ADR-010). A back with no room inside `edge` from its edges, or one
 * that is not a rectangle, gets none and is counted in `notDrawn`.
 */
export function backFixingPositions(
  model: Pick<FurnitureModel, 'panels'>,
  choice: FastenerChoice | undefined,
  prefix = '',
): { parts: Map<string, FixingPart>; notDrawn: number } {
  const parts = new Map<string, FixingPart>();
  let notDrawn = 0;
  if (
    !choice ||
    choice.joint !== 'back-fixing' ||
    choice.edge === undefined ||
    choice.spacing === undefined ||
    choice.spacing < 1
  )
    return { parts, notDrawn };
  const e = choice.edge;
  for (const p of model.panels) {
    if (p.role !== 'back') continue;
    const [ua, va] = inPlaneAxes(p.thicknessAxis);
    const size = (x: Axis) => {
      const [s0, s1] = span(p.box, AXES.indexOf(x) as 0 | 1 | 2);
      return s1 - s0;
    };
    const u = size(ua),
      v = size(va);
    const lu = u - 2 * e,
      lv = v - 2 * e;
    if (p.shape || lu <= 0 || lv <= 0) {
      notDrawn++;
      continue;
    }
    const us = stops(e, lu, choice.spacing),
      vs = stops(e, lv, choice.spacing);
    const at: [Mm, Mm][] = [];
    // Bottom and top lines with their corners, then the two side lines between them.
    for (const x of us) at.push([x, e]);
    for (const x of us) at.push([x, v - e]);
    for (const y of vs.slice(1, -1)) at.push([e, y], [u - e, y]);
    parts.set(prefix + p.id, { u, v, at });
  }
  return { parts, notDrawn };
}

/** The drilling note of a part (ADR-209), in English for the model; printed through `pt()` (`drillingRo`). */
export const fixingNote = (p: FixingPart) =>
  `fixing holes at ${p.at.map(([u, v]) => `${u}/${v}`).join(', ')} mm, guidance from your values`;

/** The rows with each part's drilling positions in its notes (ADR-209); the same rows when there are none. */
export function withFixingNotes(rows: CutRow[], parts: Map<string, FixingPart>): CutRow[] {
  if (!parts.size) return rows;
  return rows.map((r) => {
    const notes = [
      ...new Set(r.panelIds.flatMap((id) => (parts.has(id) ? [fixingNote(parts.get(id)!)] : []))),
    ];
    return notes.length ? { ...r, drilling: [r.drilling, ...notes].filter(Boolean).join('; ') } : r;
  });
}

/**
 * Shopping-list lines for the counts (ADR-074). Without a chosen fastener a count is a line in "to choose before
 * buying"; with one it is a counted hardware line, and equal fasteners used for several joint types are combined.
 * Shelf pins are already in the hardware schedule: without a choice they stay as scheduled (no extra line); with
 * one, `replacesShelfPins` tells the list to show the user's line instead of the scheduled pins.
 */
/** The key a fastener line's seller product is saved under in `Design.hardwareProducts` (ADR-206). */
export const fastenerProductKey = (joint: JointType) => `fs:${joint}`;

export function fastenerShopLines(
  counts: FastenerCount[],
  choices: FastenerChoice[],
): { lines: ShopLine[]; replacesShelfPins: boolean } {
  const chosen = new Map(choices.filter(validFastenerChoice).map((c) => [c.joint, c]));
  const choose: ShopLine[] = [];
  const counted = new Map<string, { line: ShopLine; parts: (() => string)[] }>();
  let replacesShelfPins = false;
  for (const c of counts) {
    const j = JOINT_BY_ID.get(c.joint);
    if (!j || c.count <= 0) continue;
    const pick = chosen.get(c.joint);
    const m = (c.lengthMm / 1000).toFixed(2);
    const len =
      c.joint === 'back-fixing'
        ? t(', {m} m of back edge', { m })
        : c.joint === 'worktop-fixing'
          ? t(', {m} m of worktop', { m })
          : '';
    // Print text is read when the CSV or the list is made, so a print language chosen later applies (ADR-157).
    const lenPt = () =>
      c.joint === 'back-fixing'
        ? pt(', {m} m de margine a spatelui', { m })
        : c.joint === 'worktop-fixing'
          ? pt(', {m} m de blat', { m })
          : '';
    const countPt = (n: number) => pt(COUNTED_PT[c.joint], { n });
    if (!pick) {
      if (c.joint === 'shelf-pin') continue;
      const joint = c.joint;
      const n = c.count;
      choose.push({
        section: 'choose',
        label: t('{line}: {count} — choose your fastener', {
          line: j.line,
          count: plural(c.count, j),
        }),
        quantity: c.count,
        unit: 'piece',
        detail: t('{guidance} ({how}{len}). Name yours under Settings › Fasteners.', {
          guidance: GUIDANCE,
          how: j.how,
          len,
        }),
        get printLabel() {
          return pt('{line}: {count} — alegeți elementul de fixare', {
            line: pt(LINE_PT[joint]),
            count: countPt(n),
          });
        },
        get printDetail() {
          return pt('{guidance} ({how}{len}). Numiți-l pe al dvs. în {path}.', {
            guidance: pt('Orientativ: numărat din model'),
            how: pt(HOW_PT[joint]),
            len: lenPt(),
            path: pt('Setări › Elemente de fixare'),
          });
        },
        productKey: fastenerProductKey(c.joint),
      });
      continue;
    }
    if (c.joint === 'shelf-pin') replacesShelfPins = true;
    const name = pick.name.trim();
    const part = `${plural(c.count, j)} × ${pick.per}`;
    const n = c.count;
    const per = pick.per;
    const partPt = () => `${countPt(n)} × ${per}`;
    const cur = counted.get(name);
    if (cur) {
      cur.line.quantity += c.count * pick.per;
      cur.line.detail = cur.line.detail.replace(/\.$/, `; ${part}.`);
      cur.parts.push(partPt);
    } else {
      const parts = [partPt];
      counted.set(name, {
        parts,
        line: {
          section: 'hardware',
          label: name,
          quantity: c.count * pick.per,
          unit: 'piece',
          detail: `${GUIDANCE}: ${part}.`,
          // The user's fastener name prints as typed (ADR-202).
          printLabel: name,
          get printDetail() {
            return `${pt('Orientativ: numărat din model')}: ${parts.map((p) => p()).join('; ')}.`;
          },
          priceKey: `hw:${name}`,
          productKey: fastenerProductKey(c.joint),
        },
      });
    }
  }
  return { lines: [...[...counted.values()].map((x) => x.line), ...choose], replacesShelfPins };
}
