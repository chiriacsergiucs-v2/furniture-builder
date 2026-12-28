import { BACK_OVERSIZE_MAX } from './backOversize';
import type { DiagnosticCode } from './diagnosticCodes';
import { offFloor } from './mount';
import { wallCoverFixing } from './wallCover';
import { t as tx } from '@furniture-builder/i18n';
import {
  attachHandle,
  buildCabinet,
  cornerHingeNote,
  handleHardware,
  hingeCount,
  noFrontRoomMessage,
  type PartialModel,
} from './cabinet';
import { box, equalParts, halfLo, rotateBox, swapXZ } from './geometry';
import type {
  Box,
  CabinetParams,
  CornerParams,
  Face,
  Material,
  Mm,
  Panel,
  SpaceOpening,
} from './types';

/**
 * Corner cabinets (ADR-025), built from two carcasses by the cabinet generator — no shelf, drawer or front code of
 * their own.
 *
 * Blind corner: a narrow blind section (empty carcass + fixed blind panel in front) joined to a normal cabinet.
 * L-shape: wing A along the back wall and wing B along the side wall, open to each other at the corner (B has no
 * side there), one door on each wing; A's door starts clear of B's door so the two leaves can fold together.
 * Both are drawn for the corner on the left and mirrored for `side: 'right'`.
 */

const lo = halfLo;

/** A hung corner (ADR-177) has no plinth; its stored plinth height is kept for when it stands again. */
const plinthOf = (p: CornerParams) => (offFloor(p.mount) ? 0 : p.plinthHeight);

function carcass(
  p: CornerParams,
  width: number,
  interior: CabinetParams['interior'],
): CabinetParams {
  return {
    width,
    height: p.height,
    depth: p.depth,
    bodyMaterialId: p.bodyMaterialId,
    frontMaterialId: p.frontMaterialId,
    backMaterialId: p.backMaterialId,
    // In a common top or bottom (ADR-189) the carcass is built with its top over (bottom under) the sides.
    top: p.join?.top ? 'over' : p.top,
    ...(p.join?.top ? { topKind: 'panel' as const } : {}),
    ...(p.join?.bottom ? { bottom: 'under' as const } : {}),
    ...(p.topLayers === 2 ? { topLayers: 2 as const } : {}),
    back: p.back,
    backInset: p.backInset,
    ...(p.backOversize ? { backOversize: p.backOversize } : {}),
    plinthHeight: plinthOf(p),
    plinthSetback: p.plinthSetback,
    frontGap: p.frontGap,
    shelfSetback: p.shelfSetback,
    drawers: p.drawers,
    interior,
  };
}

const FACE_ROT: Record<Face, Face> = {
  '+z': '+x',
  '-z': '-x',
  '+x': '-z',
  '-x': '+z',
  '+y': '+y',
  '-y': '-y',
};
const FACE_MIRROR: Record<Face, Face> = {
  '+x': '-x',
  '-x': '+x',
  '+y': '+y',
  '-y': '-y',
  '+z': '+z',
  '-z': '-z',
};

/** Quarter turn for wing B: local depth → world x, local width → world z running from `zEnd` back towards the corner. */
function wingBox(b: Box, zEnd: number): Box {
  const turned = rotateBox(b, 90);
  return { ...turned, z: zEnd + turned.z };
}
export const rotatePanel = (p: Panel, zEnd: number): Panel => ({
  ...p,
  box: wingBox(p.box, zEnd),
  thicknessAxis: swapXZ(p.thicknessAxis),
  grainAxis: swapXZ(p.grainAxis),
  banded: p.banded.map((f) => FACE_ROT[f]),
  ...(p.pinRows ? { pinRows: p.pinRows.map((r) => ({ ...r, face: FACE_ROT[r.face] })) } : {}),
});

const mirrorBox = (b: Box, W: number): Box => ({ ...b, x: W - (b.x + b.w) });
const swapLR = (label: string) =>
  label.replace(/\bLeft\b|\bRight\b/g, (m) => (m === 'Left' ? 'Right' : 'Left'));
function mirror(m: PartialModel, W: number): PartialModel {
  return {
    ...m,
    panels: m.panels.map((p) => ({
      ...p,
      label: swapLR(p.label),
      box: mirrorBox(p.box, W),
      banded: p.banded.map((f) => FACE_MIRROR[f]),
      // The hinge side is as seen from the front, so a mirror swaps it.
      ...(p.hinge ? { hinge: p.hinge === 'left' ? ('right' as const) : ('left' as const) } : {}),
      ...(p.pinRows
        ? { pinRows: p.pinRows.map((r) => ({ ...r, face: FACE_MIRROR[r.face] })) }
        : {}),
      // Mirroring flips which edge is the front's left, for fronts facing ±z (width along x) and ±x (width along z).
      ...(p.handleHoles
        ? {
            handleHoles: {
              ...p.handleHoles,
              at: p.handleHoles.at.map(
                ([u, v]) =>
                  [(p.thicknessAxis === 'z' ? p.box.w : p.box.d) - u, v] as [number, number],
              ),
            },
          }
        : {}),
    })),
    spaces: m.spaces.map((s) => ({ ...s, box: mirrorBox(s.box, W) })),
  };
}

const merge = (into: PartialModel, from: PartialModel) => {
  into.panels.push(...from.panels);
  into.spaces.push(...from.spaces);
  into.hardware.push(...from.hardware);
  into.diagnostics.push(...from.diagnostics);
};

/**
 * Diagonal corner (ADR-040), corner on the left: backs on both walls, a side return at the end of each wall (`depth`
 * deep), five-sided bottom, top and shelves (profiled boards), a plinth board and the door(s) turned 45° about the
 * vertical across the diagonal. Mirrored for `side: 'right'`.
 */
function buildDiagonal(
  p: CornerParams,
  id: string,
  materials: Map<string, Material>,
  out: PartialModel,
): PartialModel {
  const err = (code: DiagnosticCode, message: string) => {
    out.diagnostics.push({ severity: 'error', code, message, nodeId: id });
    return out;
  };
  const body = materials.get(p.bodyMaterialId)!,
    front = materials.get(p.frontMaterialId)!,
    backM = materials.get(p.backMaterialId);
  if (!backM)
    return err(
      'material-missing',
      tx('A material used by this corner cabinet does not exist in the design.'),
    );
  const W = p.width,
    D = p.depth,
    H = p.height,
    t = body.thickness,
    tf = front.thickness,
    ph = plinthOf(p),
    g = p.frontGap;
  const bt = p.back === 'none' ? 0 : backM.thickness;
  const s = p.interior;
  if (s.kind !== 'shelves')
    return err(
      'diagonal-interior',
      tx('A diagonal corner holds shelves only; set its inside to shelves.'),
    );
  if (W - D < 300)
    return err(
      'diagonal-proportion',
      tx('The diagonal needs the width ({w} mm) at least 300 mm more than the depth ({d} mm).', {
        w: W,
        d: D,
      }),
    );
  if (D < 3 * t + 100 || H - ph < 4 * t)
    return err(
      'corner-size',
      tx('A {w} × {h} × {d} mm diagonal corner is too small for {t} mm panels.', {
        w: W,
        h: H,
        d: D,
        t,
      }),
    );
  const local: PartialModel = { panels: [], spaces: [], hardware: [], diagnostics: [] };
  const add = (
    key: string,
    role: Panel['role'],
    label: string,
    materialId: string,
    b: Box,
    thicknessAxis: Panel['thicknessAxis'],
    grainAxis: Panel['grainAxis'],
    banded: Face[],
    shape?: Panel['shape'],
    /** A hinged door (ADR-304): the role does not say it. */
    front?: Panel['front'],
  ) =>
    local.panels.push({
      id: `${id}/${key}`,
      nodeId: role === 'door' ? s.id : id,
      role,
      label,
      materialId,
      box: b,
      thicknessAxis,
      grainAxis,
      banded,
      ...(shape ? { shape } : {}),
      ...(front ? { front } : {}),
    });
  if (bt) {
    add('back-a', 'back', 'Back (back wall)', backM.id, box(0, ph, 0, W, H - ph, bt), 'z', 'x', []);
    add(
      'back-b',
      'back',
      'Back (side wall)',
      backM.id,
      box(0, ph, bt, bt, H - ph, W - bt),
      'x',
      'z',
      [],
    );
    // Cut larger (ADR-327), as a cabinet's applied back: the drawn panels keep their size.
    const more = p.backOversize ?? 0;
    if (p.back === 'applied' && (!Number.isInteger(more) || more < 0 || more > BACK_OVERSIZE_MAX))
      return err(
        'back-oversize',
        tx('The back oversize must be a whole number of mm from 0 to {n}.', {
          n: BACK_OVERSIZE_MAX,
        }),
      );
    if (p.back === 'applied' && more)
      for (const q of local.panels) if (q.role === 'back') q.oversize = more;
  }
  // In a common top or bottom (ADR-189) the returns stop under the top (stand on the bottom), which covers them.
  const tt0 = p.topLayers === 2 ? 2 * t : t;
  const retY = p.join?.bottom ? ph + t : ph;
  const retH = (p.join?.top ? H - tt0 : H) - retY;
  add(
    'side-r',
    'side',
    'Side return right',
    body.id,
    box(W - t, retY, bt, t, retH, D - bt),
    'x',
    'y',
    ['+z'],
  );
  add(
    'side-l',
    'side',
    'Side return left',
    body.id,
    box(bt, retY, W - t, D - bt, retH, t),
    'z',
    'y',
    ['+x'],
  );
  // Five-sided boards between the returns: the cut edge runs parallel to the doors, set in by the return thickness.
  const Wb = W - t - bt;
  const pent: [number, number][] = [
    [0, 0],
    [Wb, 0],
    [Wb, D - bt],
    [D - bt, Wb],
    [0, Wb],
  ];
  // Over (under) the returns: the same five sides, out to the returns' outer faces.
  const Wo = W - bt;
  const pentOver: [number, number][] = [
    [0, 0],
    [Wo, 0],
    [Wo, D - bt],
    [D - bt, Wo],
    [0, Wo],
  ];
  const board = (key: string, role: Panel['role'], label: string, y: number, over = false) =>
    add(
      key,
      role,
      label,
      body.id,
      over ? box(bt, y, bt, Wo, t, Wo) : box(bt, y, bt, Wb, t, Wb),
      'y',
      'x',
      ['+x', '+z'],
      { kind: 'profile', points: over ? pentOver : pent },
    );
  board('bottom', 'bottom', 'Bottom', ph, !!p.join?.bottom);
  board('top', 'top', 'Top', H - t, !!p.join?.top);
  // A doubled top (ADR-105): a second board under the first; the outer height stays.
  const tt = tt0;
  if (tt > t) board('top/1', 'top', 'Top', H - tt, !!p.join?.top);
  const room = H - ph - t - tt - s.count * t;
  if (s.count < 0 || room < (s.count + 1) * 20)
    return err(
      'shelves-crowded',
      tx('{n} shelves do not fit in {h} mm.', { n: s.count, h: H - ph - t - tt }),
    );
  // Five-sided shelves have no straight pair of sides for pin rows (ADR-196): an error that blocks export, and no
  // shelf supports scheduled — as for any adjustable space with no panel on one side.
  const adjustable = !!s.adjustable && s.count > 0;
  if (adjustable)
    out.diagnostics.push({
      severity: 'error',
      code: 'diagonal-adjustable',
      message: tx(
        'A diagonal corner has no straight sides for shelf pins; make the shelves fixed.',
      ),
      nodeId: s.id,
    });
  let y = ph + t;
  for (const [i, gap] of equalParts(room, s.count + 1)
    .slice(0, -1)
    .entries()) {
    y += gap;
    board(`shelf/${i}`, 'shelf', 'Shelf', y);
    y += t;
  }
  // Along the diagonal: unit vector u from the left return's front corner (D, W) to the right one's (W, D).
  const r2 = Math.SQRT1_2;
  const along = (k: number, off: number): [number, number] => [
    Math.round(D + k * r2 + off * r2),
    Math.round(W - k * r2 + off * r2),
  ];
  const span = Math.round(Math.SQRT2 * (W - D));
  // Plinth board set back from the doors; its ends stop short of the returns by the set-back.
  if (ph > 0) {
    const inset = p.plinthSetback + t,
      len = span - 2 * inset;
    const [px, pz] = along(inset, -inset - 1);
    add(
      'plinth',
      'plinth',
      'Plinth (diagonal)',
      body.id,
      box(px, 0, pz, len, ph, t),
      'z',
      'x',
      ['+z'],
      { kind: 'tilt', axis: 'y', angleDeg: 45, pivot: [0, 0, 0] },
    );
  }
  // Doors just outside the diagonal (1 mm clear, so whole-mm rounding never pushes them into the carcass).
  const doors = s.front;
  if (doors && doors.kind === 'doors') {
    const r = lo(g),
      n = doors.count,
      dh = H - ph - 2 * r;
    // An exact split (ADR-003, G-616): the leftover millimetres go one per leaf from the left, as in a cabinet.
    const leaves = equalParts(span - 2 * r - (n - 1) * g, n);
    const leaf = Math.min(...leaves);
    // A gap that leaves the doors no size (ADR-196) names the gap and the diagonal opening.
    if (leaf <= 0 || dh <= 0) return err('front-gap', noFrontRoomMessage(g, span, H - ph));
    if (leaf < 100 || dh < 100)
      return err('door-small', tx('Door {w}×{h} mm is too small.', { w: leaf, h: dh }));
    let k = r;
    for (let i = 0; i < n; i++) {
      const w = leaves[i];
      const [dx, dz] = along(k, 1);
      k += w + g;
      add(
        `door/${i}`,
        'door',
        n > 1 ? `Door ${i ? 'right' : 'left'} (diagonal)` : 'Door (diagonal)',
        front.id,
        box(dx, ph + r, dz, w, dh, tf),
        'z',
        'y',
        ['-x', '+x', '-y', '+y'],
        { kind: 'tilt', axis: 'y', angleDeg: 45, pivot: [0, 0, 0] },
        'hinged',
      );
      // The handle on the opening edge, by the cabinet's rule (ADR-196): the meeting edges of a pair, else the
      // edge away from the hinge. Mirroring for a right-hand corner flips it with the door.
      // The hinge side (ADR-330), for the swing check; `mirror` swaps it for a right-hand corner.
      local.panels[local.panels.length - 1].hinge =
        n === 2 ? (i === 0 ? 'left' : 'right') : (doors.hinge ?? 'left');
      attachHandle(
        local.panels[local.panels.length - 1],
        s.handle,
        'door',
        w,
        dh,
        n === 2 ? (i === 0 ? 'right' : 'left') : doors.hinge === 'right' ? 'left' : 'right',
        local.diagnostics,
        s.id,
      );
    }
    local.hardware.push({
      nodeId: s.id,
      kind: 'hinge',
      label: 'Concealed hinge for a 45° diagonal corner door',
      quantity: n * hingeCount(dh),
      note: cornerHingeNote(dh),
    });
  } else if (doors) return err('diagonal-front', tx('A diagonal corner takes one door or a pair.'));
  const handles = doors ? handleHardware(s.id, s.handle, doors.count) : null;
  if (handles) local.hardware.push(handles);
  if (s.count && !adjustable)
    local.hardware.push({
      nodeId: s.id,
      kind: 'shelf-pin',
      label: 'Shelf support',
      quantity: 4 * s.count,
      note: 'fixed shelves: 4 per shelf',
    });
  local.spaces.push({
    nodeId: s.id,
    kind: 'shelves',
    box: box(bt, ph + t, bt, Wb, H - ph - 2 * t, Wb),
    depth: 0,
    leaf: true,
    hasDoors: !!doors,
  });
  merge(out, p.side === 'left' ? local : mirrorParts(local, W));
  return out;
}

/**
 * Mirror for a corner on the right, and for the rear view (ADR-294): x → W − x (the blanks move with `mirror`). A turn about the vertical turns the
 * other way, about the mirrored pivot (w − x from the new min corner); profiles whose first axis is x flip across it.
 */
export function mirrorParts(m: PartialModel, W: number): PartialModel {
  const mm = mirror(m, W);
  mm.panels = mm.panels.map((p) => {
    const s = p.shape;
    if (!s) return p;
    if (s.kind === 'profile')
      return p.thicknessAxis === 'x'
        ? p
        : {
            ...p,
            shape: {
              kind: 'profile',
              points: s.points.map(([u, v]) => [p.box.w - u, v] as [number, number]).reverse(),
            },
          };
    return {
      ...p,
      shape: {
        ...s,
        angleDeg: s.axis === 'x' ? s.angleDeg : -s.angleDeg,
        pivot: [p.box.w - s.pivot[0], s.pivot[1], s.pivot[2]],
      },
    };
  });
  return mm;
}

/**
 * A hung corner (ADR-177): no brackets are scheduled — the user chooses them for the unit (ADR-010), so one line asks
 * for them, with no count or size of its own (quantity 1 is the line, as for other user-chosen fittings). Its wall rails
 * are scheduled (G-716).
 */
export function buildCorner(
  p: CornerParams,
  id: string,
  materials: Map<string, Material>,
  /** Its right end keeps the side a desk's drawer unit shares (G-421). */
  keepRight = false,
  /** The left neighbour's pin holes on the side it shares (G-739). */
  taken?: readonly Mm[],
): PartialModel {
  const out = buildCornerUnit(p, id, materials, keepRight, taken);
  if (p.mount === 'wall-fixed') out.hardware.push(wallCoverFixing(id));
  if (p.mount === 'wall')
    out.hardware.push({
      nodeId: id,
      kind: 'wall-hanging',
      label: 'Wall hanging brackets: choose for this corner unit',
      quantity: 1,
      note: 'user-specified: choose the brackets, how many and where, from the bracket datasheet and the wall type',
    });
  // The wall rails (G-716, user pick "Rail on both walls"): a blind corner stands along one wall, an L-shape and a
  // diagonal along both; where the two rails meet is cut to fit (guidance, ADR-010).
  if (p.mount === 'wall')
    for (const r of cornerRails(p))
      out.hardware.push({
        nodeId: id,
        kind: 'wall-rail',
        label: 'Wall rail for hanging brackets',
        quantity: 1,
        sizeMm: r.length,
        note: r.note,
      });
  return out;
}

/** A hung corner's wall rails (G-716): along the back wall, and along the side wall for an L-shape or a diagonal. */
function cornerRails(p: CornerParams): { length: Mm; note: string }[] {
  if (p.variant === 'blind') return [{ length: p.width, note: 'cut to cabinet width' }];
  const side = p.variant === 'l-shape' ? p.wingWidth : p.width;
  return [
    { length: p.width, note: 'along the back wall; cut to fit where the two rails meet' },
    { length: side, note: 'along the side wall; cut to fit where the two rails meet' },
  ];
}

function buildCornerUnit(
  p: CornerParams,
  id: string,
  materials: Map<string, Material>,
  keepRight: boolean,
  taken?: readonly Mm[],
): PartialModel {
  const out: PartialModel = { panels: [], spaces: [], hardware: [], diagnostics: [] };
  const err = (code: DiagnosticCode, message: string) =>
    out.diagnostics.push({ severity: 'error', code, message, nodeId: id });
  const warn = (code: DiagnosticCode, message: string) =>
    out.diagnostics.push({ severity: 'warning', code, message, nodeId: id });
  const body = materials.get(p.bodyMaterialId),
    front = materials.get(p.frontMaterialId);
  if (!body || !front) {
    err(
      'material-missing',
      tx('A material used by this corner cabinet does not exist in the design.'),
    );
    return out;
  }
  if (p.variant === 'diagonal') return buildDiagonal(p, id, materials, out);
  const t = body.thickness,
    tf = front.thickness,
    g = p.frontGap,
    D = p.depth;
  const r = lo(g);
  // Shared ends (ADR-207, G-421) as drawn, the corner on the left: the back-wall end is on the right here, the L-shape's
  // side-wall end on wing B's left. Mirrored, the two swap.
  const endL = p.shared?.left ? ('keep' as const) : undefined;
  const endR = p.shared?.right ? ('omit' as const) : keepRight ? ('keep' as const) : undefined;
  const backEnd = p.side === 'left' ? endR : endL,
    sideEnd = p.side === 'left' ? endL : endR;
  // The left end is the side-wall wing's here, or, mirrored, the back-wall end on the right.
  const backTaken =
      taken && p.side === 'right' ? { pinsTaken: { end: 'right' as const, at: taken } } : {},
    sideTaken =
      taken && p.side === 'left' ? { pinsTaken: { end: 'left' as const, at: taken } } : {};

  if (p.variant === 'blind') {
    const usable = p.width - p.blindWidth;
    if (p.blindWidth < 3 * t || usable < 3 * t) {
      err(
        'corner-size',
        tx(
          'Blind section {blind} mm and usable section {usable} mm must each be at least {min} mm.',
          { blind: p.blindWidth, usable, min: 3 * t },
        ),
      );
      return out;
    }
    if (p.blindWidth < D + 50)
      warn(
        'blind-clearance',
        tx(
          "Blind section is {blind} mm; about the neighbouring cabinet's depth + 50 mm ({d} mm) keeps its door and handle clear of this door.",
          { blind: p.blindWidth, d: D + 50 },
        ),
      );
    // Drawn with the blind section on the left, mirrored for the right.
    const blind = buildCabinet(
      carcass(p, p.blindWidth, { id: `${id}:blind`, kind: 'empty' }),
      materials,
      { idPrefix: `${id}/blind:`, productNodeId: id, mapNodeId: () => id },
    );
    // Sharing a side at its straight end (ADR-207, as ADR-190): drawn on the right here. A left corner leaves its
    // right side out (the neighbour's serves); a right corner keeps it and its front stops over its middle.
    const main = buildCabinet(carcass(p, usable, p.interior), materials, {
      idPrefix: `${id}/main:`,
      productNodeId: id,
      origin: { x: p.blindWidth, y: 0, z: 0 },
      sharedEnds: { right: backEnd },
      ...backTaken,
    });
    const local: PartialModel = { panels: [], spaces: [], hardware: [], diagnostics: [] };
    merge(local, blind);
    merge(local, main);
    // The pin rows the neighbour's side needs for this corner's shelves (only unmirrored: a left corner).
    if (main.sharedPins) out.sharedPins = main.sharedPins;
    // Fixed blind panel in front of the blind section, one gap from the usable section's door.
    const ph = plinthOf(p);
    const bw = p.blindWidth - r - (g - r),
      bh = p.height - ph - 2 * r;
    // A gap that leaves it no size (ADR-196): one error naming the gap and the blind section, and no panel.
    if (bw <= 0 || bh <= 0)
      local.diagnostics.push({
        severity: 'error',
        code: 'front-gap',
        message: noFrontRoomMessage(g, p.blindWidth, p.height - ph),
        nodeId: id,
      });
    else
      local.panels.push({
        id: `${id}/blind-panel`,
        nodeId: id,
        role: 'blind-panel',
        label: 'Blind panel',
        materialId: front.id,
        box: box(r, ph + r, D, bw, bh, tf),
        thicknessAxis: 'z',
        grainAxis: 'y',
        banded: ['-x', '+x', '-y', '+y'],
      });
    merge(out, p.side === 'left' ? local : mirror(local, p.width));
    return out;
  }

  // L-shape, corner on the left: wing A along the back wall, wing B along the left wall.
  const wb = p.wingWidth - D;
  if (p.width < D + 3 * t + 100 || wb < 3 * t + 100) {
    err(
      'corner-size',
      tx('Each wing must reach at least {min} mm past the corner.', { min: 3 * t + 100 }),
    );
    return out;
  }
  const doorStart = D + tf + g; // A's door begins clear of B's door leaf
  const a = buildCabinet(carcass(p, p.width, p.interior), materials, {
    idPrefix: `${id}/a:`,
    productNodeId: id,
    frontTrim: { left: doorStart - r },
    sharedEnds: { right: backEnd },
    ...backTaken,
  });
  const bLocal = buildCabinet(carcass(p, wb, p.wingInterior), materials, {
    idPrefix: `${id}/b:`,
    productNodeId: id,
    omitSide: 'right',
    sharedEnds: { left: sideEnd },
    ...sideTaken,
    noPinSide: tx(
      'The side-wall wing has no side at the corner, so its shelves cannot rest on pins; make them fixed.',
    ),
  });
  // Wing B's plinth runs on past the corner edge until it butts against the front face of wing A's plinth (no notch).
  if (plinthOf(p) > 0)
    for (const x of bLocal.panels)
      if (x.role === 'plinth') x.box = { ...x.box, w: x.box.w + p.plinthSetback };
  const b: PartialModel = {
    panels: bLocal.panels.map((x) => rotatePanel(x, p.wingWidth)),
    spaces: bLocal.spaces.map((s): SpaceOpening => ({
      ...s,
      box: wingBox(s.box, p.wingWidth),
      view: 'side',
    })),
    hardware: bLocal.hardware,
    diagnostics: bLocal.diagnostics,
  };
  // Pin rows for the neighbour's side: a corner leaves a side out only at its right end, so they face `-x` there.
  const pins = [...(a.sharedPins ?? []), ...(bLocal.sharedPins ?? [])];
  if (pins.length) out.sharedPins = pins.map((x) => ({ ...x, face: '-x' }));
  const local: PartialModel = { panels: [], spaces: [], hardware: [], diagnostics: [] };
  merge(local, a);
  merge(local, b);
  const doorsA = a.panels.some((x) => x.role === 'door'),
    doorsB = bLocal.panels.some((x) => x.role === 'door');
  if (doorsA && doorsB) {
    local.hardware.push({
      nodeId: id,
      kind: 'corner-hinge',
      label: 'Corner fold hinge set (joins the two door leaves)',
      quantity: 1,
      note: 'confirm the set, and which carcass hinges it replaces, with the hinge datasheet',
    });
  }
  merge(out, p.side === 'left' ? local : mirror(local, p.width));
  return out;
}
