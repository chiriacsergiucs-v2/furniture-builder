import type { DiagnosticCode } from './diagnosticCodes';
import { offFloor } from './mount';
import { wallCoverFixing } from './wallCover';
import { BACK_OVERSIZE_MAX } from './backOversize';
import { MAX_DRAWERS, MAX_SHELVES, PIN_PITCH } from './limits';
import { t as tx, tr } from '@furniture-builder/i18n';
import { box, distribute, equalParts, halfHi, halfLo } from './geometry';
import type {
  Box,
  CabinetParams,
  Diagnostic,
  Face,
  Front,
  Handle,
  HardwareItem,
  Material,
  Mm,
  Panel,
  PanelRole,
  PinRows,
  Space,
  SpaceOpening,
} from './types';

/** An appliance kind in words, for messages. */
function applianceName(
  k: 'oven' | 'microwave' | 'fridge' | 'dishwasher' | 'hob' | 'other',
): string {
  const names = {
    oven: tx('oven'),
    microwave: tx('microwave'),
    fridge: tx('fridge'),
    dishwasher: tx('dishwasher'),
    hob: tx('hob'),
    other: tx('other'),
  };
  return names[k];
}

/**
 * Where fronts covering a space may extend, with gaps already applied.
 * Fronts overlay the carcass: on outer edges they stop half a gap short of the carcass edge,
 * across an inner divider they meet at the divider's centre line minus half a gap each side.
 */
interface FrontZone {
  x0: Mm;
  x1: Mm;
  y0: Mm;
  y1: Mm;
}

interface Ctx {
  opening: Box;
  front: FrontZone;
  /** An ancestor space already has doors: fronts here would collide, drawers become internal. */
  behindDoors: boolean;
}

interface BuildOptions {
  /** Prefix for panel ids so several cabinets can live in one model (desk pedestals). */
  idPrefix?: string;
  /** Translation applied to every generated box. */
  origin?: { x: Mm; y: Mm; z: Mm };
  /** Node id used for carcass panels (the product). */
  productNodeId: string;
  /** Remap space node ids; when set, spaces are not exposed for editing. */
  mapNodeId?: (spaceId: string) => string;
  /** Leave out one side panel; top, bottom, plinth, inset back and the opening run to that edge (L-corners). */
  omitSide?: 'left' | 'right';
  /** Shorten the front zone at either end (corner doors that must clear each other). */
  frontTrim?: { left?: Mm; right?: Mm };
  /**
   * An end that shares its side with a neighbour, where the saved shape has no field for it (G-421): `omit` leaves the
   * side out (the neighbour's serves), `keep` keeps it; the fronts stop at its middle. Unlike `omitSide`, pins have a panel.
   */
  sharedEnds?: SharedEnds;
  /** The neighbour's holes on the other face of the side at an end, above the piece's base: pins keep clear of them. */
  pinsTaken?: PinsTaken;
  /** The error for adjustable shelves with no panel on one side, naming where (ADR-196: an L-corner's open wing). */
  noPinSide?: string;
}

/** Shelf-pin holes a neighbour has on the shared side at `end` (G-739), in mm above the piece's base. */
interface PinsTaken {
  end: 'left' | 'right';
  at: readonly Mm[];
}

type SharedEnd = 'omit' | 'keep' | undefined;
interface SharedEnds {
  left?: SharedEnd;
  right?: SharedEnd;
}

export interface PartialModel {
  panels: Panel[];
  spaces: SpaceOpening[];
  hardware: HardwareItem[];
  diagnostics: Diagnostic[];
  /**
   * Shelf-pin rows for a neighbour's shared side (ADR-190): face `-x` for the right neighbour's, `+x` for the left's;
   * holes above the piece's base.
   */
  sharedPins?: PinRows[];
}

/** 32 mm system (ADR-023). */
const PIN_DIAMETER = 5;
const DEFAULT_SHELF_CLEARANCE = 1;
const DEFAULT_PIN_ROW_SETBACK = 37;

/** Minimum gap between closed doors and internal drawer boxes (hinge arm clearance). */
export const INTERNAL_DRAWER_SETBACK = 20;

/** Sliding doors (ADR-037): defaults when the space does not say. */
export const DEFAULT_SLIDING_OVERLAP = 30;
export const DEFAULT_SLIDING_TRACK = 80;
/** Clear gap between the two planes of sliding doors. */
const SLIDING_PLANE_GAP = 2;
const DEFAULT_RAIL_DEPTH = 100;

/** Deepest sliding-door track anywhere in a space tree (0 when none), for the front envelope. */
export function slidingTrackDepth(s: Space): Mm {
  const own = s.front?.kind === 'sliding' ? (s.front.track ?? DEFAULT_SLIDING_TRACK) : 0;
  return s.kind === 'split' ? Math.max(own, ...s.children.map(slidingTrackDepth)) : own;
}

const lo = halfLo;
const hi = halfHi;

type HandlePosition = NonNullable<Handle['position']>;

/**
 * The error for fronts left with no size (ADR-196): a gap names itself and the area the fronts were to cover; with
 * no gap at all, the area alone is too small.
 */
export function noFrontRoomMessage(g: Mm, w: Mm, h: Mm): string {
  return g > 0
    ? tx('The {g} mm gap leaves no room for fronts on {w}×{h} mm.', { g, w, h })
    : tx('There is no room for fronts on {w}×{h} mm.', { w, h });
}

/**
 * Where a handle goes when the user set no position (ADR-196): drawers near the top, doors in the middle, a flap
 * near its free edge — a lift-up flap (hinged at its top, ADR-037) near its bottom, a drop-down flap near its top.
 * The Inspector shows the same default.
 */
export function defaultHandlePosition(front: Front | null | undefined): HandlePosition {
  if (front?.kind === 'flap') return front.direction === 'up' ? 'bottom' : 'top';
  return front ? 'centre' : 'top';
}

/**
 * Drill handle holes on a front just built (ADR-024), positions from the front's left and bottom edges. `drawer`
 * puts a bar across the width, centred, 40 mm from the top or bottom edge; `door` puts it upright, 40 mm from the
 * opening edge, 100 mm from the top or bottom. A bar longer than the front is a warning and drills nothing.
 */
export function attachHandle(
  panel: Panel,
  h: Handle | null | undefined,
  kind: 'door' | 'drawer',
  w: Mm,
  hgt: Mm,
  openEdge: 'left' | 'right' | null,
  diagnostics: Diagnostic[],
  nodeId: string,
  defaultPos?: HandlePosition,
): void {
  if (!h || h.kind === 'push') return;
  // Set with the holes below; a bar that does not fit returns before it and has no handle on the part.
  const stands = () => {
    if (h.depth) panel.handleDepth = h.depth;
  };
  const pos = h.position ?? defaultPos ?? (kind === 'drawer' ? 'top' : 'centre');
  const inset = kind === 'drawer' ? 40 : 100;
  // A run handle's line (ADR-125), where it crosses this front at least 20 mm from its edges.
  const onLine = h.lineY === undefined ? null : h.lineY - panel.box.y;
  const vc =
    onLine !== null && onLine >= 20 && onLine <= hgt - 20
      ? onLine
      : pos === 'top'
        ? hgt - Math.min(inset, lo(hgt))
        : pos === 'bottom'
          ? Math.min(inset, lo(hgt))
          : lo(hgt);
  const uc =
    kind === 'drawer' ? lo(w) : openEdge === 'left' ? Math.min(40, lo(w)) : w - Math.min(40, lo(w));
  if (h.kind === 'knob') {
    panel.handleHoles = { at: [[uc, vc]], diameter: 5 };
    stands();
    return;
  }
  const S = h.holeSpacing ?? 128;
  const along = kind === 'drawer' ? w : hgt;
  if (S + 40 > along) {
    diagnostics.push({
      severity: 'warning',
      code: 'handle-fit',
      message: tx('{s} mm handle does not fit on {part} ({along} mm).', {
        s: S,
        part: tr(panel.label).toLowerCase(),
        along,
      }),
      nodeId,
    });
    return;
  }
  const centre = kind === 'drawer' ? uc : vc;
  let a = centre - lo(S),
    b = centre + hi(S);
  // keep the holes on the front at top/bottom positions
  if (kind === 'door' && b > hgt - 20) {
    b = hgt - 20;
    a = b - S;
  }
  if (kind === 'door' && a < 20) {
    a = 20;
    b = a + S;
  }
  panel.handleHoles = {
    at:
      kind === 'drawer'
        ? [
            [a, vc],
            [b, vc],
          ]
        : [
            [uc, a],
            [uc, b],
          ],
    diameter: 5,
  };
  stands();
}

/** The schedule line for the handles (or push latches) of `fronts` fronts; null for none. */
export function handleHardware(
  nodeId: string,
  h: Handle | null | undefined,
  fronts: number,
): HardwareItem | null {
  if (!h || fronts <= 0) return null;
  if (h.kind === 'push')
    return {
      nodeId,
      kind: 'push-latch',
      label: 'Push latch (push-to-open)',
      quantity: fronts,
      note: 'use hinges without self-closing spring for doors (check the latch datasheet)',
    };
  return {
    nodeId,
    kind: 'handle',
    label: h.kind === 'bar' ? `Bar handle, ${h.holeSpacing ?? 128} mm centres` : 'Knob',
    quantity: fronts,
  };
}

/** Typical hinge count by door height. Guidance only; the hinge maker's datasheet decides. */
export function hingeCount(doorHeight: Mm): number {
  if (doorHeight <= 900) return 2;
  if (doorHeight <= 1600) return 3;
  if (doorHeight <= 2000) return 4;
  return 5;
}

/**
 * The hinge note of a door, one whole sentence per door-height band (ADR-202), so each translates as a whole through
 * `tr()` (its entry in `ru/data-parts.ts`). The bands follow `hingeCount`.
 */
export function hingeNote(doorHeight: Mm): string {
  if (doorHeight <= 900)
    return '2 per door, doors up to 900 mm (typical — confirm with the hinge datasheet)';
  if (doorHeight <= 1600)
    return '3 per door, doors 901–1600 mm (typical — confirm with the hinge datasheet)';
  if (doorHeight <= 2000)
    return '4 per door, doors 1601–2000 mm (typical — confirm with the hinge datasheet)';
  return '5 per door, doors over 2000 mm (typical — confirm with the hinge datasheet)';
}

/** The diagonal corner door's hinge note, one whole sentence per door-height band (ADR-202). */
export function cornerHingeNote(doorHeight: Mm): string {
  if (doorHeight <= 900)
    return "2 per door (typical for doors up to 900 mm); choose the hinge maker's 45° corner hinge or angled plate";
  if (doorHeight <= 1600)
    return "3 per door (typical for doors 901–1600 mm); choose the hinge maker's 45° corner hinge or angled plate";
  if (doorHeight <= 2000)
    return "4 per door (typical for doors 1601–2000 mm); choose the hinge maker's 45° corner hinge or angled plate";
  return "5 per door (typical for doors over 2000 mm); choose the hinge maker's 45° corner hinge or angled plate";
}

/** Parts whose rear edge shows when a piece is open on both sides (ADR-292). */
const TWO_FACED_ROLES = new Set<PanelRole>(['side', 'top', 'bottom', 'divider', 'shelf']);

export function buildCabinet(
  p: CabinetParams,
  materials: Map<string, Material>,
  opts: BuildOptions,
): PartialModel {
  const out: PartialModel = { panels: [], spaces: [], hardware: [], diagnostics: [] };
  const prefix = opts.idPrefix ?? '';
  const o = opts.origin ?? { x: 0, y: 0, z: 0 };
  const mapNode = opts.mapNodeId ?? ((id: string) => id);
  const err = (code: DiagnosticCode, message: string, nodeId?: string) =>
    out.diagnostics.push({ severity: 'error', code, message, nodeId: nodeId && mapNode(nodeId) });
  const warn = (code: DiagnosticCode, message: string, nodeId?: string) =>
    out.diagnostics.push({ severity: 'warning', code, message, nodeId: nodeId && mapNode(nodeId) });

  const body = materials.get(p.bodyMaterialId);
  const front = materials.get(p.frontMaterialId);
  const backM = materials.get(p.backMaterialId);
  const boxM = materials.get(p.drawers.boxMaterialId);
  const bottomM = materials.get(p.drawers.bottomMaterialId);
  if (!body || !front || !backM || !boxM || !bottomM) {
    err(
      'material-missing',
      tx('A material used by this cabinet does not exist in the design.'),
      opts.productNodeId,
    );
    return out;
  }

  const add = (
    nodeId: string,
    role: PanelRole,
    label: string,
    materialId: string,
    b: Box,
    thicknessAxis: Panel['thicknessAxis'],
    grainAxis: Panel['grainAxis'],
    banded: Face[],
    index?: number,
    /** What the role does not say (ADR-304): the kind of front, a pair door's hinge side, the drawer number. */
    tag?: Pick<Panel, 'front' | 'hinge' | 'drawer'>,
  ) => {
    const node = nodeId === opts.productNodeId ? nodeId : mapNode(nodeId);
    // Open both sides (ADR-292): a part banded on its front edge is banded on its rear edge too.
    if (p.twoFaced && TWO_FACED_ROLES.has(role) && banded.includes('+z') && !banded.includes('-z'))
      banded = [...banded, '-z'];
    out.panels.push({
      id: `${prefix}${nodeId}/${role}${index === undefined ? '' : `/${index}`}`,
      nodeId: node,
      role,
      label,
      materialId,
      box: { ...b, x: b.x + o.x, y: b.y + o.y, z: b.z + o.z },
      thicknessAxis,
      grainAxis,
      banded,
      ...tag,
    });
  };
  /** Attach handle holes to the front that was just added (positions from the front's left/bottom edges). */
  const placeHandle = (
    h: Handle | null | undefined,
    kind: 'door' | 'drawer',
    w: Mm,
    hgt: Mm,
    openEdge: 'left' | 'right' | null,
    nodeId: string,
    defaultPos?: HandlePosition,
  ) =>
    attachHandle(
      out.panels[out.panels.length - 1],
      h,
      kind,
      w,
      hgt,
      openEdge,
      out.diagnostics,
      mapNode(nodeId),
      defaultPos,
    );
  const hw = (item: HardwareItem) => out.hardware.push({ ...item, nodeId: mapNode(item.nodeId) });
  /**
   * The upright panels (sides, dividers) at an opening's left or right edge, already built: what a hinge's plates or a
   * runner's carcass half fix to (ADR-207). Empty when that panel is not part of this piece (a shared side).
   */
  const edgePanels = (op: Box, end: 'left' | 'right'): string[] => {
    const x = (end === 'left' ? op.x : op.x + op.w) + o.x;
    const y0 = op.y + o.y,
      y1 = y0 + op.h;
    return out.panels
      .filter(
        (q) =>
          q.thicknessAxis === 'x' &&
          (q.role === 'side' || q.role === 'divider') &&
          (end === 'left' ? q.box.x + q.box.w === x : q.box.x === x) &&
          Math.min(q.box.y + q.box.h, y1) > Math.max(q.box.y, y0),
      )
      .map((q) => q.id);
  };

  const { width: W, height: H, depth: D } = p;
  const wall = p.mount === 'wall';
  const raised = offFloor(p.mount);
  const ph = raised ? 0 : p.plinthHeight;
  const t = body.thickness,
    bt = backM.thickness,
    tf = front.thickness,
    g = p.frontGap;
  const pid = opts.productNodeId;

  if (W < 3 * t || H < ph + 3 * t || D < 3 * t + bt) {
    err(
      'carcass-too-small',
      tx('Cabinet {w}×{h}×{d} mm is too small for {t} mm panels.', { w: W, h: H, d: D, t }),
      pid,
    );
    return out;
  }
  if (ph > 0 && (p.plinthSetback < 0 || p.plinthSetback > D - 2 * t - bt)) {
    err('plinth-setback', tx('Plinth setback must be between 0 and the carcass depth.'), pid);
  }

  // ---- carcass -------------------------------------------------------------
  const z0 = p.back === 'applied' ? bt : 0;
  const Dc = D - z0;
  // A bottom under the sides runs the full width; the sides then stand on it.
  const under = p.bottom === 'under';
  const noBottom = p.bottom === 'none';
  const sideY = under ? ph + t : 0;
  // A doubled top (ADR-105) is two panels stacked down from H; only a full panel top is doubled.
  const noTop = p.topKind === 'none';
  const doubled = p.topLayers === 2 && p.topKind !== 'rails' && !noTop;
  if (p.topLayers === 2 && p.topKind === 'rails')
    warn(
      'top-layers-rails',
      tx('A doubled top applies to a full top panel; the two top rails stay single.'),
      opts.productNodeId,
    );
  // No top (ADR-321): the sides run the full height and the opening reaches the top edge.
  const tt = noTop ? 0 : doubled ? 2 * t : t;
  const sideH = (p.top === 'over' ? H - tt : H) - sideY;
  // Inner span between the sides; an omitted side lets everything run to that edge.
  // A shared side (ADR-190): the right side is left out like an L-corner's, the neighbour's left side serves.
  const ends: SharedEnds = {
    left: opts.sharedEnds?.left ?? (p.shared?.left ? 'keep' : undefined),
    right: opts.sharedEnds?.right ?? (p.shared?.right ? 'omit' : undefined),
  };
  const noLeft = opts.omitSide === 'left' || ends.left === 'omit',
    noRight = opts.omitSide === 'right' || ends.right === 'omit';
  const L = noLeft ? 0 : t,
    R = noRight ? 0 : t;
  const span = W - L - R;
  if (!noLeft)
    add(pid, 'side', 'Left side', body.id, box(0, sideY, z0, t, sideH, Dc), 'x', 'y', ['+z'], 0);
  if (!noRight)
    add(
      pid,
      'side',
      'Right side',
      body.id,
      box(W - t, sideY, z0, t, sideH, Dc),
      'x',
      'y',
      ['+z'],
      1,
    );
  if (noTop && noBottom)
    err(
      'no-top-or-bottom',
      tx('A cabinet needs a top or a bottom: with neither, nothing ties its sides together.'),
      pid,
    );
  else if (noTop)
    warn(
      'no-top',
      tx(
        'A cabinet without a top needs a worktop or a cover fixed over it to tie the sides together.',
      ),
      pid,
    );
  else if (p.topKind === 'rails') {
    // Two rails instead of a full top (ADR-036): front rail at the front edge, back rail at the back.
    const rd = p.railDepth ?? DEFAULT_RAIL_DEPTH;
    const x0 = p.top === 'over' ? 0 : L,
      w = p.top === 'over' ? W : span;
    if (rd < 30 || 2 * rd > Dc)
      err(
        'rail-depth',
        tx('Top rails {rd} mm deep do not fit a {d} mm deep carcass.', { rd, d: Dc }),
        pid,
      );
    else {
      add(pid, 'rail', 'Top rail back', body.id, box(x0, H - t, z0, w, t, rd), 'y', 'x', [], 0);
      add(
        pid,
        'rail',
        'Top rail front',
        body.id,
        box(x0, H - t, z0 + Dc - rd, w, t, rd),
        'y',
        'x',
        ['+z'],
        1,
      );
    }
  } else
    for (let i = 0; i < (doubled ? 2 : 1); i++) {
      const y = H - (i + 1) * t;
      if (p.top === 'over')
        add(
          pid,
          'top',
          'Top',
          body.id,
          box(0, y, z0, W, t, Dc),
          'y',
          'x',
          ['+z', '-x', '+x'],
          i || undefined,
        );
      else
        add(
          pid,
          'top',
          'Top',
          body.id,
          box(L, y, z0, span, t, Dc),
          'y',
          'x',
          ['+z'],
          i || undefined,
        );
    }
  if (noBottom) {
    if (!raised)
      warn(
        'no-bottom',
        tx(
          'A floor cabinet without a bottom has nothing to stand its contents on; this is meant for units over a cooker hood.',
        ),
        pid,
      );
  } else if (under)
    add(pid, 'bottom', 'Bottom', body.id, box(0, ph, z0, W, t, Dc), 'y', 'x', ['+z', '-x', '+x']);
  else add(pid, 'bottom', 'Bottom', body.id, box(L, ph, z0, span, t, Dc), 'y', 'x', ['+z']);
  if (ph > 0) {
    add(
      pid,
      'plinth',
      'Plinth',
      body.id,
      box(L, 0, D - p.plinthSetback - t, span, ph, t),
      'z',
      'x',
      ['-y'],
    );
  }
  let openZ = z0;
  if (p.back === 'applied') {
    add(pid, 'back', 'Back', backM.id, box(0, ph, 0, W, H - ph, bt), 'z', 'y', []);
    // Cut larger than the carcass (ADR-327): the drawn panel keeps the carcass size, so nothing collides.
    const more = p.backOversize ?? 0;
    if (!Number.isInteger(more) || more < 0 || more > BACK_OVERSIZE_MAX)
      err(
        'back-oversize',
        tx('The back oversize must be a whole number of mm from 0 to {n}.', {
          n: BACK_OVERSIZE_MAX,
        }),
        pid,
      );
    else if (more) out.panels[out.panels.length - 1].oversize = more;
  } else if (p.back === 'inset') {
    if (p.backInset < 0 || p.backInset + bt > D - 2 * t)
      err('back-inset', tx('Back inset does not fit in the carcass depth.'), pid);
    add(
      pid,
      'back',
      'Back',
      backM.id,
      box(L, ph + (noBottom ? 0 : t), p.backInset, span, H - ph - (noBottom ? 0 : t) - tt, bt),
      'z',
      'y',
      [],
    );
    openZ = p.backInset + bt;
  }
  if (wall) {
    hw({
      nodeId: pid,
      kind: 'wall-bracket',
      label: 'Adjustable hanging bracket',
      quantity: 2,
      note: 'one in each top back corner (confirm with the bracket datasheet and the wall type)',
    });
    hw({
      nodeId: pid,
      kind: 'wall-rail',
      label: 'Wall rail for hanging brackets',
      quantity: 1,
      sizeMm: W,
      note: 'cut to cabinet width',
    });
    if (p.back !== 'inset' || p.backInset < 15)
      warn(
        'wall-back',
        tx(
          'Hanging brackets usually need the back set in about 15–20 mm; check the bracket datasheet.',
        ),
        pid,
      );
  }

  // Anchored to a wall cover (ADR-328): no brackets, no rail.
  if (p.mount === 'wall-fixed') hw(wallCoverFixing(pid));

  const adjustable: { spaceId: string; op: Box; shelfDepth: Mm; shelves: number }[] = [];
  const style = p.frontStyle ?? 'overlay';
  const inset = style === 'inset';
  const r = lo(g);
  // Overlay covers the outer panels; half overlay stops half a gap short of their centre lines (as at dividers).
  const ownFront: FrontZone =
    style === 'half'
      ? {
          x0: lo(t) + hi(g),
          // The right reveal is the left one reflected (G-558): a mirrored copy then matches the original to the mm.
          x1: W - lo(t) - hi(g),
          y0: ph + lo(t) + hi(g),
          // With no top (ADR-321) nothing sits over the sides: the front stops a reveal short of the top edge.
          y1: noTop ? H - r : H - tt + lo(t) - lo(g),
        }
      : { x0: r, x1: W - r, y0: ph + r, y1: H - r };
  // Over a shared side (ADR-190) both fronts meet over its middle, half a gap short each, as at a divider.
  const baseFront: FrontZone = {
    ...ownFront,
    ...(ends.left ? { x0: ends.left === 'omit' ? lo(g) - lo(t) : lo(t) + hi(g) } : {}),
    ...(ends.right ? { x1: ends.right === 'omit' ? W + lo(t) - lo(g) : W - lo(t) - hi(g) } : {}),
  };
  const rootFront: FrontZone = {
    ...baseFront,
    x0: baseFront.x0 + (opts.frontTrim?.left ?? 0),
    x1: baseFront.x1 - (opts.frontTrim?.right ?? 0),
  };
  const root: Ctx = {
    opening: box(
      L,
      ph + (noBottom ? 0 : t),
      openZ,
      span,
      H - ph - (noBottom ? 0 : t) - tt,
      D - openZ,
    ),
    front: rootFront,
    behindDoors: false,
  };
  /** Inset fronts sit inside their own opening with the full gap all round, flush with the carcass front. */
  const zoneOf = (c: Ctx): FrontZone =>
    inset
      ? {
          x0: c.opening.x + g,
          x1: c.opening.x + c.opening.w - g,
          y0: c.opening.y + g,
          y1: c.opening.y + c.opening.h - g,
        }
      : c.front;
  const frontZ = inset ? D - tf : D;
  /**
   * ADR-196: a gap wider than the space leaves its fronts no size (`w` or `h` at or under 0). One error names the gap
   * and the area the fronts were to cover — the opening for inset fronts, else the zone with its gap — and the
   * caller builds no front there.
   */
  const noFrontRoom = (c: Ctx, f: FrontZone, nodeId: string, w: Mm, h: Mm) => {
    if (w > 0 && h > 0) return false;
    const room = inset
      ? { w: c.opening.w, h: c.opening.h }
      : { w: f.x1 - f.x0 + g, h: f.y1 - f.y0 + g };
    err('front-gap', noFrontRoomMessage(g, room.w, room.h), nodeId);
    return true;
  };
  const handleHw = (nodeId: string, h: Handle | null | undefined, fronts: number) => {
    const item = handleHardware(nodeId, h, fronts);
    if (item) hw(item);
  };

  // ---- interior ------------------------------------------------------------
  const visit = (s: Space, c: Ctx, level = 0) => {
    const op = c.opening;
    if (!opts.mapNodeId) {
      out.spaces.push({
        nodeId: s.id,
        kind: s.kind,
        depth: level,
        leaf: s.kind !== 'split',
        hasDoors: !!s.front,
        box: { ...op, x: op.x + o.x, y: op.y + o.y, z: op.z + o.z },
      });
    }
    if (op.w <= 0 || op.h <= 0 || op.d <= 0) {
      err('space-too-small', tx('This space has no room left inside it.'), s.id);
      return;
    }
    // Any front (hinged doors, sliding doors, a flap) closes the space; drawers inside become internal.
    const hasDoors = !!s.front;
    if (hasDoors && c.behindDoors)
      err(
        'doors-behind-doors',
        tx('Doors are placed inside a space that already has doors.'),
        s.id,
      );

    // Hinged doors lose a gap between each pair as well; each must keep at least 1 mm.
    const fzone = zoneOf(c);
    const noFront =
      !!s.front &&
      noFrontRoom(
        c,
        fzone,
        s.id,
        s.front.kind === 'doors'
          ? Math.floor((fzone.x1 - fzone.x0 - (s.front.count - 1) * g) / s.front.count)
          : fzone.x1 - fzone.x0,
        fzone.y1 - fzone.y0,
      );
    // ADR-196: no doors, sliding doors or flap where the gap leaves them no size.
    if (s.front?.kind === 'sliding' && !noFront) {
      const sf = s.front;
      const f = fzone;
      const n = sf.count;
      const ov = sf.overlap ?? DEFAULT_SLIDING_OVERLAP;
      const track = sf.track ?? DEFAULT_SLIDING_TRACK;
      if (inset)
        warn(
          'sliding-inset',
          tx(
            'Sliding doors run in front of the carcass; the inset front style does not apply to them.',
          ),
          s.id,
        );
      if (track < 2 * tf + SLIDING_PLANE_GAP)
        err(
          'sliding-track',
          tx('A {track} mm track is too shallow for two {tf} mm door planes.', { track, tf }),
          s.id,
        );
      if (ov < 0 || ov * 2 >= (f.x1 - f.x0) / n)
        err(
          'sliding-overlap',
          tx('Overlap {ov} mm does not suit {n} doors on {w} mm.', { ov, n, w: f.x1 - f.x0 }),
          s.id,
        );
      else {
        // A mirrored set (ADR-315) counts from the right: the remainder goes to the last doors and the front plane holds
        // the doors at an even place from the right, so the copy is the original reflected to the mm.
        const mir = !!sf.mirrored;
        const even = equalParts(f.x1 - f.x0 + (n - 1) * ov, n);
        const widths = mir ? even.reverse() : even;
        let x = f.x0;
        widths.forEach((w, i) => {
          const h = f.y1 - f.y0;
          const frontPlane = (mir ? n - 1 - i : i) % 2 === 0;
          add(
            s.id,
            'door',
            `Sliding door ${i + 1}`,
            front.id,
            box(x, f.y0, D + (frontPlane ? 0 : tf + SLIDING_PLANE_GAP), w, h, tf),
            'z',
            'y',
            ['-x', '+x', '-y', '+y'],
            i,
            { front: 'sliding' },
          );
          placeHandle(s.handle, 'door', w, h, frontPlane !== mir ? 'right' : 'left', s.id);
          if (w < 100 || h < 100)
            err('door-small', tx('Door {w}×{h} mm is too small.', { w, h }), s.id);
          x += w - ov;
        });
        hw({
          nodeId: s.id,
          kind: 'sliding-track',
          label: 'Sliding door track, top and bottom',
          quantity: 2,
          sizeMm: f.x1 - f.x0,
          note: `${n} doors in two planes, ${track} mm in front of the carcass (confirm rollers, track and door sizes with the sliding system's datasheet)`,
        });
        handleHw(s.id, s.handle, n);
      }
    } else if (s.front?.kind === 'flap' && !noFront) {
      const fl = s.front;
      const f = fzone;
      const w = f.x1 - f.x0,
        h = f.y1 - f.y0;
      add(
        s.id,
        'door',
        fl.direction === 'up' ? 'Lift-up flap' : 'Drop-down flap',
        front.id,
        box(f.x0, f.y0, frontZ, w, h, tf),
        'z',
        'x',
        ['-x', '+x', '-y', '+y'],
        undefined,
        { front: fl.direction === 'up' ? 'flap-up' : 'flap-down' },
      );
      // A bar across the flap, centred, 40 mm from its free edge (ADR-196): not beside the hinge.
      placeHandle(s.handle, 'drawer', w, h, null, s.id, defaultHandlePosition(fl));
      if (w < 100 || h < 100)
        err('flap-small', tx('Flap {w}×{h} mm is too small.', { w, h }), s.id);
      hw({
        nodeId: s.id,
        kind: 'flap-stay',
        label: fl.fitting
          ? `Flap fitting: ${fl.fitting}`
          : fl.direction === 'up'
            ? 'Lift-up system for a flap'
            : 'Stay for a drop-down flap',
        quantity: 1,
        note: `front ${w}×${h} mm — choose by front weight and height from the fitting's datasheet`,
      });
      if (!fl.fitting)
        warn(
          'flap-fitting',
          fl.direction === 'up'
            ? tx(
                'Choose the lift-up system for this {w}×{h} mm front from its datasheet and name it here.',
                { w, h },
              )
            : tx(
                'Choose the flap stay for this {w}×{h} mm front from its datasheet and name it here.',
                { w, h },
              ),
          s.id,
        );
      handleHw(s.id, s.handle, 1);
    } else if (s.front?.kind === 'doors' && !noFront) {
      const f = fzone;
      const n = s.front.count;
      const totalW = f.x1 - f.x0 - (n - 1) * g;
      const even = equalParts(totalW, n);
      // A mirrored pair (ADR-315) gives the remainder to the right door, so the copy is the original reflected.
      const widths = s.front.mirrored ? even.reverse() : even;
      let x = f.x0;
      widths.forEach((w, i) => {
        const h = f.y1 - f.y0;
        // The handle goes on the opening edge: right edge of a left-hinged door, the meeting edges of a pair.
        const openEdge: 'left' | 'right' =
          n === 2
            ? i === 0
              ? 'right'
              : 'left'
            : s.front?.kind === 'doors' && s.front.hinge === 'right'
              ? 'left'
              : 'right';
        add(
          s.id,
          'door',
          n === 1 ? 'Door' : i === 0 ? 'Door left' : 'Door right',
          front.id,
          box(x, f.y0, frontZ, w, h, tf),
          'z',
          'y',
          ['-x', '+x', '-y', '+y'],
          i,
          n === 1 ? { front: 'hinged' } : { front: 'hinged', hinge: i === 0 ? 'left' : 'right' },
        );
        placeHandle(s.handle, 'door', w, h, openEdge, s.id);
        if (w < 100 || h < 100)
          err('door-small', tx('Door {w}×{h} mm is too small.', { w, h }), s.id);
        x += w + g;
      });
      const dh = f.y1 - f.y0;
      // The plates go on the side or divider at the hinged edge (both edges for a pair), ADR-207.
      const hinged: ('left' | 'right')[] =
        n === 2 ? ['left', 'right'] : [s.front.hinge === 'right' ? 'right' : 'left'];
      const plateOn = hinged.flatMap((end) => edgePanels(op, end));
      hw({
        ...(plateOn.length ? { panelIds: plateOn } : {}),
        nodeId: s.id,
        kind: 'hinge',
        label: 'Hinge, 35 mm cup, soft-close, clip-on',
        quantity: hingeCount(dh) * n,
        note: hingeNote(dh),
      });
      handleHw(s.id, s.handle, n);
    }
    // Behind inset doors everything moves back by the door thickness (sliding doors run outside the carcass).
    const innerOpening =
      hasDoors && inset && s.front?.kind !== 'sliding' ? { ...op, d: op.d - tf } : op;
    if (innerOpening.d <= 0) {
      err('inset-doors-depth', tx('No depth left behind the inset doors.'), s.id);
      return;
    }
    const inner: Ctx = { ...c, opening: innerOpening, behindDoors: c.behindDoors || hasDoors };

    const ip = inner.opening;
    switch (s.kind) {
      case 'empty': {
        const a = s.appliance;
        if (s.infill) {
          // A closed cell (ADR-293): one fixed panel per closed face, the size of the opening, in the carcass board,
          // flush with the edges round it. Its edges meet the cell's own panels, so none is banded.
          if (s.front || a)
            err(
              'infill-front',
              tx(
                'A closed cell cannot also have a front or an appliance niche: remove the front, the niche or the closed panel.',
              ),
              s.id,
            );
          const faces = s.infill === 'both' ? (['front', 'rear'] as const) : [s.infill];
          if (p.back !== 'none' && faces.some((f) => f === 'rear'))
            err('infill-back', tx('A closed panel on the rear needs a piece with no back.'), s.id);
          else if (ip.d < faces.length * t)
            err('space-too-small', tx('This space has no room left inside it.'), s.id);
          else
            for (const f of faces) {
              add(
                s.id,
                'infill',
                'Infill panel',
                body.id,
                box(ip.x, ip.y, f === 'front' ? ip.z + ip.d - t : ip.z, ip.w, ip.h, t),
                'z',
                'y',
                [],
                f === 'front' ? 0 : 1,
              );
              hw({
                nodeId: s.id,
                kind: 'infill-fixing',
                label: 'Infill fixing — choose',
                quantity: 1,
                note: 'user-specified: choose dowels, screws or glue for the closed panel',
              });
            }
        }
        if (!a) return;
        if (a.w > ip.w || a.h > ip.h || a.d > ip.d)
          err(
            'appliance-fit',
            tx('The {kind} niche {w}×{h}×{d} mm does not fit in {iw}×{ih}×{id} mm.', {
              kind: applianceName(a.kind),
              w: a.w,
              h: a.h,
              d: a.d,
              iw: ip.w,
              ih: ip.h,
              id: ip.d,
            }),
            s.id,
          );
        hw({
          nodeId: s.id,
          kind: 'appliance',
          label: `Built-in ${a.kind}`,
          quantity: 1,
          note: `niche ${a.w}×${a.h}×${a.d} mm as entered — check every size and the ventilation against the appliance's installation drawing`,
        });
        return;
      }
      case 'shelves': {
        const n = s.count;
        if (n < 0 || !Number.isInteger(n) || n > MAX_SHELVES) {
          err(
            'shelf-count',
            tx('Shelf count must be a whole number from 0 to {max}.', { max: MAX_SHELVES }),
            s.id,
          );
          return;
        }
        if (n === 0) return;
        const gapTotal = ip.h - n * t;
        if (gapTotal < (n + 1) * 20) {
          err('shelves-crowded', tx('{n} shelves do not fit in {h} mm.', { n, h: ip.h }), s.id);
          return;
        }
        const gaps = equalParts(gapTotal, n + 1);
        const sd = ip.d - p.shelfSetback;
        if (sd < 50) {
          err('shelf-shallow', tx('Shelves would be shallower than 50 mm.'), s.id);
          return;
        }
        const clear = s.adjustable ? (p.shelfClearance ?? DEFAULT_SHELF_CLEARANCE) : 0;
        if (s.adjustable && ip.w - 2 * clear < 50) {
          err('shelf-narrow', tx('Adjustable shelves would be narrower than 50 mm.'), s.id);
          return;
        }
        let y = ip.y;
        for (let i = 0; i < n; i++) {
          y += gaps[i];
          add(
            s.id,
            'shelf',
            s.adjustable ? `Adjustable shelf ${i + 1}` : `Shelf ${i + 1}`,
            body.id,
            box(ip.x + clear, y, ip.z, ip.w - 2 * clear, t, sd),
            'y',
            'x',
            ['+z'],
            i,
          );
          y += t;
        }
        if (s.adjustable) {
          adjustable.push({ spaceId: s.id, op: ip, shelfDepth: sd, shelves: n });
          hw({
            nodeId: s.id,
            kind: 'shelf-pin',
            label: 'Shelf pin, 5 mm',
            quantity: 4 * n,
            note: '4 per adjustable shelf (typical)',
          });
        }
        return;
      }
      case 'hanging': {
        if (s.railDrop < 0 || s.railDrop >= ip.h) {
          err('rail-drop', tx('Rail position is outside the space.'), s.id);
          return;
        }
        hw({
          nodeId: s.id,
          kind: 'clothes-rail',
          label: 'Clothes rail',
          quantity: 1,
          sizeMm: ip.w,
          note: 'cut to opening width',
        });
        hw({ nodeId: s.id, kind: 'rail-support', label: 'Rail support', quantity: 2 });
        if (ip.h < 800)
          warn('hanging-short', tx('Only {h} mm of height for hanging.', { h: ip.h }), s.id);
        return;
      }
      case 'drawers': {
        const n = s.count;
        if (n < 1 || !Number.isInteger(n) || n > MAX_DRAWERS) {
          err(
            'drawer-count',
            tx('Drawer count must be a whole number from 1 to {max}.', { max: MAX_DRAWERS }),
            s.id,
          );
          return;
        }
        if (n * 60 > ip.h) {
          err(
            'drawer-low',
            tx('{n} drawers do not fit in {h} mm of height.', { n, h: ip.h }),
            s.id,
          );
          return;
        }
        const ds = p.drawers;
        const internal = inner.behindDoors;
        // Internal drawers stay clear of the closed door and hinge arms; inset fronts sit in front of the box.
        const setback = internal
          ? Math.max(p.shelfSetback, INTERNAL_DRAWER_SETBACK)
          : inset
            ? tf
            : 0;
        const maxRunner = ip.d - ds.rearClearance - setback;
        const runner = [...ds.runnerLengths]
          .sort((a, b) => a - b)
          .filter((l) => l <= maxRunner)
          .pop();
        if (runner === undefined) {
          err(
            'runner-fit',
            tx('No runner length fits {max} mm of depth (available: {list}).', {
              max: maxRunner,
              list: ds.runnerLengths.join(', '),
            }),
            s.id,
          );
          return;
        }
        const bw = ip.w - 2 * ds.sideClearance;
        const tb = boxM.thickness,
          tbot = bottomM.thickness;
        if (bw < 2 * tb + 50) {
          err('drawer-narrow', tx('Drawer box would be only {bw} mm wide.', { bw }), s.id);
          return;
        }
        // fronts: split the front zone top→bottom
        const fz = zoneOf(c);
        const custom = s.heights && s.heights.length === n ? s.heights : undefined;
        if (s.heights && !custom) {
          err('drawer-heights-count', tx('Give one height per drawer ({n}).', { n }), s.id);
          return;
        }
        const frontRoom = fz.y1 - fz.y0 - (n - 1) * g;
        // Drawers behind doors have no fronts of their own; others need room for every front (ADR-196).
        if (!internal && noFrontRoom(c, fz, s.id, fz.x1 - fz.x0, Math.floor(frontRoom / n))) return;
        const frontHeights = internal
          ? []
          : custom
            ? distribute(frontRoom, custom)
            : equalParts(frontRoom, n);
        if (!frontHeights || frontHeights.some((v) => v <= 0)) {
          err(
            'drawer-heights',
            tx('Drawer heights do not fit in {room} mm of front.', { room: frontRoom }),
            s.id,
          );
          return;
        }
        let slots: Mm[];
        if (!custom) slots = equalParts(ip.h, n);
        else if (internal) {
          const sl = distribute(ip.h, custom);
          if (!sl || sl.some((v) => v <= 0)) {
            err('drawer-heights', tx('Drawer heights do not fit in {h} mm.', { h: ip.h }), s.id);
            return;
          }
          slots = sl;
        } else {
          // Each drawer box sits behind its own front: slot boundaries follow the middle of the gaps between fronts.
          slots = [];
          let top = ip.y + ip.h,
            ft = fz.y1;
          for (let i = 0; i < n; i++) {
            const fb = ft - frontHeights[i];
            const bottom = i === n - 1 ? ip.y : Math.min(top, Math.max(ip.y, fb - lo(g)));
            slots.push(top - bottom);
            top = bottom;
            ft = fb - g;
          }
        }
        let resized: Diagnostic | null = null;
        if (custom && custom.every((z) => z.mode === 'mm')) {
          const room = internal ? ip.h : frontRoom;
          const asked = custom.reduce((a, z) => a + z.value, 0);
          if (asked !== room) {
            warn(
              'drawer-heights-resized',
              tx(
                'Drawer heights add up to {asked} mm but there is {room} mm; the bottom drawer was adjusted. Make one drawer "Share" to absorb the difference.',
                { asked, room },
              ),
              s.id,
            );
            resized = out.diagnostics[out.diagnostics.length - 1];
          }
        }
        let slotTop = ip.y + ip.h;
        let frontTop = fz.y1;
        const boxFront = ip.z + ip.d - setback;
        // Sink false front (ADR-054): drawer 1 keeps its front; its box and runners are left out.
        const fixed = !!s.fixedTop && !internal;
        if (s.fixedTop && internal)
          warn(
            'fixed-front-internal',
            tx(
              'A fixed front needs a drawer front of its own; drawers behind doors have none, so the setting is ignored.',
            ),
            s.id,
          );
        if (fixed && s.uCut)
          warn(
            'fixed-front-ucut',
            tx(
              'The top drawer is a fixed front, so it has no box to cut around the trap; the U-cut is ignored.',
            ),
            s.id,
          );
        if (ds.innerFront === false && internal)
          warn(
            'inner-front-internal',
            tx('Drawers behind doors have no front of their own, so they keep their inner front.'),
            s.id,
          );
        for (let i = 0; i < n; i++) {
          const sh = slots[i];
          const slotBottom = slotTop - sh;
          if (fixed && i === 0) {
            const fh = frontHeights[0];
            add(
              s.id,
              'drawer-front',
              'Fixed front 1',
              front.id,
              box(fz.x0, frontTop - fh, frontZ, fz.x1 - fz.x0, fh, tf),
              'z',
              'x',
              ['-x', '+x', '-y', '+y'],
              0,
              { front: 'fixed' },
            );
            frontTop -= fh + g;
            slotTop = slotBottom;
            continue;
          }
          const bh = sh - ds.verticalClearance;
          if (bh < 60) {
            // ADR-196: front → slot → clearance, and the smallest front that gives a 60 mm box once it is set as a
            // chosen height. A chosen front's slot is the front plus a fixed amount by its place: the top drawer's
            // half gap less the front's overhang above the opening, a middle one's whole gap, the bottom one's half
            // gap plus the opening's step below the fronts; a single drawer's slot grows with its front. Drawers
            // behind doors have no front to name. The resize warning would only mislead.
            const fh = frontHeights[i];
            const over =
              n === 1
                ? sh - fh
                : i === 0
                  ? lo(g) - (fz.y1 - (ip.y + ip.h))
                  : i === n - 1
                    ? hi(g) + (fz.y0 - ip.y)
                    : g;
            err(
              'drawer-low',
              internal
                ? tx('Drawer {i} box would be only {bh} mm high.', { i: i + 1, bh })
                : tx(
                    'Drawer {i} box would be only {bh} mm high (front {fh}, slot {slot}, clearance {vc} mm); give it a front of at least {min} mm.',
                    {
                      i: i + 1,
                      bh,
                      fh,
                      slot: sh,
                      vc: ds.verticalClearance,
                      min: 60 + ds.verticalClearance - over,
                    },
                  ),
              s.id,
            );
            if (resized) out.diagnostics.splice(out.diagnostics.indexOf(resized), 1);
            return;
          }
          const by = slotBottom + lo(ds.verticalClearance);
          const bz = boxFront - runner;
          const bx = ip.x + ds.sideClearance;
          const k = i + 1;
          const bottomAt = out.panels.length;
          add(
            s.id,
            'drawer-bottom',
            `Drawer ${k} bottom`,
            bottomM.id,
            box(bx, by, bz, bw, tbot, runner),
            'y',
            'x',
            [],
            i,
            { drawer: k },
          );
          const ph2 = bh - tbot,
            py = by + tbot;
          add(
            s.id,
            'drawer-side',
            `Drawer ${k} side`,
            boxM.id,
            box(bx, py, bz, tb, ph2, runner),
            'x',
            'z',
            ['+y'],
            2 * i,
            { drawer: k },
          );
          add(
            s.id,
            'drawer-side',
            `Drawer ${k} side`,
            boxM.id,
            box(bx + bw - tb, py, bz, tb, ph2, runner),
            'x',
            'z',
            ['+y'],
            2 * i + 1,
            { drawer: k },
          );
          const u = i === 0 && !fixed ? s.uCut : null;
          if (u) {
            // Sink drawer (ADR-040): a notch for the trap at the middle of the back. The bottom is cut to a U; the back
            // runs round the notch in five parts. Notch sizes come from the trap; they are not checked against it.
            // A mirrored notch (ADR-316) keeps the odd millimetre on its left, so the copy is the original reflected.
            const n0 = (u.mirrored ? Math.ceil : Math.floor)((bw - u.width) / 2),
              nx0 = bx + n0,
              nx1 = nx0 + u.width;
            if (
              u.width < 50 ||
              u.depth < 50 ||
              n0 < 2 * tb + 50 ||
              u.depth > runner - 2 * tb - 50
            ) {
              err(
                'u-cut',
                tx('A {w} × {d} mm notch does not fit a {bw} × {runner} mm drawer box.', {
                  w: u.width,
                  d: u.depth,
                  bw,
                  runner,
                }),
                s.id,
              );
              return;
            }
            out.panels[bottomAt].shape = {
              kind: 'profile',
              points: [
                [0, 0],
                [n0, 0],
                [n0, u.depth],
                [n0 + u.width, u.depth],
                [n0 + u.width, 0],
                [bw, 0],
                [bw, runner],
                [0, runner],
              ],
            };
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} back left`,
              boxM.id,
              box(bx + tb, py, bz, nx0 - tb - (bx + tb), ph2, tb),
              'z',
              'x',
              ['+y'],
              100,
              { drawer: k },
            );
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} back right`,
              boxM.id,
              box(nx1 + tb, py, bz, bx + bw - tb - (nx1 + tb), ph2, tb),
              'z',
              'x',
              ['+y'],
              101,
              { drawer: k },
            );
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} trap side`,
              boxM.id,
              box(nx0 - tb, py, bz, tb, ph2, u.depth),
              'x',
              'z',
              ['+y'],
              102,
              { drawer: k },
            );
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} trap side`,
              boxM.id,
              box(nx1, py, bz, tb, ph2, u.depth),
              'x',
              'z',
              ['+y'],
              103,
              { drawer: k },
            );
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} trap front`,
              boxM.id,
              box(nx0 - tb, py, bz + u.depth, u.width + 2 * tb, ph2, tb),
              'z',
              'x',
              ['+y'],
              104,
              { drawer: k },
            );
            warn(
              'u-cut-trap',
              tx(
                'Drawer 1 is cut around the trap ({w} × {d} mm notch at the back): check the trap and pipes before cutting.',
                { w: u.width, d: u.depth },
              ),
              s.id,
            );
          } else
            add(
              s.id,
              'drawer-back',
              `Drawer ${k} back`,
              boxM.id,
              box(bx + tb, py, bz, bw - 2 * tb, ph2, tb),
              'z',
              'x',
              ['+y'],
              i,
              { drawer: k },
            );
          // ADR-192: with `innerFront: false` the drawer front closes the box; drawers behind doors keep theirs.
          if (ds.innerFront !== false || internal)
            add(
              s.id,
              'drawer-inner-front',
              `Drawer ${k} inner front`,
              boxM.id,
              box(bx + tb, py, boxFront - tb, bw - 2 * tb, ph2, tb),
              'z',
              'x',
              ['+y'],
              i,
              { drawer: k },
            );
          if (!internal) {
            const fh = frontHeights[i];
            add(
              s.id,
              'drawer-front',
              `Drawer ${k} front`,
              front.id,
              box(fz.x0, frontTop - fh, frontZ, fz.x1 - fz.x0, fh, tf),
              'z',
              'x',
              ['-x', '+x', '-y', '+y'],
              i,
              { drawer: k },
            );
            placeHandle(s.handle, 'drawer', fz.x1 - fz.x0, fh, null, s.id);
            frontTop -= fh + g;
          }
          slotTop = slotBottom;
        }
        const boxes = fixed ? n - 1 : n;
        // The carcass halves go on the two panels either side of the opening (ADR-207).
        const runnerOn = [...edgePanels(ip, 'left'), ...edgePanels(ip, 'right')];
        if (boxes)
          hw({
            ...(runnerOn.length ? { panelIds: runnerOn } : {}),
            nodeId: s.id,
            kind: 'drawer-runner-pair',
            label: internal
              ? 'Ball-bearing side runner pair (internal drawers)'
              : 'Ball-bearing side runner pair',
            quantity: boxes,
            sizeMm: runner,
            note: `side clearance ${ds.sideClearance} mm per side`,
          });
        if (fixed)
          hw({
            nodeId: s.id,
            kind: 'front-fixing',
            label: 'Fixing for the fixed (false) front',
            quantity: 1,
            note: 'user-specified: choose clips or brackets for the sink front',
          });
        if (!internal) handleHw(s.id, s.handle, boxes);
        if (internal)
          warn(
            'internal-drawers',
            tx('Drawers behind doors: check hinge and door clearance against the drawer boxes.'),
            s.id,
          );
        return;
      }
      case 'split': {
        const k = s.children.length;
        if (k < 2 || s.sizes.length !== k) {
          err('split-shape', tx('A split needs at least two parts with one size each.'), s.id);
          return;
        }
        const along = s.axis === 'x' ? ip.w : ip.h;
        const parts = distribute(along - (k - 1) * t, s.sizes, !!s.remainderFirst);
        if (!parts) {
          // ADR-196: name what the parts ask, what the dividers leave and the inside width.
          err(
            'split-fit',
            tx(
              'Parts need {asked} mm but {room} mm is left after {n|# divider|# dividers} of {t} mm ({along} mm inside).',
              {
                asked: s.sizes.reduce((a, z) => a + (z.mode === 'mm' ? z.value : 0), 0),
                room: along - (k - 1) * t,
                n: k - 1,
                t,
                along,
              },
            ),
            s.id,
          );
          return;
        }
        const empty = parts.findIndex((v) => v <= 0);
        if (empty >= 0) {
          err(
            'split-fit',
            tx("Part {i}'s share is too small to give it any width.", { i: empty + 1 }),
            s.id,
          );
          return;
        }
        if (s.sizes.every((z) => z.mode === 'mm')) {
          const asked = s.sizes.reduce((a, z) => a + z.value, 0),
            room = along - (k - 1) * t;
          if (asked !== room)
            warn(
              'split-resized',
              // A mirrored split adjusts its first part (ADR-205).
              s.remainderFirst
                ? tx(
                    'Fixed sizes add up to {asked} mm but there is {room} mm; the first part was adjusted to {first} mm. Make one part "Share" to absorb the difference.',
                    { asked, room, first: parts[0] },
                  )
                : tx(
                    'Fixed sizes add up to {asked} mm but there is {room} mm; the last part was adjusted to {last} mm. Make one part "Share" to absorb the difference.',
                    { asked, room, last: parts[k - 1] },
                  ),
              s.id,
            );
        }
        if (s.axis === 'x') {
          let x = ip.x;
          let prevFrontX = inner.front.x0;
          // A mirrored split (ADR-205) also rounds the half divider and half gap the other way, so the fronts on each
          // side of a divider match the original's to the mm.
          const [near, far] = s.remainderFirst ? [hi, lo] : [lo, hi];
          parts.forEach((w, i) => {
            const last = i === k - 1;
            const mid = x + w + near(t);
            const fz: FrontZone = {
              ...inner.front,
              x0: prevFrontX,
              x1: last ? inner.front.x1 : mid - near(g),
            };
            visit(s.children[i], { ...inner, opening: { ...ip, x, w }, front: fz }, level + 1);
            if (!last) {
              add(
                s.id,
                'divider',
                `Divider ${i + 1}`,
                body.id,
                box(x + w, ip.y, ip.z, t, ip.h, ip.d),
                'x',
                'y',
                ['+z'],
                i,
              );
              prevFrontX = mid + far(g);
            }
            x += w + t;
          });
        } else {
          let top = ip.y + ip.h;
          let prevFrontTop = inner.front.y1;
          parts.forEach((h, i) => {
            const last = i === k - 1;
            const bottom = top - h;
            const mid = bottom - t + lo(t);
            const fz: FrontZone = {
              ...inner.front,
              y1: prevFrontTop,
              y0: last ? inner.front.y0 : mid + hi(g),
            };
            visit(
              s.children[i],
              { ...inner, opening: { ...ip, y: bottom, h }, front: fz },
              level + 1,
            );
            if (!last) {
              add(
                s.id,
                'divider',
                `Fixed shelf ${i + 1}`,
                body.id,
                box(ip.x, bottom - t, ip.z, ip.w, t, ip.d),
                'y',
                'x',
                ['+z'],
                i,
              );
              prevFrontTop = mid - lo(g);
            }
            top = bottom - t;
          });
        }
        return;
      }
    }
  };
  visit(p.interior, root);
  // The neighbours' shared sides, for the shelf-pin rows this cabinet needs on them (ADR-190); not parts of this one.
  const virtual = (['left', 'right'] as const)
    .filter((end) => ends[end] === 'omit')
    .map((end): Panel => ({
      id: `${prefix}${pid}/shared-side-${end}`,
      nodeId: pid,
      role: 'side',
      label: 'Shared side',
      materialId: body.id,
      // At the carcass's origin like its own panels (a blind corner's usable section, ADR-207).
      box: box((end === 'left' ? -t : W) + o.x, sideY + o.y, z0 + o.z, t, sideH, Dc),
      thicknessAxis: 'x',
      grainAxis: 'y',
      banded: [],
    }));
  out.panels.push(...virtual);
  const noPins = addPinRows(
    out.panels,
    adjustable.map((a) => ({
      ...a,
      spaceId: mapNode(a.spaceId),
      op: { ...a.op, x: a.op.x + o.x, y: a.op.y + o.y, z: a.op.z + o.z },
    })),
    p.pinRowSetback ?? DEFAULT_PIN_ROW_SETBACK,
    out.diagnostics,
    // The side left out (an L-corner's open wing) faces the shelves from the right (−x) or the left (+x).
    opts.noPinSide && opts.omitSide
      ? { face: opts.omitSide === 'right' ? '-x' : '+x', message: opts.noPinSide }
      : undefined,
    opts.pinsTaken && {
      ...opts.pinsTaken,
      x: opts.pinsTaken.end === 'left' ? o.x + L : o.x + W - R,
    },
    o.y,
  );
  // A shelf with no panel to rest on at one side gets no pins (ADR-196).
  if (noPins.size)
    out.hardware = out.hardware.filter((x) => !(x.kind === 'shelf-pin' && noPins.has(x.nodeId)));
  if (virtual.length) {
    out.panels = out.panels.filter((x) => !virtual.includes(x));
    const rows = virtual.flatMap((v) =>
      (v.pinRows ?? []).map((r) => ({ ...r, holes: r.holes.map((h) => h + v.box.y - o.y) })),
    );
    if (rows.length) out.sharedPins = rows;
  }
  return out;
}

/**
 * Hole heights 32 mm apart from `lowest` to `highest` that meet none of `behind` (G-739): on multiples of 32, else 16
 * higher, else changing over from one to the other where the holes behind do.
 */
function pinHeights(lowest: Mm, highest: Mm, behind: readonly Mm[]): Mm[] {
  const half = PIN_PITCH / 2;
  const free = (h: Mm) => !behind.some((b) => Math.abs(b - h) < PIN_DIAMETER);
  for (const offset of [0, half]) {
    const holes: Mm[] = [];
    for (
      let h = Math.ceil((lowest - offset) / PIN_PITCH) * PIN_PITCH + offset;
      h <= highest;
      h += PIN_PITCH
    )
      holes.push(h);
    if (holes.length && holes.every(free)) return holes;
  }
  const holes: Mm[] = [];
  for (let h = Math.ceil(lowest / half) * half; h <= highest; h += free(h) ? PIN_PITCH : half)
    if (free(h)) holes.push(h);
  return holes;
}

const SUPPORTS = new Set<PanelRole>(['side', 'divider', 'gable']);

/**
 * Give the vertical panels either side of each adjustable-shelf space a pair of 32 mm hole rows (ADR-023).
 * Both panels of a space get their holes at the same heights above the piece's base, whatever each stands on, so the
 * shelf lies level (G-739). The space's grid starts on a multiple of 32, or 16 higher where a hole would meet one
 * drilled from the panel's other face (`pinHeights`). Rows are set back from the front and rear of the
 * shelves themselves (not the panel), so both rows always carry the shelf.
 */
function addPinRows(
  panels: Panel[],
  spaces: { spaceId: string; op: Box; shelfDepth: Mm; shelves: number }[],
  setback: Mm,
  diags: Diagnostic[],
  openSide?: { face: Face; message: string },
  /** The neighbour's holes on the end panel whose inner face stands at `x`. */
  taken?: PinsTaken & { x: Mm },
  base: Mm = 0,
): Set<string> {
  const noPanel = new Set<string>();
  // Side by side from one end, that of the neighbour's holes, so each space meets only holes already placed.
  const fromRight = taken?.end === 'right';
  const inOrder = [...spaces].sort((a, b) =>
    fromRight ? b.op.x + b.op.w - (a.op.x + a.op.w) : a.op.x - b.op.x,
  );
  for (const { spaceId, op, shelfDepth, shelves } of inOrder) {
    const sides: [Face, (p: Panel) => boolean][] = [
      ['+x', (p) => p.box.x + p.box.w === op.x],
      ['-x', (p) => p.box.x === op.x + op.w],
    ];
    const found = sides.map(([face, touches]) => ({
      face,
      panel: panels.find(
        (p) =>
          SUPPORTS.has(p.role) &&
          p.thicknessAxis === 'x' &&
          touches(p) &&
          p.box.y <= op.y &&
          p.box.y + p.box.h >= op.y + op.h &&
          p.box.z <= op.z &&
          p.box.z + p.box.d >= op.z + op.d,
      ),
    }));
    // A loose shelf needs a panel on both sides (ADR-196): an error, no holes on either side, no pins scheduled.
    const missing = found.find((f) => !f.panel);
    if (missing) {
      diags.push({
        severity: 'error',
        code: 'pin-rows-no-panel',
        message:
          openSide?.face === missing.face
            ? openSide.message
            : tx(
                'One side of this space has no panel, so its shelves cannot rest on pins; make them fixed.',
              ),
        nodeId: spaceId,
      });
      noPanel.add(spaceId);
      continue;
    }
    if (shelfDepth < 2 * setback + PIN_PITCH) {
      diags.push({
        severity: 'warning',
        code: 'pin-rows-shallow',
        message: tx(
          'Shelves {d} mm deep are too shallow for two pin rows {s} mm from their edges.',
          { d: shelfDepth, s: setback },
        ),
        nodeId: spaceId,
      });
      continue;
    }
    // Holes drilled from the other face of either panel, above the base.
    const behind = found.flatMap(({ face, panel }) => [
      ...(panel?.pinRows ?? [])
        .filter((r) => r.face !== face)
        .flatMap((r) => r.holes.map((h) => h + panel!.box.y - base)),
      ...(taken && (face === '+x' ? op.x : op.x + op.w) === taken.x ? taken.at : []),
    ]);
    const heights = pinHeights(
      op.y - base + 2 * PIN_PITCH,
      op.y + op.h - base - 2 * PIN_PITCH,
      behind,
    );
    if (!heights.length) {
      // A shelf on pins needs holes; without them it would rest on nothing.
      diags.push({
        severity: 'error',
        code: 'pin-rows-short',
        message: tx(
          'This space is {h} mm high: no room for shelf-pin holes {c} mm clear of its top and bottom. Make the shelves fixed or the space taller.',
          { h: op.h, c: 2 * PIN_PITCH },
        ),
        nodeId: spaceId,
      });
      continue;
    }
    // Each shelf needs its own hole height (G-741).
    if (heights.length < shelves)
      diags.push({
        severity: 'error',
        code: 'pin-rows-few',
        message: tx(
          'This space has {holes|# shelf-pin hole height|# shelf-pin hole heights} for {n} adjustable shelves: each needs its own. Use fewer shelves, make them fixed or make the space taller.',
          { holes: heights.length, n: shelves },
        ),
        nodeId: spaceId,
      });
    for (const { face, panel } of found) {
      if (!panel) continue; // never: every side has a panel here
      const holes = heights.map((h) => h + base - panel.box.y);
      const rear = op.z - panel.box.z + setback,
        front = op.z + shelfDepth - panel.box.z - setback;
      const rows: PinRows = { face, rows: [rear, front], holes, diameter: PIN_DIAMETER };
      panel.pinRows = [...(panel.pinRows ?? []), rows];
    }
  }
  return noPanel;
}
