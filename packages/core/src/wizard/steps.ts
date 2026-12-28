/**
 * Step library of the New-piece wizard (ADR-044). Each step owns its fields (answer keys), says when it shows,
 * writes its answers into model input (`apply`) and gives the short text used on cards (`summary`). Construction
 * types pick the steps they use; nothing here depends on a particular type.
 */
import { DEFAULT_MOUNT_HEIGHT, defaultMaterials, defaultSheetFor, fr, mm, newId } from '../design';
import { FUNCTION_LABEL, FUNCTIONS } from '../catalog/types';
import { boardLabel } from '../boards';
import { MAX_DIVIDERS } from '../counts';
import { materialKey } from '../projectModel';
import { t, type Key } from '@furniture-builder/i18n';
import type {
  CabinetParams,
  Design,
  DeskParams,
  DrawerSettings,
  FrameParams,
  Material,
  Product,
  Space,
  SplitSize,
} from '../types';
import type { Answers, Compartment, Option, StepDef } from './types';

const MAX_COMP_SHELVES = 20;

// ---------------------------------------------------------------------------
// Reading answers
// ---------------------------------------------------------------------------

const num = (a: Answers, k: string, d = 0): number =>
  typeof a[k] === 'number' ? (a[k] as number) : d;
export const str = (a: Answers, k: string, d = ''): string =>
  typeof a[k] === 'string' ? (a[k] as string) : d;

/** Compartments = dividers + 1 (a whole number from 1; bad input counts as one compartment). */
export const compartmentCount = (a: Answers): number => {
  const n = num(a, 'dividers', 0);
  return Number.isInteger(n) && n >= 0 && n <= MAX_DIVIDERS ? n + 1 : 1;
};

const DEFAULT_COMPARTMENT: Compartment = { kind: 'shelves', shelves: 2, drawers: 3 };

const isCompartment = (c: unknown): c is Compartment =>
  !!c &&
  typeof c === 'object' &&
  typeof (c as Compartment).kind === 'string' &&
  typeof (c as Compartment).shelves === 'number' &&
  typeof (c as Compartment).drawers === 'number';

/** One entry per compartment: the answers' list, cut or padded with a copy of its last entry. */
export function compartmentsOf(a: Answers, n = compartmentCount(a)): Compartment[] {
  const raw = Array.isArray(a.compartments)
    ? (a.compartments as unknown[]).filter(isCompartment)
    : [];
  const last = raw[raw.length - 1] ?? DEFAULT_COMPARTMENT;
  return Array.from({ length: n }, (_, i) => ({ ...(raw[i] ?? last) }));
}

/** A per-compartment list of strings or numbers, cut or padded with `fill`. */
export function listOf<T extends string | number>(
  a: Answers,
  k: string,
  fill: T,
  n = compartmentCount(a),
): T[] {
  const raw = Array.isArray(a[k]) ? (a[k] as T[]) : [];
  return Array.from({ length: n }, (_, i) => (i < raw.length ? raw[i] : fill));
}

// ---------------------------------------------------------------------------
// Writing model input
// ---------------------------------------------------------------------------

type Kind = Product['kind'];
/** Change the params of one product root; other roots pass through unchanged. */
const onProduct = <P>(d: Design, kind: Kind, fn: (p: P) => P): Design =>
  d.product.kind === kind
    ? { ...d, product: { ...d.product, params: fn(d.product.params as P) } as Product }
    : d;

const onCabinet = (d: Design, fn: (p: CabinetParams) => CabinetParams) =>
  onProduct<CabinetParams>(d, 'cabinet', fn);

/** The compartments of a cabinet interior: the children of a side-by-side split, or the interior itself. */
const withLeaves = (s: Space, fn: (c: Space, i: number) => Space): Space =>
  s.kind === 'split' && s.axis === 'x' ? { ...s, children: s.children.map(fn) } : fn(s, 0);
const everySpace = (s: Space, fn: (c: Space) => Space): Space => {
  const n = fn(s);
  return n.kind === 'split' ? { ...n, children: n.children.map((c) => everySpace(c, fn)) } : n;
};

/** The space a content answer stands for. Keeps the compartment's id and front. */
function contentSpace(c: Compartment, keep: Space): Space {
  const base = {
    id: keep.id,
    front: keep.front ?? null,
    ...(keep.handle ? { handle: keep.handle } : {}),
  };
  switch (c.kind) {
    case 'open':
      return { ...base, kind: 'empty' };
    case 'drawers':
      return { ...base, kind: 'drawers', count: c.drawers };
    case 'hanging':
      return { ...base, kind: 'hanging', railDrop: 50 };
    case 'shelves-drawers':
      return {
        ...base,
        kind: 'split',
        axis: 'y',
        sizes: [fr(2), fr(1)],
        children: [
          { id: newId(), kind: 'shelves', count: c.shelves },
          { id: newId(), kind: 'drawers', count: c.drawers },
        ],
      };
    default:
      return { ...base, kind: 'shelves', count: c.shelves };
  }
}

const doors = (v: string) =>
  v === 'single'
    ? { kind: 'doors' as const, count: 1 as const }
    : v === 'pair'
      ? { kind: 'doors' as const, count: 2 as const }
      : null;

// ---------------------------------------------------------------------------
// Board (ADR-164): one board for every part, chosen from the project's boards and the decor list
// ---------------------------------------------------------------------------

/** A board the wizard offers: `value` is a built-in board's id, else the board's `materialKey` or `decor:<id>`. */
interface WizardBoard {
  value: string;
  label: string;
  board: Material;
}

const BUILT_IN: WizardBoard[] = defaultMaterials()
  .filter((m) => m.thickness >= 16)
  .map((m) => ({ value: m.id, label: `${m.name} (${m.thickness} mm)`, board: m }));

let offered: WizardBoard[] | null = null;
let offeredDefault = 'pal18';
let offeredVersion = 0;

/**
 * The boards the wizard offers and its default, set by the screen that opens it (ADR-164): the project's boards (or
 * the piece's), then the user's decor list. `null` = the built-in boards (nothing else to offer). A board the same as
 * a built-in one keeps the built-in id, so stored answers stay valid.
 */
export function setWizardBoards(
  choices: readonly { key: string; label: string; board: Material }[] | null,
  def?: Material,
  piece?: Design | null,
): void {
  const same = (m: Material) => BUILT_IN.find((b) => materialKey(b.board) === materialKey(m));
  offered = choices?.length
    ? choices.map((c) => ({ value: same(c.board)?.value ?? c.key, label: c.label, board: c.board }))
    : null;
  // A reopened piece also offers its own board (ADR-194), once: it takes the place of a decor entry of the same board,
  // so the Board list does not show it twice and a stored decor answer never waits for the decor list.
  const own = piece && pieceBoard(piece);
  if (own) {
    const value = same(own)?.value ?? materialKey(own);
    const list = offered ?? BUILT_IN;
    if (!list.some((b) => b.value === value))
      offered = [
        ...list.filter((b) => materialKey(b.board) !== materialKey(own)),
        { value, label: boardLabel(own), board: own },
      ];
  }
  const d = def && (offered ?? BUILT_IN).find((b) => materialKey(b.board) === materialKey(def));
  offeredDefault = d?.value ?? 'pal18';
  offeredVersion++;
}
/** Changes whenever the offered boards change; part of the wizard's memo key. */
export const boardsVersion = () => offeredVersion;
export const boardDefault = () => offeredDefault;

/** The board options: the offered boards, plus a stored built-in answer that is not among them. */
export function boardOptions(current?: string): Option[] {
  const list = offered ?? BUILT_IN;
  const extra = BUILT_IN.find((b) => b.value === current && !list.some((x) => x.value === current));
  return [...list, ...(extra ? [extra] : [])].map(({ value, label }) => ({ value, label }));
}

/** The board `putBoard` put on a piece: its carcass board, or its panels' board (ADR-194). */
function pieceBoard(d: Design): Material | undefined {
  const p = d.product;
  const id =
    p.kind === 'cabinet' || p.kind === 'corner' || p.kind === 'desk'
      ? p.params.bodyMaterialId
      : p.kind === 'frame'
        ? p.params.panelMaterialId
        : p.kind === 'panel'
          ? p.params.materialId
          : undefined;
  return d.materials.find((m) => m.id === id);
}

/**
 * The offered value for a piece's own board (ADR-194; `setWizardBoards(…, piece)` offers it): a stored `decor:` answer
 * is resolved to it by `materialKey`, so a reopened piece never depends on the decor list (loaded later, or the decor
 * since removed).
 */
export function ownBoardValue(d: Design): string | undefined {
  const m = pieceBoard(d);
  if (!m) return undefined;
  const value =
    BUILT_IN.find((b) => materialKey(b.board) === materialKey(m))?.value ?? materialKey(m);
  return [...(offered ?? []), ...BUILT_IN].some((b) => b.value === value) ? value : undefined;
}

const boardFor = (value: string) =>
  [...(offered ?? []), ...BUILT_IN].find((b) => b.value === value)?.board;

/** The design with `value`'s board on every board of the piece: carcass, fronts, back, drawers, desk top, panels. */
function putBoard(d: Design, value: string): Design {
  const m = boardFor(value);
  if (!m) return d;
  const have = d.materials.find((x) => materialKey(x) === materialKey(m));
  // A fixed id keeps the built design the same for the same answers (reopening compares it, ADR-046).
  const id =
    have?.id ??
    (d.materials.some((x) => x.id === 'board') ? `board-${d.materials.length}` : 'board');
  const materials = have
    ? d.materials
    : [...d.materials, { ...m, id, sheet: m.sheet ?? defaultSheetFor({ id, name: m.name }) }];
  const p = d.product;
  const drawers = (x: DrawerSettings) => ({
    ...x,
    boxMaterialId: id,
    bottomMaterialId: id,
  });
  const product: Product =
    p.kind === 'cabinet' || p.kind === 'corner'
      ? ({
          ...p,
          params: {
            ...p.params,
            bodyMaterialId: id,
            frontMaterialId: id,
            backMaterialId: id,
            drawers: drawers(p.params.drawers),
          },
        } as Product)
      : p.kind === 'desk'
        ? {
            ...p,
            params: {
              ...p.params,
              topMaterialId: id,
              bodyMaterialId: id,
              frontMaterialId: id,
              drawers: drawers(p.params.drawers),
            },
          }
        : p.kind === 'frame'
          ? { ...p, params: { ...p.params, panelMaterialId: id } }
          : p.kind === 'panel'
            ? { ...p, params: { ...p.params, materialId: id } }
            : p;
  return { ...d, materials, product };
}

// ---------------------------------------------------------------------------
// Options and labels
// ---------------------------------------------------------------------------

const CONTENT_KINDS: (Option & { uses: ('shelves' | 'drawers')[] })[] = [
  { value: 'open', label: 'Open@@wizard', uses: [] },
  { value: 'shelves', label: 'Shelves', uses: ['shelves'] },
  { value: 'drawers', label: 'Drawers', uses: ['drawers'] },
  { value: 'hanging', label: 'Hanging rail', uses: [] },
  { value: 'shelves-drawers', label: 'Shelves over drawers', uses: ['shelves', 'drawers'] },
];
export const contentUses = (kind: string) =>
  CONTENT_KINDS.find((k) => k.value === kind)?.uses ?? [];

export function contentText(c: Compartment): string {
  switch (c.kind) {
    case 'open':
      return t('open');
    case 'drawers':
      return t('{n|# drawer|# drawers}', { n: c.drawers });
    case 'hanging':
      return t('hanging rail');
    case 'shelves-drawers':
      return t('{s|# shelf|# shelves} over {d|# drawer|# drawers}', {
        s: c.shelves,
        d: c.drawers,
      });
    default:
      return c.shelves ? t('{n|# shelf|# shelves}', { n: c.shelves }) : t('open');
  }
}

const FRONT_TEXT: Record<string, Key> = {
  none: 'no doors',
  single: 'one door',
  pair: 'pair of doors',
  sliding: 'sliding doors',
};

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

export const BASICS = 'basics';
export const TYPE = 'type';
export const REVIEW = 'review';

const mmField = (
  id: string,
  label: string,
  def: number,
  min: number,
  max: number,
  help?: string,
) => ({ id, label, kind: 'int' as const, unit: 'mm' as const, default: def, min, max, help });

export const STEPS: StepDef[] = [
  {
    id: BASICS,
    title: 'Size',
    help: 'Enter dimensions in whole millimetres. Height is measured from the floor. Compare the finished depth with your available space. Until you change them, sizes and name follow the type you picked.',
    fields: [
      { id: 'name', label: 'Name', kind: 'text', default: 'New piece' },
      {
        id: 'category',
        label: 'Category',
        kind: 'choice',
        default: 'storage',
        options: FUNCTIONS.map((f) => ({ value: f, label: FUNCTION_LABEL[f] })),
      },
      mmField('width', 'Width', 800, 100, 5000),
      mmField('height', 'Height', 900, 100, 3000),
      mmField('depth', 'Depth', 450, 100, 2000),
      {
        id: 'board',
        label: 'Board',
        kind: 'choice',
        default: 'pal18',
        help: 'Panel thickness comes from the board. Every part takes this board; change any of them later under Material.',
      },
    ],
    apply: (a, d) => {
      d = putBoard(d, str(a, 'board'));
      const params = {
        ...d.product.params,
        width: num(a, 'width'),
        height: num(a, 'height'),
        depth: num(a, 'depth'),
      };
      const category = FUNCTION_LABEL[str(a, 'category') as keyof typeof FUNCTION_LABEL];
      return {
        ...d,
        name: str(a, 'name').trim() || d.name,
        product: { ...d.product, params } as Product,
        ...(category ? { catalog: { ...d.catalog, category } } : {}),
      };
    },
    summary: (a) =>
      t('{w} × {h} × {d} mm', { w: num(a, 'width'), h: num(a, 'height'), d: num(a, 'depth') }),
  },
  {
    id: TYPE,
    title: 'Type',
    help: 'What kind of construction. The next steps ask only what applies to it.',
    fields: [{ id: 'type', label: 'Construction type', kind: 'choice' }],
  },
  {
    id: 'divisions',
    title: 'Dividers',
    help: 'Vertical dividers split the inside into compartments, left to right.',
    fields: [
      {
        id: 'dividers',
        label: 'Vertical dividers',
        kind: 'int',
        default: 0,
        min: 0,
        max: MAX_DIVIDERS,
      },
      {
        id: 'spacing',
        label: 'Compartment widths',
        kind: 'choice',
        default: 'equal',
        options: [
          { value: 'equal', label: 'Equal' },
          { value: 'custom', label: 'Custom' },
        ],
        visible: (a) => compartmentCount(a) > 1,
      },
      {
        id: 'widths',
        label: 'Width of each compartment (0 = share the rest)',
        reviewLabel: 'Compartment widths',
        kind: 'perCompartmentMm',
        unit: 'mm',
        default: [],
        min: 0,
        max: 5000,
        count: compartmentCount,
        visible: (a) => compartmentCount(a) > 1 && str(a, 'spacing') === 'custom',
      },
    ],
    apply: (a, d) =>
      onCabinet(d, (p) => {
        const n = compartmentCount(a);
        if (n === 1) return { ...p, interior: { id: p.interior.id, kind: 'empty' } };
        const widths = listOf<number>(a, 'widths', 0, n);
        const sizes: SplitSize[] =
          str(a, 'spacing') === 'custom'
            ? widths.map((w) => (w > 0 ? mm(w) : fr()))
            : widths.map(() => fr());
        return {
          ...p,
          interior: {
            id: p.interior.id,
            kind: 'split',
            axis: 'x',
            sizes,
            children: sizes.map(() => ({ id: newId(), kind: 'empty' })),
          },
        };
      }),
    summary: (a) => {
      const n = compartmentCount(a) - 1;
      const text = n ? t('{n|# divider|# dividers}', { n }) : t('no dividers');
      return n && str(a, 'spacing') === 'custom' ? t('{text} (custom widths)', { text }) : text;
    },
  },
  {
    id: 'contents',
    title: 'Contents',
    help: 'What each compartment holds, left to right.',
    fields: [
      {
        id: 'compartments',
        label: 'Compartment',
        kind: 'compartments',
        options: CONTENT_KINDS,
        count: compartmentCount,
        min: 0,
        max: MAX_COMP_SHELVES,
      },
    ],
    apply: (a, d) =>
      onCabinet(d, (p) => {
        const cs = compartmentsOf(a);
        return {
          ...p,
          interior: withLeaves(p.interior, (s, i) => contentSpace(cs[i] ?? DEFAULT_COMPARTMENT, s)),
        };
      }),
    summary: (a) => {
      const texts = compartmentsOf(a).map(contentText);
      return texts.every((x) => x === texts[0])
        ? texts.length > 1
          ? t('{text} each', { text: texts[0] })
          : texts[0]
        : texts.join(' | ');
    },
  },
  {
    id: 'fronts',
    title: 'Doors',
    help: 'Doors over the whole piece, or chosen per compartment. Drawers have their own fronts.',
    fields: [
      {
        id: 'fronts',
        label: 'Doors',
        kind: 'choice',
        default: 'none',
        options: [
          { value: 'none', label: 'None' },
          { value: 'single', label: 'One door' },
          { value: 'pair', label: 'Pair' },
          { value: 'sliding', label: 'Sliding pair' },
          { value: 'per', label: 'Per compartment' },
        ],
      },
      {
        id: 'frontsPer',
        label: 'Doors on compartment',
        kind: 'perCompartment',
        // By hand as by the cards (ADR-191): one door on every compartment without drawers.
        fill: (a) =>
          compartmentsOf(a).map((c) =>
            contentUses(c.kind).includes('drawers') ? 'none' : 'single',
          ),
        count: compartmentCount,
        options: [
          { value: 'none', label: 'None' },
          { value: 'single', label: 'One' },
          { value: 'pair', label: 'Pair' },
        ],
        visible: (a) => str(a, 'fronts') === 'per',
      },
      {
        id: 'handle',
        label: 'Handles',
        kind: 'choice',
        default: 'bar',
        options: [
          { value: 'bar', label: 'Bar' },
          { value: 'knob', label: 'Knob@@wizard' },
          { value: 'push', label: 'Push to open' },
        ],
        helpByValue: {
          bar: 'Hole spacing 128 mm for bars (typical); check your handle.',
          knob: 'One mounting hole per knob. Check the knob before drilling.',
          push: 'Push latches do not need handle holes in the front. Check the latch instructions.',
        },
      },
    ],
    apply: (a, d) =>
      onCabinet(d, (p) => {
        const f = str(a, 'fronts', 'none');
        const per = listOf<string>(a, 'frontsPer', 'none');
        const handle = { kind: str(a, 'handle', 'bar') as 'bar' | 'knob' | 'push' };
        let interior = everySpace(p.interior, (s) => ({ ...s, handle }));
        if (f === 'single' || f === 'pair') interior = { ...interior, front: doors(f) };
        else if (f === 'sliding') interior = { ...interior, front: { kind: 'sliding', count: 2 } };
        else if (f === 'per')
          interior = withLeaves(interior, (s, i) => ({ ...s, front: doors(per[i] ?? 'none') }));
        return { ...p, interior };
      }),
    summary: (a) => {
      const f = str(a, 'fronts', 'none');
      const text = (v: string) => (FRONT_TEXT[v] ? t(FRONT_TEXT[v]) : '');
      if (f !== 'per') return text(f);
      const per = listOf<string>(a, 'frontsPer', 'none');
      if (per.length === 1) return text(per[0]);
      const n = per.filter((x) => x !== 'none').length;
      return n ? t('doors on {n|# compartment|# compartments}', { n }) : t('no doors');
    },
  },
  {
    id: 'base',
    title: 'Base',
    help: 'What the piece stands on. Legs come with the table and bench types.',
    fields: [
      {
        id: 'base',
        label: 'Base',
        kind: 'choice',
        default: 'plinth',
        options: [
          { value: 'plinth', label: 'Plinth' },
          { value: 'none', label: 'None (on the floor)' },
          { value: 'wall', label: 'Hung on the wall' },
          { value: 'wall-fixed', label: 'Anchored to a wall cover' },
        ],
      },
      {
        ...mmField('plinthHeight', 'Plinth height', 80, 30, 300),
        visible: (a) => str(a, 'base') === 'plinth',
      },
      {
        ...mmField('mountHeight', 'Underside above the floor', DEFAULT_MOUNT_HEIGHT, 0, 2500),
        visible: (a) => str(a, 'base').startsWith('wall'),
      },
    ],
    apply: (a, d) =>
      onCabinet(d, (p) => {
        const b = str(a, 'base', 'plinth');
        if (b === 'wall' || b === 'wall-fixed')
          return { ...p, mount: b, mountHeight: num(a, 'mountHeight'), plinthHeight: 0 };
        return {
          ...p,
          mount: 'floor',
          mountHeight: undefined,
          plinthHeight: b === 'plinth' ? num(a, 'plinthHeight') : 0,
        };
      }),
    summary: (a) =>
      ({
        plinth: t('on a plinth'),
        none: t('no plinth'),
        wall: t('wall-hung'),
        'wall-fixed': t('anchored to a wall cover'),
      })[str(a, 'base', 'plinth')] ?? '',
  },
  {
    id: 'carcass',
    title: 'Back',
    help: 'A back panel keeps the box square; open shelving can go without.',
    fields: [
      {
        id: 'back',
        label: 'Back panel@@wizard',
        kind: 'choice',
        default: 'applied',
        options: [
          { value: 'applied', label: 'Nailed on the back' },
          { value: 'inset', label: 'Set in' },
          { value: 'none', label: 'No back' },
        ],
      },
    ],
    apply: (a, d) =>
      onCabinet(d, (p) => ({ ...p, back: str(a, 'back', 'applied') as CabinetParams['back'] })),
    summary: (a) =>
      ({ applied: t('back panel'), inset: t('set-in back'), none: t('open back') })[
        str(a, 'back', 'applied')
      ] ?? '',
  },
  {
    id: 'frame',
    title: 'Frame',
    help: 'Legs, rails under the top and stretchers between the legs.',
    fields: [
      {
        id: 'top',
        label: 'Top',
        kind: 'choice',
        default: 'panel',
        options: [
          { value: 'panel', label: 'Panel@@wizard' },
          { value: 'slats', label: 'Slats' },
        ],
      },
      {
        id: 'stretchers',
        label: 'Stretchers',
        kind: 'choice',
        default: 'none',
        options: [
          { value: 'none', label: 'None' },
          { value: 'box', label: 'Box' },
          { value: 'h', label: 'H' },
        ],
      },
      {
        id: 'lowerShelf',
        label: 'Lower shelf',
        kind: 'choice',
        default: 'none',
        options: [
          { value: 'none', label: 'None' },
          { value: 'yes', label: 'Yes' },
        ],
      },
      {
        ...mmField('shelfHeight', 'Lower shelf height', 150, 30, 1000),
        visible: (a) => str(a, 'lowerShelf') === 'yes',
      },
      {
        ...mmField('legSize', 'Leg section (square)', 60, 25, 150),
        help: 'Solid timber; a layout default, not a load rating.',
      },
    ],
    apply: (a, d) =>
      onProduct<FrameParams>(d, 'frame', (p) => ({
        ...p,
        top: str(a, 'top', 'panel') as FrameParams['top'],
        stretchers: str(a, 'stretchers', 'none') as FrameParams['stretchers'],
        shelf: str(a, 'lowerShelf') === 'yes' ? { height: num(a, 'shelfHeight') } : null,
        leg: { w: num(a, 'legSize'), d: num(a, 'legSize') },
      })),
    summary: (a) =>
      [
        str(a, 'top') === 'slats' ? t('slatted top') : t('panel top'),
        { box: t('box stretchers'), h: t('H stretchers') }[str(a, 'stretchers')] ?? '',
        str(a, 'lowerShelf') === 'yes' ? t('lower shelf') : '',
        t('{n} mm legs', { n: num(a, 'legSize') }),
      ]
        .filter(Boolean)
        .join(' · '),
  },
  {
    id: 'desk',
    title: 'Desk',
    help: 'What carries the top: panel gables or drawer pedestals.',
    fields: [
      {
        id: 'support',
        label: 'Support',
        kind: 'choice',
        default: 'pedestal-left',
        options: [
          { value: 'gables', label: 'Two gables' },
          { value: 'pedestal-left', label: 'Pedestal left' },
          { value: 'pedestal-right', label: 'Pedestal right' },
          { value: 'two-pedestals', label: 'Two pedestals' },
        ],
      },
      {
        id: 'pedestalDrawers',
        label: 'Drawers per pedestal',
        kind: 'int',
        default: 3,
        min: 1,
        max: 6,
        visible: (a) => str(a, 'support') !== 'gables',
      },
      {
        id: 'modesty',
        label: 'Modesty panel@@wizard',
        kind: 'choice',
        default: 'yes',
        options: [
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ],
      },
    ],
    apply: (a, d) =>
      onProduct<DeskParams>(d, 'desk', (p) => {
        const n = num(a, 'pedestalDrawers', 3);
        return {
          ...p,
          support: str(a, 'support') as DeskParams['support'],
          pedestal: {
            ...p.pedestal,
            drawerCount: n,
            left: { id: newId(), kind: 'drawers', count: n },
            right: { id: newId(), kind: 'drawers', count: n },
          },
          modesty: { ...p.modesty, enabled: str(a, 'modesty') === 'yes' },
        };
      }),
    summary: (a) => {
      const s = str(a, 'support');
      const ped = {
        'pedestal-left': t('pedestal left'),
        'pedestal-right': t('pedestal right'),
        'two-pedestals': t('two pedestals'),
      }[s];
      return [
        ped
          ? t('{ped}, {n|# drawer|# drawers} each', { ped, n: num(a, 'pedestalDrawers') })
          : t('two gables'),
        str(a, 'modesty') === 'yes' ? t('modesty panel') : '',
      ]
        .filter(Boolean)
        .join(' · ');
    },
  },
  {
    id: 'bed',
    title: 'Bed',
    help: 'The bed is sized from its mattress; the height asked first is the headboard height.',
    fields: [
      mmField('mattressWidth', 'Mattress width', 1600, 600, 2200),
      mmField('mattressLength', 'Mattress length', 2000, 1600, 2400),
      mmField('deckHeight', 'Slats above the floor', 380, 150, 700),
      {
        id: 'footboard',
        label: 'Footboard',
        kind: 'choice',
        default: 'none',
        options: [
          { value: 'none', label: 'Low (rails height)' },
          { value: 'yes', label: 'Raised' },
        ],
      },
      {
        ...mmField('footboardHeight', 'Footboard height', 600, 300, 1500),
        visible: (a) => str(a, 'footboard') === 'yes',
      },
    ],
    apply: (a, d) =>
      onProduct<FrameParams>(d, 'frame', (p) =>
        p.bed
          ? {
              ...p,
              bed: {
                ...p.bed,
                mattress: { w: num(a, 'mattressWidth'), l: num(a, 'mattressLength') },
                deckHeight: num(a, 'deckHeight'),
                headboardHeight: num(a, 'height'),
                footboardHeight: str(a, 'footboard') === 'yes' ? num(a, 'footboardHeight') : 0,
                tierGap: 0,
              },
            }
          : p,
      ),
    summary: (a) =>
      [
        t('{w} × {l} mattress', { w: num(a, 'mattressWidth'), l: num(a, 'mattressLength') }),
        t('slats at {n} mm', { n: num(a, 'deckHeight') }),
        str(a, 'footboard') === 'yes'
          ? t('footboard {n} mm', { n: num(a, 'footboardHeight') })
          : t('low foot'),
      ].join(' · '),
  },
  {
    id: REVIEW,
    title: 'Review',
    help: 'Check the picture, parts and problems, then create the piece.',
    fields: [],
  },
];

export const stepById = new Map(STEPS.map((s) => [s.id, s]));
