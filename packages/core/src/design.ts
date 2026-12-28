import type {
  CabinetParams,
  CornerParams,
  DeskParams,
  Design,
  DrawerSettings,
  FrameKind,
  FrameParams,
  Material,
  PanelParams,
  Product,
  Space,
  SpaceKind,
  SplitSize,
} from './types';
import { BACK_OVERSIZE_MAX } from './backOversize';
import { HANDLE_DEPTH_MAX } from './limits';
import { isFinish, materialImageProblems } from './surface';
import { bandProblems, materialLabelProblems, productRefProblems } from './materials';
import { MATERIAL_ROLES } from './roles';
import { t } from '@furniture-builder/i18n';
import { validOwned } from './owned';
import { ROOMS } from './catalog/types';
import { KIT_EDITS } from './types';
import { isDesignTarget, MAX_EXPR, MAX_VARIABLE_NAME, MAX_VARIABLES, NAME_RE } from './varLimits';
import { hasInfill, hasRearInfill } from './infill';
import { isInt as isIntIn, isObj } from './guards';

type PedestalSide = 'left' | 'right';

export const newId = (): string =>
  (
    globalThis.crypto?.randomUUID?.() ??
    // Only the first 8 characters are kept, so the random part comes first (the time alone repeats).
    `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
  ).slice(0, 8);

/** A copy of this space tree with fresh ids throughout. */
export const renew = (s: Space): Space =>
  s.kind === 'split'
    ? { ...s, id: newId(), children: s.children.map(renew) }
    : { ...s, id: newId() };

/** User's stock (2026-10-21): PAL and HDF 2800 × 2070, MDF 2440 × 1220, 10 mm trim per edge, 4 mm kerf. */
export const DEFAULT_KERF = 4;

/** Where a wall unit's underside sits above the floor when nothing else is chosen (mm); the default of `mountHeight`. */
export const DEFAULT_MOUNT_HEIGHT = 1450;
const DEFAULT_TRIM = 10;
export function defaultSheetFor(m: Pick<Material, 'id' | 'name'>): NonNullable<Material['sheet']> {
  const mdf = /mdf/i.test(m.id) || /mdf/i.test(m.name);
  return mdf
    ? { length: 2440, width: 1220, trim: DEFAULT_TRIM, count: null }
    : { length: 2800, width: 2070, trim: DEFAULT_TRIM, count: null };
}
export const sheetOf = (m: Material) => m.sheet ?? defaultSheetFor(m);
export const kerfOf = (d: Design) => d.cutting?.kerf ?? DEFAULT_KERF;

/**
 * The document shape this app writes: 21 adds a handle depth (ADR-330) and drawers under a frame (ADR-331); 20 added a back oversize (ADR-327) and mount 'wall-fixed' (ADR-328); 19 added closed cells (`infill`, ADR-293); 18 added a cabinet with no top (ADR-321); 17 added a mirrored sink-drawer notch
 * (ADR-316); 16 added a mirrored sliding set
 * (ADR-315); 15 added a board's leftover pieces (ADR-302); 14 added a band's tolerances and
 * edgebander settings (ADR-301); 13 added merged
 * assembly steps (ADR-300); 12 added a kit lock and the room Custom (ADR-298); 11 added a cabinet's Open
 * both sides (ADR-292); 10 added a split's staggered rows (ADR-282); 9 added the user's assembly steps and the lounger and daybed ends (ADR-207)
 * and a split's `remainderFirst` on mirrored copies (ADR-205); 8 added role and part bands (ADR-188); 7 added corner
 * mount (ADR-177); 6 added role boards (ADR-163); 1 to 20 still load.
 */
export const SCHEMA_VERSION = 21;

/**
 * Older versions → 21 in memory: version 1 gets stock sheets and cutting settings; 2 → … → 21 add only optional fields
 * (band specs, part boards, seller products, role boards, corner mount, role and part bands, assembly steps and
 * frame ends, a split's remainder order, staggered rows, Open both sides, a kit lock, merged assembly steps, band
 * tolerances and edgebander settings, leftover pieces, mirrored sliding sets and sink-drawer notches, a cabinet with no
 * top, closed cells, a back oversize and mount 'wall-fixed', a handle depth and drawers under a frame), so nothing else changes.
 * Returns the same object when already current.
 */
export function upgradeDesign(d: Design): Design {
  if (d.schemaVersion === SCHEMA_VERSION && d.cutting && d.materials.every((m) => m.sheet))
    return d;
  return {
    ...d,
    schemaVersion: SCHEMA_VERSION,
    cutting: d.cutting ?? { kerf: DEFAULT_KERF },
    materials: d.materials.map((m) => (m.sheet ? m : { ...m, sheet: defaultSheetFor(m) })),
  };
}

const baseMaterials = (): Material[] => [
  { id: 'pal18', name: 'PAL 18 white', thickness: 18, grain: false, color: '#ecebe6' },
  { id: 'pal18oak', name: 'PAL 18 oak', thickness: 18, grain: true, color: '#c9a36b' },
  { id: 'pal16', name: 'PAL 16 white', thickness: 16, grain: false, color: '#f1f0ea' },
  { id: 'mdf18', name: 'MDF 18 painted', thickness: 18, grain: false, color: '#b9c4c9' },
  { id: 'hdf3', name: 'HDF 3', thickness: 3, grain: false, color: '#a89a86' },
];
export const defaultMaterials = (): Material[] =>
  baseMaterials().map((m) => ({ ...m, sheet: defaultSheetFor(m) }));

export const defaultDrawers = (): DrawerSettings => ({
  sideClearance: 13,
  verticalClearance: 30,
  rearClearance: 10,
  runnerLengths: [250, 300, 350, 400, 450, 500, 550, 600],
  // One PAL 18 for every part by default (ADR-164); the Material dialog changes any role.
  boxMaterialId: 'pal18',
  bottomMaterialId: 'pal18',
});

export function makeSpace(kind: SpaceKind, id = newId()): Space {
  switch (kind) {
    case 'empty':
      return { id, kind };
    case 'shelves':
      return { id, kind, count: 2 };
    case 'hanging':
      return { id, kind, railDrop: 60 };
    case 'drawers':
      return { id, kind, count: 3 };
    case 'split':
      return {
        id,
        kind,
        axis: 'x',
        sizes: [fr(), fr()],
        children: [makeSpace('shelves'), makeSpace('shelves')],
      };
  }
}
export const fr = (value = 1): SplitSize => ({ mode: 'fr', value });
export const mm = (value: number): SplitSize => ({ mode: 'mm', value });

export const cabinetDefaults = (interior: Space): CabinetParams => ({
  width: 800,
  height: 900,
  depth: 450,
  bodyMaterialId: 'pal18',
  frontMaterialId: 'pal18',
  backMaterialId: 'pal18',
  top: 'over',
  back: 'applied',
  backInset: 15,
  plinthHeight: 80,
  plinthSetback: 40,
  frontGap: 3,
  shelfSetback: 20,
  shelfClearance: 1,
  pinRowSetback: 37,
  drawers: defaultDrawers(),
  interior,
});

export const cornerDefaults = (variant: CornerParams['variant']): CornerParams => ({
  variant,
  side: 'left',
  width: variant === 'blind' ? 1000 : 900,
  wingWidth: 900,
  blindWidth: 610,
  height: 720,
  depth: 560,
  bodyMaterialId: 'pal18',
  frontMaterialId: 'pal18',
  backMaterialId: 'pal18',
  top: 'over',
  back: 'applied',
  backInset: 15,
  plinthHeight: 100,
  plinthSetback: 50,
  frontGap: 3,
  shelfSetback: 20,
  drawers: defaultDrawers(),
  interior: {
    id: newId(),
    kind: 'shelves',
    count: 1,
    front: { kind: 'doors', count: 1, ...(variant === 'blind' ? { hinge: 'right' as const } : {}) },
  },
  wingInterior: {
    id: newId(),
    kind: 'shelves',
    count: 1,
    front: variant === 'l-shape' ? { kind: 'doors', count: 1, hinge: 'left' } : null,
  },
});

export const deskDefaults = (): DeskParams => ({
  width: 1400,
  depth: 700,
  height: 750,
  topMaterialId: 'pal18',
  bodyMaterialId: 'pal18',
  frontOverhang: 30,
  support: 'pedestal-left',
  pedestal: {
    width: 420,
    drawerCount: 3,
    left: { id: newId(), kind: 'drawers', count: 3 },
    right: { id: newId(), kind: 'drawers', count: 3 },
  },
  modesty: { enabled: true, height: 350, setback: 120 },
  drawers: defaultDrawers(),
  frontMaterialId: 'pal18',
  frontGap: 3,
});

/** Solid timber for frames (ADR-038): bought in lengths; thickness is nominal (sections vary by part). */
export const solidMaterials = (): Material[] => [
  {
    id: 'beech',
    name: 'Beech, solid',
    thickness: 45,
    grain: true,
    color: '#d8b38a',
    stock: 'solid',
    lengths: [2400, 3000],
  },
  {
    id: 'pine',
    name: 'Pine, solid',
    thickness: 45,
    grain: true,
    color: '#e3c99a',
    stock: 'solid',
    lengths: [2400, 3000],
  },
  {
    id: 'larch',
    name: 'Larch, solid (outdoor)',
    thickness: 45,
    grain: true,
    color: '#c7966a',
    stock: 'solid',
    lengths: [2400, 3000],
  },
];

export const frameDefaults = (kind: FrameKind): FrameParams => {
  const base: FrameParams = {
    kind,
    width: 1600,
    depth: 900,
    height: 750,
    panelMaterialId: 'pal18',
    solidMaterialId: 'beech',
    top: 'panel',
    leg: { w: 60, d: 60 },
    legInset: 20,
    apron: { height: 90, thickness: 22 },
    stretchers: 'none',
    stretcherHeight: 150,
    shelf: null,
    slats: { width: 70, thickness: 20, gap: 40 },
    back: null,
    bed: null,
  };
  switch (kind) {
    case 'table':
      return base;
    case 'bench':
      return {
        ...base,
        width: 1200,
        depth: 380,
        height: 450,
        leg: { w: 45, d: 45 },
        legInset: 30,
        apron: { height: 70, thickness: 22 },
      };
    case 'stool':
      return {
        ...base,
        width: 380,
        depth: 380,
        height: 650,
        leg: { w: 40, d: 40 },
        legInset: 10,
        apron: { height: 60, thickness: 22 },
        stretchers: 'box',
        stretcherHeight: 250,
      };
    case 'chair':
      return {
        ...base,
        width: 450,
        depth: 500,
        height: 880,
        leg: { w: 40, d: 40 },
        legInset: 0,
        apron: { height: 70, thickness: 22 },
        stretchers: 'h',
        stretcherHeight: 150,
        back: { seatHeight: 460, style: 'slats', count: 4, railHeight: 60, angleDeg: 8 },
        slats: { width: 40, thickness: 16, gap: 40 },
      };
    case 'bed':
      return {
        ...base,
        height: 1000,
        panelMaterialId: 'pal18',
        solidMaterialId: 'pine',
        apron: { height: 0, thickness: 25 },
        leg: { w: 45, d: 45 },
        slats: { width: 70, thickness: 20, gap: 50 },
        bed: {
          mattress: { w: 1600, l: 2000 },
          clearance: 10,
          deckHeight: 380,
          railHeight: 180,
          headboardHeight: 1000,
          footboardHeight: 0,
          sidePanelHeight: 0,
          tierGap: 0,
          guardHeight: 300,
        },
      };
  }
};

export const panelDefaults = (purpose: PanelParams['purpose']): PanelParams => ({
  purpose,
  width: purpose === 'filler' ? 50 : purpose === 'cover' ? 580 : 597,
  height: purpose === 'fridge' ? 1200 : purpose === 'cover' ? 870 : 717,
  materialId: 'pal18',
  handle:
    purpose === 'dishwasher' || purpose === 'fridge'
      ? { kind: 'bar', holeSpacing: 128, position: 'top' }
      : null,
});

export function wrap(name: string, product: Product): Design {
  const now = new Date().toISOString();
  const solid = product.kind === 'frame' ? solidMaterials() : [];
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
    materials: [...defaultMaterials(), ...solid],
    product,
    cutting: { kerf: DEFAULT_KERF },
  };
}
export const cabinet = (name: string, over: Partial<CabinetParams>, interior: Space) =>
  wrap(name, {
    kind: 'cabinet',
    id: newId(),
    params: { ...cabinetDefaults(interior), ...over, interior },
  });

/** The blind corner template's description, read from its defaults so it says what it builds (ADR-196). */
function blindDescription(): string {
  const c = cornerDefaults('blind');
  return `${c.blindWidth} mm blind section on the ${c.side}, one door`;
}

interface Template {
  id: string;
  name: string;
  description: string;
  /**
   * The description leaves out the size: Start from shows it before the description, read from the bounds of the
   * catalog row with the same id (G-484), so it states what that row builds, plinth and fronts included.
   */
  sizeFromModel?: true;
  create: () => Design;
}

export const templates: Template[] = [
  {
    id: 'chest',
    name: 'Chest of drawers',
    description: '800 × 900 × 450, four drawers on a plinth',
    create: () => cabinet('Chest of drawers', {}, { id: newId(), kind: 'drawers', count: 4 }),
  },
  {
    id: 'bookcase',
    name: 'Bookcase',
    description: '800 × 1800 × 300, four shelves, white body',
    create: () =>
      cabinet(
        'Bookcase',
        { height: 1800, depth: 300, plinthHeight: 60, shelfSetback: 0 },
        { id: newId(), kind: 'shelves', count: 4 },
      ),
  },
  {
    id: 'base-door',
    name: 'Base cabinet',
    description: 'one shelf behind a door',
    sizeFromModel: true,
    create: () =>
      cabinet(
        'Base cabinet',
        { width: 600, height: 720, depth: 560, plinthHeight: 100, plinthSetback: 50 },
        { id: newId(), kind: 'shelves', count: 1, front: { kind: 'doors', count: 1 } },
      ),
  },
  {
    id: 'sideboard',
    name: 'Sideboard',
    description: '1600 × 800 × 450, doors either side of a drawer bank',
    create: () =>
      cabinet(
        'Sideboard',
        { width: 1600, height: 800 },
        {
          id: newId(),
          kind: 'split',
          axis: 'x',
          sizes: [fr(), mm(500), fr()],
          children: [
            { id: newId(), kind: 'shelves', count: 1, front: { kind: 'doors', count: 1 } },
            { id: newId(), kind: 'drawers', count: 3 },
            { id: newId(), kind: 'shelves', count: 1, front: { kind: 'doors', count: 1 } },
          ],
        },
      ),
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    description: '1200 × 2100 × 600, hanging + shelves behind two doors',
    create: () =>
      cabinet(
        'Wardrobe',
        { width: 1200, height: 2100, depth: 600, plinthHeight: 80 },
        {
          id: newId(),
          kind: 'split',
          axis: 'x',
          sizes: [fr(), fr()],
          front: { kind: 'doors', count: 2 },
          children: [
            {
              id: newId(),
              kind: 'split',
              axis: 'y',
              sizes: [mm(300), fr()],
              children: [
                { id: newId(), kind: 'empty' },
                { id: newId(), kind: 'hanging', railDrop: 50 },
              ],
            },
            { id: newId(), kind: 'shelves', count: 5 },
          ],
        },
      ),
  },
  {
    id: 'wall-cabinet',
    name: 'Wall cabinet',
    description: '800 × 720 × 320, two doors, hung on brackets',
    create: () =>
      cabinet(
        'Wall cabinet',
        {
          width: 800,
          height: 720,
          depth: 320,
          mount: 'wall',
          mountHeight: DEFAULT_MOUNT_HEIGHT,
          plinthHeight: 0,
          back: 'inset',
          backInset: 18,
        },
        { id: newId(), kind: 'shelves', count: 1, front: { kind: 'doors', count: 2 } },
      ),
  },
  {
    id: 'corner-blind',
    name: 'Blind corner base',
    description: blindDescription(),
    sizeFromModel: true,
    create: () =>
      wrap('Blind corner base', { kind: 'corner', id: newId(), params: cornerDefaults('blind') }),
  },
  {
    id: 'corner-l',
    name: 'L-shaped corner base',
    description: 'two wings open to each other, folding door pair',
    sizeFromModel: true,
    create: () =>
      wrap('L-shaped corner base', {
        kind: 'corner',
        id: newId(),
        params: cornerDefaults('l-shape'),
      }),
  },
  {
    id: 'panels',
    name: 'Loose panels',
    description: 'Parts known only by their cut sizes, listed for cutting; not assembled',
    create: () =>
      wrap('Loose panels', {
        kind: 'panels',
        id: newId(),
        params: {
          panels: [
            {
              id: newId(),
              name: 'Panel',
              length: 600,
              width: 300,
              materialId: 'pal18',
              quantity: 1,
            },
          ],
        },
      }),
  },
  {
    id: 'desk-pedestal',
    name: 'Desk with pedestal',
    description: 'three-drawer pedestal left',
    sizeFromModel: true,
    create: () => wrap('Desk with pedestal', { kind: 'desk', id: newId(), params: deskDefaults() }),
  },
  {
    id: 'desk-gables',
    name: 'Panel desk',
    description: 'two panel gables',
    sizeFromModel: true,
    create: () =>
      wrap('Panel desk', {
        kind: 'desk',
        id: newId(),
        params: { ...deskDefaults(), width: 1200, depth: 600, support: 'gables' },
      }),
  },
];

// ---------------------------------------------------------------------------
// Space tree operations (pure, immutable)
// ---------------------------------------------------------------------------

export function findSpace(root: Space, id: string): Space | undefined {
  if (root.id === id) return root;
  if (root.kind === 'split')
    for (const c of root.children) {
      const f = findSpace(c, id);
      if (f) return f;
    }
  return undefined;
}

export function parentOf(root: Space, id: string): Space | undefined {
  if (root.kind !== 'split') return undefined;
  for (const c of root.children) {
    if (c.id === id) return root;
    const f = parentOf(c, id);
    if (f) return f;
  }
  return undefined;
}

/** True when a space around `id` (not the space itself) has a front: the space is inside those doors. */
export function insideDoors(root: Space, id: string): boolean {
  for (let p = parentOf(root, id); p; p = parentOf(root, p.id)) if (p.front) return true;
  return false;
}

export function mapSpace(root: Space, id: string, fn: (s: Space) => Space): Space {
  if (root.id === id) return fn(root);
  if (root.kind === 'split') {
    let changed = false;
    const children = root.children.map((c) => {
      const n = mapSpace(c, id, fn);
      if (n !== c) changed = true;
      return n;
    });
    return changed ? { ...root, children } : root;
  }
  return root;
}

/** Change what a space contains, keeping its id and doors. Drawers cannot keep doors' role as fronts. */
export function changeKind(s: Space, kind: SpaceKind): Space {
  if (s.kind === kind) return s;
  const next = makeSpace(kind, s.id);
  return { ...next, front: s.front ?? null, ...(s.handle ? { handle: s.handle } : {}) };
}

/** Change a drawer count, keeping custom heights in step (new drawers share the rest). */
export function setDrawerCount(s: Space, count: number): Space {
  if (s.kind !== 'drawers') return s;
  const heights = s.heights
    ? count > s.heights.length
      ? [...s.heights, ...Array.from({ length: count - s.heights.length }, () => fr())]
      : s.heights.slice(0, count)
    : undefined;
  return { ...s, count, ...(heights ? { heights } : {}) };
}

/** Most parts one divided space holds (the inspector's Parts counter, the quick-count dividers). */
export const MAX_SPLIT_PARTS = 8;

export function splitSpace(s: Space, axis: 'x' | 'y', parts: number): Space {
  const n = Math.max(2, Math.min(MAX_SPLIT_PARTS, Math.round(parts)));
  const first: Space = { ...s, id: newId(), front: null };
  // New parts start empty (ADR-089): a divider adds a divider and nothing else.
  const children: Space[] = [first, ...Array.from({ length: n - 1 }, () => makeSpace('empty'))];
  return {
    id: s.id,
    kind: 'split',
    axis,
    sizes: children.map(() => fr()),
    children,
    front: s.front ?? null,
  };
}

/**
 * Collapse a split back into one space (keeps id, doors). The first part's contents stay, as when the quick count
 * removes the last divider (ADR-086, ADR-246): the reverse of `splitSpace`, which moved them there.
 */
export const unsplit = (s: Space): Space =>
  s.kind === 'split'
    ? { ...s.children[0], id: s.id, front: s.front ?? s.children[0].front ?? null }
    : s;

/** Whether a space holds anything a change would lose: contents, a front or a handle (ADR-246). */
export const holdsSomething = (s: Space): boolean =>
  s.kind === 'split'
    ? s.children.some(holdsSomething) || !!s.front || !!s.handle
    : s.kind !== 'empty' || !!s.appliance || !!s.infill || !!s.front || !!s.handle;

/**
 * A row of bays: vertical dividers, the same number of fixed shelves in every bay and the same doors on each.
 * The quick layout for base and wall units; anything finer is edited space by space.
 */
interface BayLayout {
  bays: number;
  shelves: number;
  doors: 0 | 1 | 2;
}
export const MAX_BAYS = 8;

/** The bay layout a space tree already has, or null when its inside is laid out some other way. */
export function bayLayoutOf(s: Space): BayLayout | null {
  const one = (c: Space): Omit<BayLayout, 'bays'> | null =>
    c.kind === 'shelves' && !c.adjustable
      ? { shelves: c.count, doors: (c.front?.count ?? 0) as BayLayout['doors'] }
      : null;
  if (s.kind !== 'split') {
    const b = one(s);
    return b ? { bays: 1, ...b } : null;
  }
  if (s.axis !== 'x' || s.front) return null;
  const kids = s.children.map(one);
  const first = kids[0];
  if (!first || kids.some((k) => !k || k.shelves !== first.shelves || k.doors !== first.doors))
    return null;
  return { bays: s.children.length, ...first };
}

/**
 * Lay a space out as bays. Keeps the root id and existing bay ids (so selection and fixed bay widths survive),
 * and the handle of the first bay on every bay.
 */
export function makeBays(l: BayLayout, prev: Space): Space {
  const bays = Math.max(1, Math.min(MAX_BAYS, Math.round(l.bays)));
  const shelves = Math.max(0, Math.min(VALID_MAX_SHELVES, Math.round(l.shelves)));
  const front = l.doors ? { kind: 'doors' as const, count: l.doors } : null;
  const old = prev.kind === 'split' && prev.axis === 'x' ? prev.children : [prev];
  const handle = old[0]?.handle;
  const bay = (i: number, id: string): Space => {
    const was = old[i];
    const hinge =
      was?.front?.kind === 'doors' && was.front.count === 1 && l.doors === 1
        ? was.front.hinge
        : undefined;
    return {
      id,
      kind: 'shelves',
      count: shelves,
      front: front && hinge ? { ...front, hinge } : front,
      ...(handle ? { handle } : {}),
    };
  };
  if (bays === 1) return bay(0, prev.id);
  const sizes =
    prev.kind === 'split' && prev.axis === 'x' && prev.sizes.length === bays
      ? prev.sizes
      : Array.from({ length: bays }, () => fr());
  const children = Array.from({ length: bays }, (_, i) =>
    bay(i, old[i] && old[i].id !== prev.id ? old[i].id : newId()),
  );
  return { id: prev.id, kind: 'split', axis: 'x', sizes, children, front: null };
}

// ---------------------------------------------------------------------------
// Editable space roots of any product (cabinet interior, desk drawer units)
// ---------------------------------------------------------------------------

export const usesPedestal = (p: DeskParams, side: PedestalSide) =>
  p.support === 'two-pedestals' ||
  p.support === (side === 'left' ? 'pedestal-left' : 'pedestal-right');

/** The stored tree, or the legacy equal-drawers unit with a stable id. */
export const pedestalRoot = (p: DeskParams, side: PedestalSide, deskId: string): Space =>
  p.pedestal[side] ?? {
    id: `${deskId}:ped-${side}:drawers`,
    kind: 'drawers',
    count: p.pedestal.drawerCount,
  };

/** Editable space trees of a product, each with the name shown in breadcrumbs. */
interface ProductRoot {
  root: Space;
  label: string;
  side?: PedestalSide;
  wing?: 'a' | 'b';
}

export function productRoots(prod: Product): ProductRoot[] {
  if (prod.kind === 'cabinet') return [{ root: prod.params.interior, label: t('Interior') }];
  if (prod.kind === 'panel' || prod.kind === 'frame' || prod.kind === 'panels') return [];
  if (prod.kind === 'corner') {
    if (prod.params.variant === 'diagonal')
      return [{ root: prod.params.interior, label: t('Interior'), wing: 'a' }];
    return prod.params.variant === 'blind'
      ? [{ root: prod.params.interior, label: t('Usable section'), wing: 'a' }]
      : [
          { root: prod.params.interior, label: t('Back-wall wing'), wing: 'a' },
          { root: prod.params.wingInterior, label: t('Side-wall wing'), wing: 'b' },
        ];
  }
  const desk = prod.params;
  return (['left', 'right'] as const)
    .filter((s) => usesPedestal(desk, s))
    .map((side) => ({
      root: pedestalRoot(desk, side, prod.id),
      side,
      label: side === 'left' ? t('Left drawer unit') : t('Right drawer unit'),
    }));
}

export function findInProduct(
  prod: Product,
  id: string,
): ({ space: Space } & ProductRoot) | undefined {
  for (const r of productRoots(prod)) {
    const space = findSpace(r.root, id);
    if (space) return { space, ...r };
  }
  return undefined;
}

export function mapProductSpace(prod: Product, id: string, fn: (s: Space) => Space): Product {
  if (prod.kind === 'cabinet') {
    const interior = mapSpace(prod.params.interior, id, fn);
    return interior === prod.params.interior
      ? prod
      : { ...prod, params: { ...prod.params, interior } };
  }
  if (prod.kind === 'corner') {
    const interior = mapSpace(prod.params.interior, id, fn);
    if (interior !== prod.params.interior) return { ...prod, params: { ...prod.params, interior } };
    const wingInterior = mapSpace(prod.params.wingInterior, id, fn);
    return wingInterior === prod.params.wingInterior
      ? prod
      : { ...prod, params: { ...prod.params, wingInterior } };
  }
  if (prod.kind !== 'desk') return prod;
  const desk = prod.params;
  for (const { root, side } of productRoots(prod)) {
    const next = mapSpace(root, id, fn);
    if (next !== root)
      return { ...prod, params: { ...desk, pedestal: { ...desk.pedestal, [side!]: next } } };
  }
  return prod;
}

export function setProductParams<P extends Product>(prod: P, patch: Partial<P['params']>): P {
  return { ...prod, params: { ...prod.params, ...patch } } as P;
}

// ---------------------------------------------------------------------------
// Validation of an untrusted design (JSON import / storage)
// ---------------------------------------------------------------------------

const VALID_MAX_SHELVES = 50;
const MAX_MM = 100_000;
const VALID_MAX_DRAWERS = 20;
export const MAX_LOOSE = 100;

/** A safe integer of `min` or more, no upper bound (callers check their own maximum). */
const isInt = (v: unknown, min = 0) => isIntIn(v, min, Number.MAX_SAFE_INTEGER);
/** The longest text a design document holds, a piece's name among them. */
export const MAX_TEXT = 499;
const isStr = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXT;

const validSize = (z: unknown) =>
  isObj(z) &&
  ((z.mode === 'mm' && isInt(z.value, 1) && (z.value as number) <= MAX_MM) ||
    (z.mode === 'fr' && typeof z.value === 'number' && z.value >= 0.01 && z.value <= 1000));

function validFront(f: unknown): boolean {
  if (!isObj(f)) return false;
  if (f.kind === 'doors')
    return (
      (f.count === 1 || f.count === 2) &&
      (f.hinge === undefined || f.hinge === 'left' || f.hinge === 'right') &&
      (f.mirrored === undefined || f.mirrored === true)
    );
  if (f.kind === 'sliding')
    return (
      [2, 3, 4].includes(f.count as number) &&
      (f.overlap === undefined || (isInt(f.overlap) && (f.overlap as number) <= 200)) &&
      (f.track === undefined || (isInt(f.track, 1) && (f.track as number) <= 300)) &&
      (f.mirrored === undefined || f.mirrored === true)
    );
  if (f.kind === 'flap')
    return (
      f.count === 1 &&
      (f.direction === 'up' || f.direction === 'down') &&
      (f.fitting === undefined || (typeof f.fitting === 'string' && f.fitting.length <= 200))
    );
  return false;
}

const isOptStr = (v: unknown, max = 300) =>
  v === undefined || (typeof v === 'string' && v.length <= max);

/** A board per part (schemaVersion 4): panel id → a material of the piece; checked when present, never throws. */
function validatePartMaterials(pm: unknown, version: unknown, mids: Set<string>, errs: string[]) {
  if (pm === undefined) return;
  if (!isObj(pm) || Object.keys(pm).length > 2000) return void errs.push(t('Invalid part boards'));
  if ((version as number) < 4) errs.push(t('Part boards need schemaVersion 4'));
  for (const [k, v] of Object.entries(pm))
    if (!k || !mids.has(v as string))
      errs.push(t('Part board for {k} refers to an unknown material', { k }));
}

const ROLE_BOARD_ROLES: readonly string[] = ['top', 'bottom', 'side', 'shelf', 'divider'];
/** A board per part role (schemaVersion 6, ADR-163): role → a material of the piece; checked when present, never throws. */
function validateRoleMaterials(rm: unknown, version: unknown, mids: Set<string>, errs: string[]) {
  if (rm === undefined) return;
  if (!isObj(rm)) return void errs.push(t('Invalid role boards'));
  if ((version as number) < 6) errs.push(t('Role boards need schemaVersion 6'));
  for (const [k, v] of Object.entries(rm))
    if (!ROLE_BOARD_ROLES.includes(k) || !mids.has(v as string))
      errs.push(t('Role board for {k} refers to an unknown role or material', { k }));
}

/** Every band of a design document: the boards' and fronts' bands, and the role and part bands (ADR-077, ADR-188). */
function bandsOf(d: Record<string, unknown>): unknown[] {
  const out: unknown[] = [];
  if (Array.isArray(d.materials))
    for (const m of d.materials) if (isObj(m)) out.push(m.band, m.frontBand);
  for (const k of ['roleBands', 'partBands'])
    if (isObj(d[k])) out.push(...Object.values(d[k] as Record<string, unknown>));
  return out;
}
/** A band carries any of the ADR-301 fields (schemaVersion 14). */
const hasBandGuide = (d: Record<string, unknown>) =>
  bandsOf(d).some(
    (b) =>
      isObj(b) &&
      (b.thicknessTolerance !== undefined ||
        b.widthTolerance !== undefined ||
        b.overhang !== undefined ||
        b.edgebander !== undefined),
  );

/** Edge bands per role and per part (schemaVersion 8, ADR-188); checked when present, never throws. */
function validateBands(d: Record<string, unknown>, errs: string[]) {
  const rb = d.roleBands,
    pb = d.partBands;
  if (rb === undefined && pb === undefined) return;
  if ((d.schemaVersion as number) < 8) errs.push(t('Role and part bands need schemaVersion 8'));
  if (rb !== undefined) {
    if (!isObj(rb)) errs.push(t('Invalid role bands'));
    else
      for (const [k, v] of Object.entries(rb))
        if (!(MATERIAL_ROLES as readonly string[]).includes(k) || bandProblems(v).length)
          errs.push(t('Invalid band for {k}', { k }));
  }
  if (pb !== undefined) {
    if (!isObj(pb) || Object.keys(pb).length > 2000) errs.push(t('Invalid part bands'));
    else
      for (const [k, v] of Object.entries(pb))
        if (!k || bandProblems(v).length) errs.push(t('Invalid band for {k}', { k }));
  }
}

/** Parts the user already owns (schemaVersion 9, ADR-271); checked when present, never throws. */
function validateOwnedParts(d: Record<string, unknown>, errs: string[]) {
  if (d.ownedParts === undefined) return;
  if ((d.schemaVersion as number) < 9) errs.push(t('Owned parts need schemaVersion 9'));
  if (!validOwned(d.ownedParts)) errs.push(t('Invalid owned parts'));
}

/** Seller units bought per scheduled item: more than 0, at most 1000, at most 3 decimals. */
export const validPer = (v: unknown): v is number =>
  typeof v === 'number' && v > 0 && v <= 1000 && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-9;

/** ADR-161: seller products on hardware lines and added items (schemaVersion 5); checked when present, never throws. */
function validateSellerChoices(d: Record<string, unknown>, errs: string[]) {
  const hp = d.hardwareProducts,
    items = d.sellerItems;
  if (hp === undefined && items === undefined) return;
  if ((d.schemaVersion as number) < 5) errs.push(t('Seller products need schemaVersion 5'));
  if (hp !== undefined) {
    if (!isObj(hp) || Object.keys(hp).length > 500) errs.push(t('Invalid hardware products'));
    else
      for (const [k, v] of Object.entries(hp))
        if (
          !k ||
          k.length > 300 ||
          productRefProblems(v).length ||
          !validPer((v as { per?: unknown }).per)
        )
          errs.push(t('Invalid hardware product for {k}', { k }));
  }
  if (items !== undefined) {
    if (!Array.isArray(items) || items.length > 500) errs.push(t('Invalid seller items'));
    else
      for (const v of items)
        if (productRefProblems(v).length || !isInt(v.quantity, 1) || v.quantity > 9999)
          errs.push(t('Invalid seller item'));
  }
}

/** Most leftover pieces one board keeps (ADR-302). */
export const MAX_LEFTOVERS = 50;

/** A board's leftover pieces (ADR-302, schemaVersion 15): whole mm from 1 to 20 000, at most 50; null = fine. */
function leftoverProblem(v: unknown, version: unknown): string | null {
  if ((version as number) < 15) return t('leftovers need schemaVersion 15');
  return leftoverListProblem(v);
}

/** A list of leftover pieces, a board's (ADR-302) or a project's merged board's (ADR-317); null = fine. */
export function leftoverListProblem(v: unknown): string | null {
  if (!Array.isArray(v) || v.length > MAX_LEFTOVERS)
    return t('at most {n} pieces', { n: MAX_LEFTOVERS });
  for (const o of v)
    if (
      !isObj(o) ||
      !isInt(o.length, 1) ||
      !isInt(o.width, 1) ||
      (o.length as number) > 20_000 ||
      (o.width as number) > 20_000
    )
      return t('sizes must be whole mm from 1 to 20 000');
  return null;
}

/** ADR-028: optional catalog metadata; checked when present, never throws. */
function validateCatalog(c: unknown, version: unknown, errs: string[]) {
  if (c === undefined) return;
  if (!isObj(c)) {
    errs.push(t('Invalid catalog metadata'));
    return;
  }
  for (const k of ['category', 'brand', 'productName', 'articleNumber', 'hardwareToChoose'])
    if (!isOptStr(c[k])) errs.push(t('Invalid catalog {k}', { k }));
  // A kit (ADR-298, schemaVersion 12): a non-empty list of known edits, each once.
  if (c.kit !== undefined) {
    if ((version as number) < 12) errs.push(t('A kit needs schemaVersion 12'));
    const allow = isObj(c.kit) ? c.kit.allow : undefined;
    if (
      !Array.isArray(allow) ||
      !allow.length ||
      new Set(allow).size !== allow.length ||
      !allow.every((a) => (KIT_EDITS as readonly unknown[]).includes(a))
    )
      errs.push(t('Invalid kit'));
  }
  const o = c.origin;
  if (o === undefined) return;
  if (
    !isObj(o) ||
    !isStr(o.catalogId) ||
    !isInt(o.revision) ||
    !isStr(o.productName) ||
    !isStr(o.takenAt) ||
    !isOptStr(o.brand) ||
    !isOptStr(o.variantId)
  ) {
    errs.push(t('Invalid catalog origin'));
    return;
  }
  // The rooms of the user's own family (ADR-210): known rooms only, from schemaVersion 9.
  if (o.rooms !== undefined) {
    if ((version as number) < 9) errs.push(t('Catalog origin rooms need schemaVersion 9'));
    if (
      !Array.isArray(o.rooms) ||
      !o.rooms.length ||
      o.rooms.length > ROOMS.length ||
      !o.rooms.every((r) => (ROOMS as readonly unknown[]).includes(r))
    )
      errs.push(t('Invalid catalog origin rooms'));
    // The room Custom is new in schemaVersion 12 (ADR-298).
    if ((version as number) < 12 && Array.isArray(o.rooms) && o.rooms.includes('custom'))
      errs.push(t('The room Custom needs schemaVersion 12'));
  }
  if (
    o.sourceUrl !== undefined &&
    !(
      typeof o.sourceUrl === 'string' &&
      /^https?:\/\//.test(o.sourceUrl) &&
      o.sourceUrl.length < 2000
    )
  )
    errs.push(t('Catalog source link must be an http(s) address'));
}

/**
 * The piece's own variables and bindings (ADR-210, schemaVersion 9): the limits of project variables (ADR-166); a
 * binding drives a size or a division, never a position. Formulas are checked as diagnostics, not here (ADR-008).
 */
function validateDesignVariables(d: Record<string, unknown>, errs: string[]) {
  const vars = d.variables,
    binds = d.bindings;
  if (vars === undefined && binds === undefined) return;
  if ((d.schemaVersion as number) < 9) errs.push(t('Piece variables need schemaVersion 9'));
  if (vars !== undefined) {
    if (!Array.isArray(vars) || vars.length > MAX_VARIABLES) errs.push(t('Invalid variables'));
    else {
      const ids = new Set<string>(),
        names = new Set<string>();
      for (const v of vars) {
        const name = isObj(v) && typeof v.name === 'string' ? v.name.trim() : '';
        if (
          !isObj(v) ||
          !isStr(v.id) ||
          ids.has(v.id as string) ||
          !name ||
          name.length > MAX_VARIABLE_NAME ||
          !NAME_RE.test(name) ||
          names.has(name.toLowerCase()) ||
          typeof v.expr !== 'string' ||
          v.expr.length > MAX_EXPR
        ) {
          errs.push(t('Invalid variable'));
          continue;
        }
        ids.add(v.id as string);
        names.add(name.toLowerCase());
      }
    }
  }
  if (binds !== undefined) {
    if (
      !Array.isArray(binds) ||
      binds.length > 200 ||
      !binds.every(
        (b) =>
          isObj(b) &&
          isDesignTarget(b.target) &&
          typeof b.expr === 'string' &&
          b.expr.length <= MAX_EXPR,
      ) ||
      new Set(binds.map((b) => (isObj(b) ? b.target : ''))).size !== binds.length
    )
      errs.push(t('Invalid piece bindings'));
  }
}

/** ADR-046: the wizard answers a piece was made from; checked when present, never geometry. */
function validateWizard(w: unknown, errs: string[]) {
  if (w === undefined) return;
  const a = isObj(w) ? w.answers : undefined;
  if (!isObj(a) || Object.keys(a).length > 100 || JSON.stringify(a).length > 20_000) {
    errs.push(t('Invalid wizard answers'));
    return;
  }
  const scalar = (v: unknown) =>
    (typeof v === 'string' && v.length <= 500) || (typeof v === 'number' && Number.isFinite(v));
  const item = (v: unknown) =>
    scalar(v) ||
    (isObj(v) &&
      typeof v.kind === 'string' &&
      v.kind.length <= 50 &&
      typeof v.shelves === 'number' &&
      Number.isFinite(v.shelves) &&
      typeof v.drawers === 'number' &&
      Number.isFinite(v.drawers));
  for (const v of Object.values(a))
    if (!(scalar(v) || (Array.isArray(v) && v.length <= 20 && v.every(item)))) {
      errs.push(t('Invalid wizard answers'));
      return;
    }
}

function validateRules(s: unknown, errs: string[]) {
  if (s === undefined) return;
  if (!isObj(s) || (s.rules !== undefined && !isObj(s.rules))) {
    errs.push(t('Invalid settings'));
    return;
  }
  const r = (s.rules ?? {}) as Record<string, unknown>;
  for (const k of ['shelfSpan', 'doorMaxWidth', 'hangerDepth', 'roomHeight'])
    if (r[k] !== undefined && (!isInt(r[k], 1) || (r[k] as number) > MAX_MM))
      errs.push(t('Invalid rule setting {k}', { k }));
}

const validStagger = (r: unknown, rows: number) =>
  isObj(r) &&
  Array.isArray(r.widths) &&
  r.widths.length === 3 &&
  r.widths.every((w) => isInt(w, 1) && (w as number) <= MAX_MM) &&
  isInt(r.seed) &&
  (r.seed as number) < 2 ** 32 &&
  (r.kept === undefined ||
    (Array.isArray(r.kept) &&
      r.kept.length <= rows &&
      r.kept.every((i) => isInt(i) && (i as number) < rows)));

/** Most drawers side by side under a frame (ADR-331). */
export const MAX_UNDER_DRAWERS = 6;

export const validHandleDepth = (v: unknown) =>
  v === undefined || (isInt(v, 1) && (v as number) <= HANDLE_DEPTH_MAX);

/** Whether a product holds a schemaVersion 21 field: a handle depth (ADR-330) or drawers under a frame (ADR-331). */
export const needsSchema21 = (product: unknown): boolean =>
  /"handle":\{[^{}]*"depth"|"under":\{/.test(JSON.stringify(product ?? null));

function validateSpace(s: unknown, errs: string[], seen: Set<string>, depth = 0) {
  if (depth > 12) {
    errs.push(t('Space tree is too deep'));
    return;
  }
  if (!isObj(s) || !isStr(s.id)) {
    errs.push(t('Invalid space'));
    return;
  }
  if (seen.has(s.id as string)) errs.push(t('Duplicate space id {id}', { id: String(s.id) }));
  seen.add(s.id as string);
  if (s.front != null && !validFront(s.front)) errs.push(t('Invalid doors'));
  if (
    s.handle != null &&
    !(
      isObj(s.handle) &&
      ['bar', 'knob', 'push'].includes(s.handle.kind as string) &&
      (s.handle.holeSpacing === undefined ||
        (isInt(s.handle.holeSpacing, 16) && (s.handle.holeSpacing as number) <= 2000)) &&
      (s.handle.position === undefined ||
        ['top', 'centre', 'bottom'].includes(s.handle.position as string)) &&
      validHandleDepth(s.handle.depth)
    )
  )
    errs.push(t('Invalid handle'));
  switch (s.kind) {
    case 'empty':
      if (
        s.appliance !== undefined &&
        !(
          isObj(s.appliance) &&
          ['oven', 'microwave', 'fridge', 'dishwasher', 'hob', 'other'].includes(
            s.appliance.kind as string,
          ) &&
          isInt(s.appliance.w, 1) &&
          isInt(s.appliance.h, 1) &&
          isInt(s.appliance.d, 1) &&
          [s.appliance.w, s.appliance.h, s.appliance.d].every((v) => (v as number) <= MAX_MM)
        )
      )
        errs.push(t('Invalid appliance niche'));
      // ADR-293: its schemaVersion and the piece's back are checked in `validateDesign`.
      if (s.infill !== undefined && !['front', 'rear', 'both'].includes(s.infill as string))
        errs.push(t('Invalid closed panel'));
      return;
    case 'shelves':
      if (!isInt(s.count) || (s.count as number) > VALID_MAX_SHELVES)
        errs.push(t('Invalid shelf count'));
      if (s.adjustable !== undefined && typeof s.adjustable !== 'boolean')
        errs.push(t('Invalid adjustable flag'));
      return;
    case 'drawers':
      if (!isInt(s.count, 1) || (s.count as number) > VALID_MAX_DRAWERS)
        errs.push(t('Invalid drawer count'));
      if (
        s.uCut != null &&
        !(
          isObj(s.uCut) &&
          isInt(s.uCut.width, 1) &&
          isInt(s.uCut.depth, 1) &&
          (s.uCut.width as number) <= MAX_MM &&
          (s.uCut.depth as number) <= MAX_MM &&
          (s.uCut.mirrored === undefined || s.uCut.mirrored === true)
        )
      )
        errs.push(t('Invalid U-cut'));
      if (s.fixedTop !== undefined && typeof s.fixedTop !== 'boolean')
        errs.push(t('Invalid fixed front'));
      if (s.heights !== undefined) {
        if (!Array.isArray(s.heights) || s.heights.length !== s.count)
          errs.push(t('Drawer heights must list one size per drawer'));
        else for (const z of s.heights) if (!validSize(z)) errs.push(t('Invalid drawer height'));
      }
      return;
    case 'hanging':
      if (!isInt(s.railDrop)) errs.push(t('Invalid rail drop'));
      return;
    case 'split':
      if (
        (s.axis !== 'x' && s.axis !== 'y') ||
        !Array.isArray(s.children) ||
        !Array.isArray(s.sizes) ||
        s.children.length !== s.sizes.length ||
        s.children.length < 2
      ) {
        errs.push(t('Invalid split'));
        return;
      }
      for (const z of s.sizes) if (!validSize(z)) errs.push(t('Invalid split size'));
      // ADR-205: only `true` is stored; its schemaVersion is checked in `validateDesign`.
      if (s.remainderFirst !== undefined && s.remainderFirst !== true)
        errs.push(t('Invalid split'));
      // ADR-282: stacked splits only; its schemaVersion is checked in `validateDesign`.
      if (
        s.stagger !== undefined &&
        (s.axis !== 'y' || !validStagger(s.stagger, s.children.length))
      )
        errs.push(t('Invalid staggered rows'));
      for (const c of s.children) validateSpace(c, errs, seen, depth + 1);
      return;
    default:
      errs.push(t('Unknown space kind {kind}', { kind: String(s.kind) }));
  }
}

export function validateDesign(d: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(d)) return [t('Design must be an object')];
  if (
    ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21].includes(
      d.schemaVersion as number,
    )
  )
    errs.push(t('Unsupported schemaVersion'));
  // A band's tolerances and edgebander settings (ADR-301) came with schemaVersion 14.
  if ((d.schemaVersion as number) < 14 && hasBandGuide(d))
    errs.push(t('Band tolerances and edgebander settings need schemaVersion 14'));
  // A handle depth (ADR-330) and drawers under a frame (ADR-331) came with schemaVersion 21.
  if ((d.schemaVersion as number) < 21 && needsSchema21(d.product))
    errs.push(t('A handle depth or drawers under a frame need schemaVersion 21'));
  // A back oversize (ADR-327) and mount 'wall-fixed' (ADR-328) came with schemaVersion 20.
  if (
    (d.schemaVersion as number) < 20 &&
    JSON.stringify(d.product ?? null).includes('"backOversize"')
  )
    errs.push(t('A back oversize needs schemaVersion 20'));
  if (
    (d.schemaVersion as number) < 20 &&
    JSON.stringify(d.product ?? null).includes('"wall-fixed"')
  )
    errs.push(t('Anchoring to a wall cover needs schemaVersion 20'));
  // Closed cells (ADR-293) came with schemaVersion 19.
  if ((d.schemaVersion as number) < 19 && hasInfill(d.product))
    errs.push(t('Closed panels need schemaVersion 19'));
  // A cabinet with no top (ADR-321) came with schemaVersion 18.
  if (
    (d.schemaVersion as number) < 18 &&
    JSON.stringify(d.product ?? null).includes('"topKind":"none"')
  )
    errs.push(t('A cabinet with no top needs schemaVersion 18'));
  // A mirrored sink-drawer notch (ADR-316) came with schemaVersion 17.
  if (
    (d.schemaVersion as number) < 17 &&
    /"uCut":\{[^}]*"mirrored"/.test(JSON.stringify(d.product ?? null))
  )
    errs.push(t('A mirrored sink drawer needs schemaVersion 17'));
  // A mirrored sliding set (ADR-315) came with schemaVersion 16.
  if ((d.schemaVersion as number) < 16 && JSON.stringify(d.product ?? null).includes('"mirrored"'))
    errs.push(t('Mirrored sliding doors need schemaVersion 16'));
  // Staggered rows (ADR-282) came with schemaVersion 10.
  if ((d.schemaVersion as number) < 10 && JSON.stringify(d.product ?? null).includes('"stagger"'))
    errs.push(t('Staggered rows need schemaVersion 10'));
  // A split's remainder order (ADR-205) came with schemaVersion 9.
  if (
    (d.schemaVersion as number) < 9 &&
    JSON.stringify(d.product ?? null).includes('"remainderFirst"')
  )
    errs.push(t('Split remainder order needs schemaVersion 9'));
  if (
    d.cutting !== undefined &&
    !(isObj(d.cutting) && isInt(d.cutting.kerf) && (d.cutting.kerf as number) <= 20)
  )
    errs.push(t('Invalid cutting settings'));
  if (!isStr(d.id) || !isStr(d.name)) errs.push(t('Missing id or name'));
  if (!Array.isArray(d.materials) || !d.materials.length) return [...errs, t('Materials missing')];
  const mids = new Set<string>();
  for (const m of d.materials) {
    if (
      !isObj(m) ||
      !isStr(m.id) ||
      !isStr(m.name) ||
      !isInt(m.thickness, 1) ||
      (m.thickness as number) > 200 ||
      typeof m.grain !== 'boolean' ||
      typeof m.color !== 'string'
    )
      errs.push(t('Invalid material'));
    else if (
      m.sheet !== undefined &&
      !(
        isObj(m.sheet) &&
        isInt(m.sheet.length, 100) &&
        isInt(m.sheet.width, 100) &&
        isInt(m.sheet.trim) &&
        2 * (m.sheet.trim as number) <
          Math.min(m.sheet.length as number, m.sheet.width as number) &&
        (m.sheet.count === null || isInt(m.sheet.count))
      )
    )
      errs.push(t('Invalid sheet for {name}', { name: String(m.name) }));
    else if (m.leftovers !== undefined && leftoverProblem(m.leftovers, d.schemaVersion))
      errs.push(
        t('Invalid leftovers for {name}: {problem}', {
          name: String(m.name),
          problem: leftoverProblem(m.leftovers, d.schemaVersion)!,
        }),
      );
    else if (m.stock !== undefined && m.stock !== 'sheet' && m.stock !== 'solid')
      errs.push(t('Invalid stock for {name}', { name: String(m.name) }));
    else if (
      m.lengths !== undefined &&
      !(
        Array.isArray(m.lengths) &&
        m.lengths.length > 0 &&
        m.lengths.every((v) => isInt(v, 100) && (v as number) <= 20_000)
      )
    )
      errs.push(t('Invalid stock lengths for {name}', { name: String(m.name) }));
    else if (m.image !== undefined && materialImageProblems(m.image).length)
      errs.push(
        t('Invalid picture for {name}: {problems}', {
          name: String(m.name),
          problems: materialImageProblems(m.image).join(', '),
        }),
      );
    else if (m.finish !== undefined && !isFinish(m.finish))
      errs.push(
        t('Invalid finish for {name}: use matte, satin or gloss', { name: String(m.name) }),
      );
    else if (m.band !== undefined && bandProblems(m.band).length)
      errs.push(
        t('Invalid edge band for {name}: {problems}', {
          name: String(m.name),
          problems: bandProblems(m.band).join(', '),
        }),
      );
    else if (m.frontBand !== undefined && bandProblems(m.frontBand).length)
      errs.push(
        t('Invalid front edge band for {name}: {problems}', {
          name: String(m.name),
          problems: bandProblems(m.frontBand).join(', '),
        }),
      );
    else if (materialLabelProblems(m).length)
      errs.push(
        t('Invalid labels for {name}: {problems}', {
          name: String(m.name),
          problems: materialLabelProblems(m).join(', '),
        }),
      );
    else if (mids.has(m.id as string))
      errs.push(t('Duplicate material {id}', { id: String(m.id) }));
    else mids.add(m.id as string);
  }
  const p = d.product;
  if (!isObj(p) || !isStr(p.id) || !isObj(p.params)) return [...errs, t('Invalid product')];
  const params = p.params;
  // Sizes are whole mm up to 100 m: generous for furniture, far from floating-point trouble.
  const ints = (keys: string[], obj: Record<string, unknown>) =>
    keys.forEach((k) => {
      if (!isInt(obj[k]) || (obj[k] as number) > MAX_MM)
        errs.push(t('{k} must be a whole number of mm', { k }));
    });
  const matRef = (k: string, obj: Record<string, unknown>) => {
    if (!mids.has(obj[k] as string)) errs.push(t('{k} refers to an unknown material', { k }));
  };
  validatePartMaterials(d.partMaterials, d.schemaVersion, mids, errs);
  validateRoleMaterials(d.roleMaterials, d.schemaVersion, mids, errs);
  validateBands(d, errs);
  validateOwnedParts(d, errs);
  validateCatalog(d.catalog, d.schemaVersion, errs);
  validateDesignVariables(d, errs);
  validateSellerChoices(d, errs);
  validateRules(d.settings, errs);
  validateWizard(d.wizard, errs);
  validateAssembly(d, errs);
  if (p.kind === 'panels') {
    if (!Array.isArray(params.panels) || params.panels.length > MAX_LOOSE)
      return [...errs, t('Invalid panel list')];
    const ids = new Set<string>();
    for (const lp of params.panels) {
      if (
        !isObj(lp) ||
        !isStr(lp.id) ||
        ids.has(lp.id as string) ||
        typeof lp.name !== 'string' ||
        lp.name.length > 200
      ) {
        errs.push(t('Invalid panel'));
        continue;
      }
      ids.add(lp.id as string);
      ints(['length', 'width'], lp);
      if (!isInt(lp.quantity, 1) || (lp.quantity as number) > MAX_LOOSE)
        errs.push(
          t('Quantity of {name} must be 1 to {max}', { name: String(lp.name), max: MAX_LOOSE }),
        );
      matRef('materialId', lp);
      if (lp.place !== undefined) {
        const pl = lp.place;
        if (
          !isObj(pl) ||
          !['flat-x', 'flat-z', 'edge-x', 'edge-z', 'up-x', 'up-z'].includes(pl.lie as string)
        )
          errs.push(t('Invalid place for {name}', { name: String(lp.name) }));
        else ints(['x', 'y', 'z'], pl);
        if (lp.quantity !== 1)
          errs.push(
            t('{name}: a placed panel has quantity 1 (list each copy with its own place)', {
              name: String(lp.name),
            }),
          );
      }
    }
    if (params.joints !== undefined) {
      if (!Array.isArray(params.joints) || params.joints.length > 4 * MAX_LOOSE)
        errs.push(t('Invalid joints'));
      else
        for (const j of params.joints)
          if (
            !isObj(j) ||
            j.kind !== 'screwed' ||
            !ids.has(j.a as string) ||
            !ids.has(j.b as string) ||
            j.a === j.b
          )
            errs.push(t('Invalid joint'));
    }
    if (params.note !== undefined && typeof params.note !== 'string') errs.push(t('Invalid note'));
    return errs;
  }
  if (p.kind === 'panel') {
    ints(['width', 'height'], params);
    matRef('materialId', params);
    if (!['dishwasher', 'fridge', 'cover', 'filler'].includes(params.purpose as string))
      errs.push(t('Invalid panel purpose'));
    if (
      params.handle != null &&
      !(
        isObj(params.handle) &&
        ['bar', 'knob', 'push'].includes(params.handle.kind as string) &&
        validHandleDepth(params.handle.depth)
      )
    )
      errs.push(t('Invalid handle'));
    return errs;
  }
  if (p.kind === 'frame') {
    validateFrame(params, errs, ints, matRef);
    validateFrameEnds(params, d.schemaVersion, errs);
    return errs;
  }
  const dr = params.drawers;
  if (!isObj(dr) || !Array.isArray(dr.runnerLengths) || !dr.runnerLengths.every((v) => isInt(v, 1)))
    errs.push(t('Invalid drawer settings'));
  else {
    ints(['sideClearance', 'verticalClearance', 'rearClearance'], dr);
    matRef('boxMaterialId', dr);
    matRef('bottomMaterialId', dr);
    if (dr.innerFront !== undefined && typeof dr.innerFront !== 'boolean')
      errs.push(t('Invalid drawer settings'));
  }
  if (p.kind === 'cabinet') {
    ints(
      [
        'width',
        'height',
        'depth',
        'backInset',
        'plinthHeight',
        'plinthSetback',
        'frontGap',
        'shelfSetback',
      ],
      params,
    );
    ['bodyMaterialId', 'frontMaterialId', 'backMaterialId'].forEach((k) => matRef(k, params));
    if (params.top !== 'over' && params.top !== 'between') errs.push(t('Invalid top joint'));
    if (
      params.bottom !== undefined &&
      !['between', 'under', 'none'].includes(params.bottom as string)
    )
      errs.push(t('Invalid bottom joint'));
    if (
      params.topKind !== undefined &&
      !['panel', 'rails', 'none'].includes(params.topKind as string)
    )
      errs.push(t('Invalid top kind'));
    if (
      params.railDepth !== undefined &&
      (!isInt(params.railDepth, 1) || (params.railDepth as number) > 1000)
    )
      errs.push(t('railDepth must be a whole number of mm'));
    if (params.topLayers !== undefined && params.topLayers !== 1 && params.topLayers !== 2)
      errs.push(t('topLayers must be 1 or 2'));
    if (
      params.shelfClearance !== undefined &&
      (!isInt(params.shelfClearance) || (params.shelfClearance as number) > 20)
    )
      errs.push(t('shelfClearance must be a whole number of mm'));
    if (
      params.pinRowSetback !== undefined &&
      (!isInt(params.pinRowSetback, 8) || (params.pinRowSetback as number) > 300)
    )
      errs.push(t('pinRowSetback must be 8 to 300 mm'));
    if (
      params.frontStyle !== undefined &&
      !['overlay', 'half', 'inset'].includes(params.frontStyle as string)
    )
      errs.push(t('Invalid front style'));
    if (params.mount !== undefined && !['floor', 'wall', 'wall-fixed'].includes(String(params.mount)))
      errs.push(t('Invalid mount'));
    if (params.mountHeight !== undefined && !isInt(params.mountHeight))
      errs.push(t('mountHeight must be a whole number of mm'));
    if (!['none', 'applied', 'inset'].includes(params.back as string)) errs.push(t('Invalid back'));
    if (
      params.backOversize !== undefined &&
      (!isInt(params.backOversize) || (params.backOversize as number) > BACK_OVERSIZE_MAX)
    )
      errs.push(
        t('The back oversize must be a whole number of mm from 0 to {n}', { n: BACK_OVERSIZE_MAX }),
      );
    // Open both sides (ADR-292, schemaVersion 11): only `true`, only on a piece with no back.
    if (params.twoFaced !== undefined) {
      if (params.twoFaced !== true || params.back !== 'none')
        errs.push(t('Open both sides needs a piece with no back'));
      if ((d.schemaVersion as number) < 11) errs.push(t('Open both sides needs schemaVersion 11'));
    }
    // ADR-293: a rear panel needs a piece with no back.
    if (params.back !== 'none' && hasRearInfill(params.interior))
      errs.push(t('A closed panel on the rear needs a piece with no back.'));
    validateSpace(params.interior, errs, new Set());
  } else if (p.kind === 'desk') {
    // A desk's drawer units have a back (ADR-293).
    if (hasRearInfill(params.pedestal))
      errs.push(t('A closed panel on the rear needs a piece with no back.'));
    ints(['width', 'depth', 'height', 'frontOverhang', 'frontGap'], params);
    ['topMaterialId', 'bodyMaterialId', 'frontMaterialId'].forEach((k) => matRef(k, params));
    if (
      !['gables', 'pedestal-left', 'pedestal-right', 'two-pedestals'].includes(
        params.support as string,
      )
    )
      errs.push(t('Invalid support'));
    if (
      !isObj(params.pedestal) ||
      !isInt(params.pedestal.width, 1) ||
      !isInt(params.pedestal.drawerCount, 1) ||
      (params.pedestal.drawerCount as number) > VALID_MAX_DRAWERS
    )
      errs.push(t('Invalid pedestal'));
    else {
      const seen = new Set<string>();
      for (const side of ['left', 'right'] as const)
        if (params.pedestal[side] !== undefined) validateSpace(params.pedestal[side], errs, seen);
    }
    if (
      !isObj(params.modesty) ||
      typeof params.modesty.enabled !== 'boolean' ||
      !isInt(params.modesty.height) ||
      !isInt(params.modesty.setback)
    )
      errs.push(t('Invalid modesty panel'));
  } else if (p.kind === 'corner') {
    ints(
      [
        'width',
        'wingWidth',
        'blindWidth',
        'height',
        'depth',
        'backInset',
        'plinthHeight',
        'plinthSetback',
        'frontGap',
        'shelfSetback',
      ],
      params,
    );
    ['bodyMaterialId', 'frontMaterialId', 'backMaterialId'].forEach((k) => matRef(k, params));
    if (!['blind', 'l-shape', 'diagonal'].includes(params.variant as string))
      errs.push(t('Invalid corner variant'));
    if (params.side !== 'left' && params.side !== 'right') errs.push(t('Invalid corner side'));
    if (params.top !== 'over' && params.top !== 'between') errs.push(t('Invalid top joint'));
    if (params.topLayers !== undefined && params.topLayers !== 1 && params.topLayers !== 2)
      errs.push(t('topLayers must be 1 or 2'));
    // ADR-177: a corner stands on the floor or hangs on the wall, as a cabinet does (schemaVersion 7).
    if (params.mount !== undefined && !['floor', 'wall', 'wall-fixed'].includes(String(params.mount)))
      errs.push(t('Invalid mount'));
    if (params.mountHeight !== undefined && !isInt(params.mountHeight))
      errs.push(t('mountHeight must be a whole number of mm'));
    if (
      (params.mount !== undefined || params.mountHeight !== undefined) &&
      (d.schemaVersion as number) < 7
    )
      errs.push(t('Corner mount needs schemaVersion 7'));
    if (!['none', 'applied', 'inset'].includes(params.back as string)) errs.push(t('Invalid back'));
    if (params.backOversize !== undefined) {
      if ((d.schemaVersion as number) < 21)
        errs.push(t('A back oversize on a corner unit needs schemaVersion 21'));
      if (!isInt(params.backOversize) || (params.backOversize as number) > BACK_OVERSIZE_MAX)
        errs.push(
          t('The back oversize must be a whole number of mm from 0 to {n}', {
            n: BACK_OVERSIZE_MAX,
          }),
        );
    }
    const seen = new Set<string>();
    if (params.back !== 'none' && hasRearInfill([params.interior, params.wingInterior]))
      errs.push(t('A closed panel on the rear needs a piece with no back.'));
    validateSpace(params.interior, errs, seen);
    validateSpace(params.wingInterior, errs, seen);
  } else errs.push(t('Unknown product kind'));
  return errs;
}

/** The user's assembly steps (ADR-207, schemaVersion 9): known step ids once each, names short text. Never throws. */
function validateAssembly(d: Record<string, unknown>, errs: string[]) {
  const a = d.assembly;
  if (a === undefined) return;
  if ((d.schemaVersion as number) < 9) errs.push(t('Assembly steps need schemaVersion 9'));
  if (
    !isObj(a) ||
    !Array.isArray(a.order) ||
    a.order.length > 40 ||
    !a.order.every((x) => typeof x === 'string' && x.length <= 40) ||
    new Set(a.order).size !== a.order.length ||
    (a.names !== undefined &&
      !(
        isObj(a.names) &&
        Object.keys(a.names).length <= 40 &&
        Object.values(a.names).every((v) => typeof v === 'string' && v.length <= 120)
      ))
  )
    errs.push(t('Invalid assembly steps'));
  // Merged steps (ADR-300, schemaVersion 13): step ids once each, as the order's.
  if (!isObj(a) || a.merged === undefined) return;
  if ((d.schemaVersion as number) < 13) errs.push(t('Merged assembly steps need schemaVersion 13'));
  const m = a.merged;
  if (
    !Array.isArray(m) ||
    m.length > 40 ||
    !m.every((x) => typeof x === 'string' && x.length <= 40) ||
    new Set(m).size !== m.length
  )
    errs.push(t('Invalid merged assembly steps'));
}

/** The lounger backrest's and the daybed side panel's end (ADR-207, schemaVersion 9): 'right' or absent. */
function validateFrameEnds(f: Record<string, unknown>, version: unknown, errs: string[]) {
  const br = isObj(f.backrest) ? f.backrest.end : undefined;
  const bed = isObj(f.bed) ? f.bed.sidePanelEnd : undefined;
  if (br === undefined && bed === undefined) return;
  if ((version as number) < 9) errs.push(t('Backrest and side panel ends need schemaVersion 9'));
  if ((br !== undefined && br !== 'right') || (bed !== undefined && bed !== 'right'))
    errs.push(t('Invalid backrest or side panel end'));
}

function validateFrame(
  f: Record<string, unknown>,
  errs: string[],
  ints: (keys: string[], obj: Record<string, unknown>) => void,
  matRef: (k: string, obj: Record<string, unknown>) => void,
) {
  if (!['table', 'bench', 'stool', 'chair', 'bed'].includes(f.kind as string))
    errs.push(t('Invalid frame kind'));
  if (f.under !== undefined) {
    const u = f.under;
    if (
      !isObj(u) ||
      (f.kind !== 'bed' && f.kind !== 'table') ||
      !isInt(u.drawers, 1) ||
      (u.drawers as number) > MAX_UNDER_DRAWERS ||
      !isInt(u.height, 1) ||
      !isInt(u.depth, 1) ||
      (u.height as number) > MAX_MM ||
      (u.depth as number) > MAX_MM ||
      (u.side !== undefined && u.side !== 'left')
    )
      errs.push(t('Invalid drawers under the frame'));
  }
  ints(['width', 'depth', 'height', 'legInset', 'stretcherHeight'], f);
  matRef('panelMaterialId', f);
  matRef('solidMaterialId', f);
  if (f.top !== 'panel' && f.top !== 'slats') errs.push(t('Invalid frame top'));
  if (!['none', 'box', 'h'].includes(f.stretchers as string)) errs.push(t('Invalid stretchers'));
  const obj = (k: string, keys: string[], min = 0) => {
    const o = f[k];
    if (!isObj(o)) {
      errs.push(t('Invalid {k}', { k }));
      return;
    }
    for (const key of keys)
      if (!isInt(o[key], min) || (o[key] as number) > MAX_MM)
        errs.push(t('{k} must be a whole number of mm', { k: `${k}.${key}` }));
  };
  obj('leg', ['w', 'd'], 1);
  obj('apron', ['height', 'thickness']);
  obj('slats', ['width', 'thickness', 'gap']);
  if (isObj(f.slats) && (!isInt(f.slats.width, 1) || !isInt(f.slats.thickness, 1)))
    errs.push(t('Slats need a size'));
  if (f.shelf != null && !(isObj(f.shelf) && isInt(f.shelf.height, 1)))
    errs.push(t('Invalid lower shelf'));
  if (f.back != null) {
    const b = f.back;
    if (
      !isObj(b) ||
      !isInt(b.seatHeight, 1) ||
      !isInt(b.railHeight, 1) ||
      !isInt(b.count, 1) ||
      (b.count as number) > 20 ||
      (b.style !== 'slats' && b.style !== 'panel')
    )
      errs.push(t('Invalid back'));
    else if (b.angleDeg !== undefined && (!isInt(b.angleDeg) || (b.angleDeg as number) > 60))
      errs.push(t('Back rake must be a whole number of degrees from 0 to 60'));
  }
  // ADR-040: positions are seat-to-back angles in whole degrees, 91–179 (180 = flat); `at` picks the one shown.
  const positions = (o: Record<string, unknown>) =>
    Array.isArray(o.positions) &&
    o.positions.length >= 1 &&
    o.positions.length <= 6 &&
    o.positions.every((v) => isInt(v) && (v as number) > 90 && (v as number) < 180) &&
    isInt(o.at) &&
    (o.at as number) < o.positions.length;
  if (f.recline != null) {
    const r = f.recline;
    if (!isObj(r) || !positions(r)) errs.push(t('Invalid recline positions'));
    else if (
      r.footrest != null &&
      !(
        isObj(r.footrest) &&
        isInt(r.footrest.length, 50) &&
        (r.footrest.length as number) <= 1500 &&
        Array.isArray(r.footrest.angles) &&
        r.footrest.angles.length === (r.positions as unknown[]).length &&
        r.footrest.angles.every((v) => isInt(v) && (v as number) <= 90)
      )
    )
      errs.push(t('Invalid footrest'));
    if (f.back == null) errs.push(t('A reclining frame needs a back'));
  }
  if (f.backrest != null) {
    const r = f.backrest;
    if (!isObj(r) || !positions(r) || !isInt(r.length, 100) || (r.length as number) > MAX_MM)
      errs.push(t('Invalid backrest'));
    if (f.top !== 'slats') errs.push(t('A lifting backrest needs a slatted seat'));
  }
  if (
    f.arms != null &&
    !(isObj(f.arms) && isInt(f.arms.height, 1) && (f.arms.height as number) <= MAX_MM)
  )
    errs.push(t('Invalid arms'));
  if (f.base !== undefined && f.base !== 'legs' && f.base !== 'bought')
    errs.push(t('Invalid base'));
  if (f.kind === 'bed') {
    const b = f.bed;
    if (
      !isObj(b) ||
      !isObj(b.mattress) ||
      !isInt(b.mattress.w, 1) ||
      !isInt(b.mattress.l, 1) ||
      ![
        'clearance',
        'deckHeight',
        'railHeight',
        'headboardHeight',
        'footboardHeight',
        'sidePanelHeight',
        'tierGap',
        'guardHeight',
      ].every((k) => isInt(b[k]) && (b[k] as number) <= MAX_MM)
    )
      errs.push(t('Invalid bed settings'));
  }
}
