import { t } from '@furniture-builder/i18n';
/**
 * The assistant's pure side (ADR-239, ADR-240): the shapes of a request and a reply, the argument specs of the action
 * catalog, plan checking and the change list shown before Apply. No store, no network: the catalog itself lives in
 * `src/store/assistantActions.ts` and the request is sent from `src/online`.
 */
import type { Diagnostic } from './types';

/** One argument of a catalog action, in call order. */
export interface ArgSpec {
  name: string;
  type: 'integer' | 'number' | 'string' | 'boolean' | 'object' | 'array' | 'any';
  /** The allowed values of a string argument. */
  enum?: readonly string[];
  /** A string argument may also be null. */
  nullable?: boolean;
  optional?: boolean;
  description?: string;
}

/** What the model is told about one action: its name, what it does and its arguments. */
export interface ActionSpec {
  name: string;
  description: string;
  args: readonly ArgSpec[];
}

/** One call of a plan: an action and its arguments by name. */
export interface PlanCall {
  action: string;
  args: Record<string, unknown>;
}

/** The model's reply: a question (nothing changes) or a plan of calls. */
type AssistantReply =
  { kind: 'question'; text: string } | { kind: 'plan'; summary: string; calls: PlanCall[] };

/** A chat line as sent to the backend. */
export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

/** The body sent to the `assistant` Edge Function (ADR-239): never geometry, pictures or other saved data. */
export interface AssistantRequest {
  message: string;
  history: ChatTurn[];
  /** The open piece's design document, or the open project (the same JSON as their files). */
  document: { kind: 'design' | 'project'; value: unknown };
  /** What is selected: the project piece ids and the space id inside the open piece. */
  selection: { itemIds: string[]; spaceId: string | null | undefined };
  actions: ActionSpec[];
}

const isInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v);

/** Why one argument value does not fit its spec, or null. */
function argProblem(spec: ArgSpec, v: unknown): string | null {
  const name = spec.name;
  if (v === undefined) return spec.optional ? null : t('{name} is missing', { name });
  if (v === null)
    return spec.nullable || spec.optional ? null : t('{name} must not be null', { name });
  switch (spec.type) {
    case 'integer':
      return isInt(v) ? null : t('{name} must be a whole number', { name });
    case 'number':
      return typeof v === 'number' && Number.isFinite(v)
        ? null
        : t('{name} must be a number', { name });
    case 'string':
      if (typeof v !== 'string') return t('{name} must be text', { name });
      return spec.enum && !spec.enum.includes(v)
        ? t('{name} must be one of {list}', { name, list: spec.enum.join(', ') })
        : null;
    case 'boolean':
      return typeof v === 'boolean' ? null : t('{name} must be true or false', { name });
    case 'object':
      return typeof v === 'object' && !Array.isArray(v)
        ? null
        : t('{name} must be an object', { name });
    case 'array':
      return Array.isArray(v) ? null : t('{name} must be a list', { name });
    default:
      return null;
  }
}

/**
 * Check a whole plan against the catalog before anything runs (ADR-240): every action known, every argument of the
 * right type, no unknown argument. Returns the problems; an empty list means the plan may run.
 */
export function planProblems(calls: readonly PlanCall[], specs: readonly ActionSpec[]): string[] {
  const byName = new Map(specs.map((s) => [s.name, s]));
  const out: string[] = [];
  if (!calls.length) out.push(t('The plan has no steps.'));
  calls.forEach((c, i) => {
    const spec = byName.get(c.action);
    const at = (problem: string) =>
      t('Step {n} ({action}): {problem}', { n: i + 1, action: String(c.action), problem });
    if (!spec) {
      out.push(at(t('unknown action')));
      return;
    }
    const args = c.args && typeof c.args === 'object' ? c.args : {};
    for (const a of spec.args) {
      const p = argProblem(a, (args as Record<string, unknown>)[a.name]);
      if (p) out.push(at(p));
    }
    for (const k of Object.keys(args))
      if (!spec.args.some((a) => a.name === k))
        out.push(at(t('unknown argument {name}', { name: k })));
  });
  return out;
}

/** A call's arguments in call order, for the store function. */
export const positional = (spec: ActionSpec, args: Record<string, unknown>): unknown[] =>
  spec.args.map((a) => args[a.name]);

/**
 * The replies the assistant function words itself (supabase/functions/assistant/index.ts), shown in the app's
 * language (A24-021). Matched by their English text, so a deployed function needs no change.
 */
const FIXED_REPLIES = new Map<string, string>([
  [
    'I cannot help with that request. Try describing the change differently.',
    t('I cannot help with that request. Try describing the change differently.'),
  ],
  [
    'That is too much for one plan. Which part should I start with?',
    t('That is too much for one plan. Which part should I start with?'),
  ],
  ['Could you say that differently?', t('Could you say that differently?')],
]);

/** Read the reply the backend returns; anything else is null (shown as an error, nothing changes). */
export function parseReply(v: unknown): AssistantReply | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if (r.kind === 'question' && typeof r.text === 'string' && r.text.trim())
    return { kind: 'question', text: FIXED_REPLIES.get(r.text) ?? r.text };
  if (r.kind === 'plan' && typeof r.summary === 'string' && Array.isArray(r.calls)) {
    const calls: PlanCall[] = [];
    for (const c of r.calls) {
      if (!c || typeof c !== 'object' || typeof (c as PlanCall).action !== 'string') return null;
      const args = (c as PlanCall).args;
      calls.push({
        action: (c as PlanCall).action,
        args: args && typeof args === 'object' && !Array.isArray(args) ? args : {},
      });
    }
    return { kind: 'plan', summary: r.summary, calls };
  }
  return null;
}

/** One changed value between two documents: its path and the two values as short text. */
export interface Change {
  path: string;
  before: string;
  after: string;
}

const SKIP = new Set(['updatedAt', 'createdAt']);

/** Document keys as the field names shown in the preview; a key with no name here is shown as it is. */
const FIELD_LABELS: Record<string, () => string> = {
  schemaVersion: () => t('Format version'),
  id: () => t('Id'),
  name: () => t('Name'),
  createdAt: () => t('Created'),
  updatedAt: () => t('Updated'),
  design: () => t('Piece'),
  items: () => t('Pieces'),
  quantity: () => t('Quantity'),
  position: () => t('Position'),
  rotationY: () => t('Turn'),
  angle: () => t('Angle'),
  angleDeg: () => t('Angle'),
  placement: () => t('Placement'),
  product: () => t('Product'),
  params: () => t('Sizes and options'),
  kind: () => t('Type'),
  variant: () => t('Variant'),
  materials: () => t('Boards'),
  width: () => t('Width'),
  w: () => t('Width'),
  height: () => t('Height'),
  h: () => t('Height'),
  depth: () => t('Depth'),
  d: () => t('Depth'),
  x: () => t('X'),
  y: () => t('Y'),
  z: () => t('Z'),
  thickness: () => t('Thickness'),
  back: () => t('Back panel'),
  backInset: () => t('Back inset'),
  backOversize: () => t('Back cut larger by'),
  backMaterialId: () => t('Back board'),
  bodyMaterialId: () => t('Body board'),
  frontMaterialId: () => t('Front board'),
  bottomMaterialId: () => t('Bottom board'),
  topMaterialId: () => t('Top board'),
  panelMaterialId: () => t('Panel board'),
  boxMaterialId: () => t('Drawer box board'),
  solidMaterialId: () => t('Solid timber'),
  materialId: () => t('Board'),
  material: () => t('Board'),
  bottom: () => t('Bottom'),
  top: () => t('Top'),
  base: () => t('Base'),
  plinthHeight: () => t('Plinth height'),
  plinthSetback: () => t('Plinth setback'),
  interior: () => t('Interior'),
  wingInterior: () => t('Wing interior'),
  wingWidth: () => t('Wing width'),
  children: () => t('Parts'),
  sizes: () => t('Sizes'),
  direction: () => t('Direction'),
  axis: () => t('Axis'),
  positions: () => t('Positions'),
  count: () => t('Count'),
  front: () => t('Front'),
  innerFront: () => t('Inner front'),
  frontStyle: () => t('Front style'),
  frontGap: () => t('Front gap'),
  frontOverhang: () => t('Front overhang'),
  handle: () => t('Handle'),
  hinge: () => t('Hinge side'),
  fitting: () => t('Fitting'),
  drawers: () => t('Drawers'),
  runnerLengths: () => t('Runner lengths'),
  shelf: () => t('Shelf'),
  shelfClearance: () => t('Shelf clearance'),
  shelfSetback: () => t('Shelf setback'),
  adjustable: () => t('Adjustable'),
  fixedTop: () => t('Fixed top'),
  pinRowSetback: () => t('Shelf-pin setback'),
  holeSpacing: () => t('Hole spacing'),
  sideClearance: () => t('Side clearance'),
  rearClearance: () => t('Rear clearance'),
  verticalClearance: () => t('Vertical clearance'),
  clearance: () => t('Clearance'),
  overlap: () => t('Overlap'),
  track: () => t('Track'),
  purpose: () => t('Purpose'),
  note: () => t('Note'),
  style: () => t('Style'),
  mount: () => t('Mounting'),
  mountHeight: () => t('Mounting height'),
  mirrored: () => t('Mirrored'),
  omitGable: () => t('Without the side'),
  apron: () => t('Apron'),
  arms: () => t('Arms'),
  backrest: () => t('Backrest'),
  bed: () => t('Bed'),
  blindWidth: () => t('Blind width'),
  deckHeight: () => t('Deck height'),
  footboardHeight: () => t('Footboard height'),
  footrest: () => t('Footrest'),
  guardHeight: () => t('Guard height'),
  headboardHeight: () => t('Headboard height'),
  headboard: () => t('Headboard'),
  infill: () => t('Infill'),
  join: () => t('Joint'),
  joints: () => t('Joints'),
  leg: () => t('Leg'),
  legInset: () => t('Leg inset'),
  length: () => t('Length'),
  lie: () => t('Lie'),
  lineY: () => t('Line height'),
  mattress: () => t('Mattress'),
  modesty: () => t('Modesty panel'),
  panels: () => t('Panels'),
  pedestal: () => t('Pedestal'),
  place: () => t('Placing'),
  railHeight: () => t('Rail height'),
  railDepth: () => t('Rail depth'),
  railGap: () => t('Rail gap'),
  recline: () => t('Recline'),
  remainderFirst: () => t('Leftover width first'),
  seatHeight: () => t('Seat height'),
  seed: () => t('Seed'),
  shared: () => t('Shared'),
  side: () => t('Side'),
  sidePanelEnd: () => t('Side panel end'),
  sidePanelHeight: () => t('Side panel height'),
  slats: () => t('Slats'),
  space: () => t('Space'),
  stagger: () => t('Stagger'),
  stretcherHeight: () => t('Stretcher height'),
  stretchers: () => t('Stretchers'),
  support: () => t('Support'),
  tierGap: () => t('Tier gap'),
  topKind: () => t('Top type'),
  topLayers: () => t('Top layers'),
  twoFaced: () => t('Two-faced'),
  uCut: () => t('U-cut'),
  appliance: () => t('Appliance'),
  assembly: () => t('Assembly'),
  catalog: () => t('Catalog entry'),
  catalogId: () => t('Catalog entry'),
  category: () => t('Category'),
  cutting: () => t('Cutting'),
  kerf: () => t('Saw kerf'),
  doorMaxWidth: () => t('Largest door width'),
  hangerDepth: () => t('Hanger depth'),
  hardwareProducts: () => t('Chosen hardware'),
  hardwareToChoose: () => t('Hardware to choose'),
  bindings: () => t('Variable links'),
  kit: () => t('Kit'),
  order: () => t('Order'),
  origin: () => t('Origin'),
  ownedParts: () => t('Owned parts'),
  partBands: () => t('Part edge bands'),
  partMaterials: () => t('Part boards'),
  productName: () => t('Product name'),
  roleBands: () => t('Edge bands by role'),
  roleMaterials: () => t('Boards by role'),
  roomHeight: () => t('Room height'),
  rooms: () => t('Rooms'),
  room: () => t('Room'),
  sellerItems: () => t('Seller items'),
  settings: () => t('Settings'),
  shelfSpan: () => t('Longest shelf'),
  variables: () => t('Variables'),
  variableSets: () => t('Value sets'),
  variantId: () => t('Variant'),
  wizard: () => t('Wizard answers'),
  names: () => t('Part names'),
  brand: () => t('Brand'),
  articleNumber: () => t('Article number'),
  sourceUrl: () => t('Source link'),
  merged: () => t('Merged'),
  revision: () => t('Revision'),
  takenAt: () => t('Taken on'),
  target: () => t('Target'),
  expr: () => t('Formula'),
  allowance: () => t('Allowance'),
  band: () => t('Edge band'),
  code: () => t('Code'),
  color: () => t('Colour'),
  decor: () => t('Decor'),
  edgebander: () => t('Edge bander'),
  finish: () => t('Finish'),
  frontBand: () => t('Front edge band'),
  grain: () => t('Grain'),
  image: () => t('Picture'),
  leftovers: () => t('Offcuts'),
  maker: () => t('Maker'),
  overhang: () => t('Overhang'),
  per: () => t('Per'),
  seller: () => t('Seller'),
  sheet: () => t('Sheet'),
  stock: () => t('Stock'),
  thicknessTolerance: () => t('Thickness tolerance'),
  widthTolerance: () => t('Width tolerance'),
  tileLength: () => t('Tile length'),
  tileWidth: () => t('Tile width'),
  trim: () => t('Trim'),
  turn: () => t('Turn'),
  libraryId: () => t('Library piece'),
  zones: () => t('Clearance zones'),
  locked: () => t('Locked'),
  linkId: () => t('Linked copies'),
  sizeLocked: () => t('Size locked'),
  turnLocked: () => t('Turn locked'),
  sizeLocks: () => t('Locked sizes'),
  boardsLocked: () => t('Boards locked'),
  constructionLocked: () => t('Construction locked'),
  ref: () => t('Template link'),
  overrides: () => t('Own values'),
  set: () => t('Value set'),
  backCuts: () => t('Back cut-outs'),
  list: () => t('Definition list'),
  values: () => t('Values'),
  runParts: () => t('Run parts'),
  runSettings: () => t('Run settings'),
  runPartsRemoved: () => t('Removed run parts'),
  runRequests: () => t('Requested run parts'),
  models: () => t('3D models'),
  groups: () => t('Groups'),
  itemIds: () => t('Pieces'),
  runHandles: () => t('Run handles'),
  sinks: () => t('Sinks'),
  hobs: () => t('Hobs'),
  common: () => t('Common panels'),
  sharedSides: () => t('Shared sides'),
  connections: () => t('Connections'),
  runProducts: () => t('Run hardware'),
  planPicture: () => t('Plan picture'),
  worktopJoints: () => t('Worktop joints'),
  worktopEdges: () => t('Worktop edges'),
  definitionLists: () => t('Definition lists'),
  wall: () => t('Wall'),
  scribe: () => t('Scribe allowance'),
  auto: () => t('Automatic'),
  outline: () => t('Outline'),
  features: () => t('Features'),
  walls: () => t('Walls'),
};
const fieldLabel = (k: string): string =>
  Object.prototype.hasOwnProperty.call(FIELD_LABELS, k) ? FIELD_LABELS[k]() : k;
const show = (v: unknown): string => {
  if (v === undefined) return '—';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
};
const named = (v: unknown): string | undefined => {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const n = o.name ?? (o.design as Record<string, unknown> | undefined)?.name ?? o.id;
  return typeof n === 'string' ? n : undefined;
};

/**
 * The changes between two documents (ADR-240), as readable paths: `Wardrobe › product › params › width: 1200 → 1000`.
 * Array items are named by their `name` or `id`; timestamps are skipped. At most `limit` lines.
 */
export function changesBetween(before: unknown, after: unknown, limit = 40): Change[] {
  const out: Change[] = [];
  const walk = (a: unknown, b: unknown, path: string[]) => {
    if (out.length >= limit || a === b) return;
    const objA = a && typeof a === 'object';
    const objB = b && typeof b === 'object';
    if (objA && objB && Array.isArray(a) === Array.isArray(b)) {
      if (Array.isArray(a) && Array.isArray(b)) {
        const id = (x: unknown) =>
          x && typeof x === 'object' ? (x as { id?: unknown }).id : undefined;
        const keyed =
          a.every((x) => typeof id(x) === 'string') && b.every((x) => typeof id(x) === 'string');
        if (keyed) {
          const mapA = new Map(a.map((x) => [id(x), x]));
          const mapB = new Map(b.map((x) => [id(x), x]));
          for (const [k, x] of mapA) {
            const label = named(x) ?? String(k);
            if (!mapB.has(k))
              out.push({
                path: [...path, label].join(' › '),
                before: t('present'),
                after: t('removed'),
              });
            else walk(x, mapB.get(k), [...path, label]);
          }
          for (const [k, x] of mapB)
            if (!mapA.has(k))
              out.push({
                path: [...path, named(x) ?? String(k)].join(' › '),
                before: '—',
                after: t('added'),
              });
          return;
        }
        const n = Math.max(a.length, b.length);
        for (let i = 0; i < n; i++) walk(a[i], b[i], [...path, String(i + 1)]);
        return;
      }
      const ka = a as Record<string, unknown>;
      const kb = b as Record<string, unknown>;
      for (const k of new Set([...Object.keys(ka), ...Object.keys(kb)])) {
        if (SKIP.has(k)) continue;
        walk(ka[k], kb[k], [...path, fieldLabel(k)]);
      }
      return;
    }
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    out.push({ path: path.join(' › ') || t('(document)'), before: show(a), after: show(b) });
  };
  walk(before, after, []);
  return out;
}

/** Diagnostics in `after` that were not in `before` (by severity, code and message), errors first. */
export function newDiagnostics(
  before: readonly Diagnostic[],
  after: readonly Diagnostic[],
): Diagnostic[] {
  const key = (d: Diagnostic) => `${d.severity}|${d.code}|${d.message}`;
  const had = new Set(before.map(key));
  const rank = (d: Diagnostic) => (d.severity === 'error' ? 0 : 1);
  return after.filter((d) => !had.has(key(d))).sort((x, y) => rank(x) - rank(y));
}
