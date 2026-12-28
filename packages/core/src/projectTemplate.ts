/**
 * Project templates (ADR-060): a project saved for reuse. Pieces are kept as copies (ADR-032) with positions
 * relative to the leftmost-back piece (or to the room when the room is included); run parts are kept as a recipe
 * and suggested again when the template is used, so they always fit the pieces. Since schemaVersion 2 (ADR-170) a
 * template also keeps the project's variables, each piece's bindings and the connections between pieces (ADR-166,
 * ADR-168); a template with none of them stays version 1. Since schemaVersion 3 (ADR-204) it keeps the run handles
 * and sinks (ADR-125) over template refs, the project's display-only 3D models (ADR-208: offset and placement over
 * refs) and (ADR-205) each piece's clearance zones (ADR-073); a template without them stays version 1 or 2. Also at
 * version 3 (ADR-209), the run requests over template refs, with new ids when the template is used. Since schemaVersion
 * 5 (ADR-323) it keeps the hobs (ADR-205), common tops and bottoms (ADR-165), shared sides (ADR-190) and worktop
 * corner joints (ADR-205) over template refs, the project settings (ADR-124) and a saw kerf other than the default.
 * Since schemaVersion 6 (ADR-324) it keeps the worktop edges (ADR-209), groups (ADR-097) and run-part products
 * (ADR-206) over template refs.
 */
import { t as tx } from '@furniture-builder/i18n';
import { DEFAULT_KERF, newId, validateDesign } from './design';
import { applyBindings, type Binding, type ProjectVariable } from './variables';
import { planRuns } from './projectWorktops';
import { removeProjectItem } from './projectMove';
import {
  PROJECT_SCHEMA,
  type CommonPanel,
  type DefinitionList,
  type Project,
  type ProjectItem,
  type ProjectSettings,
  type QuarterTurn,
  type RunHandle,
  type RunHob,
  type RunRequest,
  type RunSettings,
  type RunSink,
  type SharedSides,
  type WorktopEdge,
  type WorktopJoint,
} from './projectDoc';
import { validateProject } from './projectValidate';
import { type Placement } from './placement';
import { validateRoom, type Room } from './room';
import type { Connection, ConnectionKind } from './connections';
import {
  FRONT_TURN,
  validModelPlacement,
  type ModelFront,
  type ModelPlacement,
  type ModelSize,
  type ModelItem,
  type ModelTurn,
} from './model3d';
import type { ItemZones } from './envelopes';
import type { Design, HardwareProduct, Mm, SellerItem } from './types';
import { isObj, isInt } from './guards';

/** The piece's flags that are either `true` or absent. */
const LOCK_FLAGS = [
  'locked',
  'sizeLocked',
  'turnLocked',
  'boardsLocked',
  'constructionLocked',
] as const;
type KeptItemKey = (typeof LOCK_FLAGS)[number] | 'sizeLocks' | 'libraryId' | 'backCuts';
/** `templateRef` is the piece's `ref` (ADR-124): a template item's `ref` is its own id. */
type KeptItemFields = Pick<ProjectItem, KeptItemKey> & { templateRef?: ProjectItem['ref'] };

/**
 * A piece's locks (ADR-095, ADR-122, ADR-171, ADR-211), template reference (ADR-124), library origin and back cut-outs
 * (ADR-205) as copies (ADR-324). The cut-outs name room features, so they are kept only with the room.
 */
function keptItemFields(from: KeptItemFields, withRoom: boolean): KeptItemFields {
  return {
    ...Object.fromEntries(LOCK_FLAGS.filter((k) => from[k]).map((k) => [k, true])),
    ...(from.sizeLocks?.length ? { sizeLocks: [...from.sizeLocks] } : {}),
    ...(from.templateRef ? { templateRef: structuredClone(from.templateRef) } : {}),
    ...(from.libraryId ? { libraryId: from.libraryId } : {}),
    ...(withRoom && from.backCuts?.length ? { backCuts: [...from.backCuts] } : {}),
  };
}

/** Whether the piece holds something of these that an older app would drop with a loss: then version 6. */
const needsKeptVersion = (i: KeptItemFields, withRoom: boolean) =>
  LOCK_FLAGS.some((k) => i[k]) ||
  !!i.sizeLocks?.length ||
  !!(withRoom && i.backCuts?.length) ||
  !!(i.templateRef && Object.keys(i.templateRef.overrides).length);

/** The same fields of a project item, under the template's names, and back. */
const fromProject = ({ ref, ...i }: ProjectItem): KeptItemFields => ({ ...i, templateRef: ref });
export const toProject = (
  i: KeptItemFields,
  withRoom: boolean,
): Pick<ProjectItem, KeptItemKey | 'ref'> => {
  const { templateRef, ...rest } = keptItemFields(i, withRoom);
  return { ...rest, ...(templateRef ? { ref: templateRef } : {}) };
};

interface TemplateItem extends KeptItemFields {
  /** Id inside the template, so placements can point at their base. */
  ref: string;
  design: Design;
  quantity: number;
  rotationY: QuarterTurn;
  offset: { x: Mm; y: Mm; z: Mm };
  placement?: Placement;
  /** Linked copies (ADR-111): template items with the same `linkId` stay linked in projects made from it. */
  linkId?: string;
  /** Extra whole degrees on top of the quarter turn (ADR-121), 1–89; absent = 0. */
  angle?: number;
  /** The piece's bindings to the template's variables, by name (ADR-166, ADR-170; schemaVersion 2). */
  bindings?: Binding[];
  /** Its chair, service and installation settings (ADR-073, ADR-205; schemaVersion 3). */
  zones?: ItemZones;
  /** Its definition list, by the template's list id, and its own values (ADR-307; schemaVersion 4). */
  list?: { id: string; values?: Record<string, string> };
}

/**
 * 1 = ADR-060; 2 = variables, bindings and connections (ADR-170); 3 = run handles and sinks (ADR-204), connection
 * kinds and wall connections (ADR-207), 3D models (ADR-208), item clearance zones (ADR-205) and the project's
 * seller items (ADR-210); 4 = definition lists and the pieces' links to them (ADR-307); 5 = hobs, common tops and
 * bottoms, shared sides, worktop joints, project settings and the saw kerf (ADR-323); 6 = worktop edges, groups and
 * run-part products (ADR-324). An older app refuses a version it does not know.
 */
export const TEMPLATE_SCHEMA = 6 as const;
type TemplateSchemaVersion = 1 | 2 | 3 | 4 | 5 | typeof TEMPLATE_SCHEMA;
/** The version that first stores variables, bindings and connections (ADR-170). */
const VARS_SINCE = 2;
/** The version that first stores run handles and sinks (ADR-204), connection kinds and wall connections (ADR-207). */
export const TEMPLATE_RUN_EXTRAS = 3;
const RUN_EXTRAS_SINCE = TEMPLATE_RUN_EXTRAS;
/** The version that first stores definition lists and the pieces' links to them (ADR-307). */
const LISTS_SINCE_T = 4;
/** The version that first stores hobs, common panels, shared sides, worktop joints, settings and kerf (ADR-323). */
const JOINED_SINCE = 5;
/** The version that first stores worktop edges, groups and run-part products (ADR-324). */
const EXTRAS_6_SINCE = 6;
/** A group kept in a template (ADR-324): `itemIds` are template refs. */
type TemplateGroup = Omit<NonNullable<Project['groups']>[number], 'id'>;

/** A display-only 3D model kept in a template (ADR-208): a project's model item with an offset; `ref` is its id. */
interface TemplateModel {
  ref: string;
  modelId: string;
  name: string;
  size: ModelSize;
  offset: { x: Mm; y: Mm; z: Mm };
  rotationY: ModelTurn;
  front?: ModelFront;
  /** On a piece: `baseId` is that piece's template ref. */
  placement?: ModelPlacement;
}

/** A run handle kept in a template (ADR-204): `from` and `own` are template refs; a new id is given on use. */
type TemplateRunHandle = Omit<RunHandle, 'id'>;
/** A sink kept in a template (ADR-204): `baseId` is a template ref; a new id is given on use. */
type TemplateSink = Omit<RunSink, 'id'>;
/** A hob kept in a template (ADR-323), like a sink. */
type TemplateHob = Omit<RunHob, 'id'>;
/** A common top or bottom and shared sides kept in a template (ADR-323): `itemIds` are template refs. */
type TemplateCommon = Omit<CommonPanel, 'id'>;
type TemplateShared = Omit<SharedSides, 'id'>;
/** A worktop corner joint kept in a template (ADR-323): `a` and `b` are run-part keys over template refs. */
type TemplateJoint = Omit<WorktopJoint, 'id'>;

/** A connection in a template, over template refs (ADR-168); its kind and wall since version 3 (ADR-207). */
interface TemplateConnection {
  /** A wall connection holds its one piece twice, as in a project. */
  itemIds: [string, string];
  kind?: ConnectionKind;
  wall?: number;
}

export interface ProjectTemplate {
  kind: 'project-template';
  schemaVersion: TemplateSchemaVersion;
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  items: TemplateItem[];
  /**
   * Suggest run parts again with these settings when used (absent = the project had none). `removed` keeps the run
   * parts the user removed, as keys over template refs, so they stay removed in projects made from it.
   */
  runRecipe?: { settings: RunSettings; removed?: string[] };
  room?: Room;
  /** The project's variables (ADR-166), every one (schemaVersion 2). */
  variables?: ProjectVariable[];
  /** The project's definition lists (ADR-307, schemaVersion 4). */
  definitionLists?: DefinitionList[];
  /** Connections between pieces (ADR-168), over template refs (schemaVersion 2; kinds and walls 3, ADR-207). */
  connections?: TemplateConnection[];
  /** Run handles (ADR-125), over template refs (schemaVersion 3, ADR-204). */
  runHandles?: TemplateRunHandle[];
  /** Sinks over base units (ADR-125), over template refs (schemaVersion 3, ADR-204). */
  sinks?: TemplateSink[];
  /** Run requests (ADR-075): worktops, trims and repair fillers over template refs (schemaVersion 3, ADR-209). */
  runRequests?: RunRequest[];
  /** The project's display-only 3D models (schemaVersion 3, ADR-208). Template files embed their files. */
  models?: TemplateModel[];
  /** The project's own seller items (schemaVersion 3, ADR-210). */
  sellerItems?: SellerItem[];
  /** Hobs over base units (ADR-205), over template refs (schemaVersion 5, ADR-323). */
  hobs?: TemplateHob[];
  /** Common tops and bottoms (ADR-165), over template refs (schemaVersion 5, ADR-323). */
  common?: TemplateCommon[];
  /** Neighbours sharing one side (ADR-190), over template refs (schemaVersion 5, ADR-323). */
  sharedSides?: TemplateShared[];
  /** Worktop corner joints (ADR-205), run-part keys over template refs (schemaVersion 5, ADR-323). */
  worktopJoints?: TemplateJoint[];
  /** The project-wide settings (ADR-124; schemaVersion 5, ADR-323). A project it is inserted into keeps its own. */
  settings?: ProjectSettings;
  /** The project's saw kerf (schemaVersion 5, ADR-323); absent = the default. An insert keeps the project's own. */
  cutting?: { kerf: Mm };
  /** Worktop front edges (ADR-209), by run-part key over template refs (schemaVersion 6, ADR-324). */
  worktopEdges?: WorktopEdge[];
  /** Groups of pieces (ADR-097), over template refs (schemaVersion 6, ADR-324). */
  groups?: TemplateGroup[];
  /** Run parts' seller products (ADR-206), by run-part key over template refs (schemaVersion 6, ADR-324). */
  runProducts?: Record<string, HardwareProduct>;
}

/**
 * Worktop edges, groups and run-part products with their pieces mapped through `ids` (ADR-324): an edge or product
 * whose key names a piece not mapped goes; a group left with fewer than two pieces goes; groups get new ids.
 */
export function remapKept(
  from: Pick<ProjectTemplate, 'worktopEdges' | 'groups' | 'runProducts'>,
  ids: ReadonlyMap<string, string>,
): {
  worktopEdges: WorktopEdge[];
  groups: NonNullable<Project['groups']>;
  runProducts: Record<string, HardwareProduct>;
} {
  return {
    worktopEdges: (from.worktopEdges ?? []).flatMap((e) => {
      const key = remapRunKey(e.key, ids);
      return key ? [{ ...e, key }] : [];
    }),
    groups: (from.groups ?? [])
      .map((g) => ({
        id: newId(),
        name: g.name,
        itemIds: g.itemIds.map((x) => ids.get(x)).filter((x): x is string => x !== undefined),
      }))
      .filter((g) => g.itemIds.length >= 2),
    runProducts: Object.fromEntries(
      Object.entries(from.runProducts ?? {}).flatMap(([k, v]) => {
        const key = remapRunKey(k, ids);
        return key ? [[key, structuredClone(v)]] : [];
      }),
    ),
  };
}

/** Sinks or hobs (ADR-204, ADR-323) with new ids and their base mapped through `ids`; one over a gone base goes. */
const remapCutouts = (
  list: readonly TemplateSink[] | undefined,
  ids: ReadonlyMap<string, string>,
): RunSink[] =>
  (list ?? [])
    .filter((c) => ids.has(c.baseId))
    .map((c) => ({
      id: newId(),
      baseId: ids.get(c.baseId)!,
      w: c.w,
      d: c.d,
      // Where the cut-out is (ADR-209).
      ...(c.x !== undefined ? { x: c.x } : {}),
      ...(c.z !== undefined ? { z: c.z } : {}),
    }));

/**
 * Run handles and sinks with their piece ids mapped through `ids` (ADR-204): ids not mapped (pieces not there any
 * more) are dropped, a handle left with no piece and a sink over a gone base go. `fresh` gives each a new id.
 */
export function remapRunExtras(
  handles: readonly TemplateRunHandle[] | undefined,
  sinks: readonly TemplateSink[] | undefined,
  ids: ReadonlyMap<string, string>,
): { runHandles: RunHandle[]; sinks: RunSink[] } {
  const map = (xs: readonly string[]) =>
    xs.map((x) => ids.get(x)).filter((x): x is string => x !== undefined);
  const runHandles = (handles ?? [])
    .map((rh) => ({
      id: newId(),
      from: map(rh.from),
      handle: { ...rh.handle },
      ...(rh.height !== undefined ? { height: rh.height } : {}),
      ...(rh.own ? { own: map(rh.own) } : {}),
    }))
    .filter((rh) => rh.from.length);
  return { runHandles, sinks: remapCutouts(sinks, ids) };
}

/**
 * Run requests (ADR-075) with their piece ids mapped through `ids` (ADR-209, G-405): a request one of whose pieces is
 * not mapped is dropped (its key would no longer hold). Profiles, bindings and boards are copied.
 */
export function remapRunRequests(
  requests: readonly RunRequest[] | undefined,
  ids: ReadonlyMap<string, string>,
): RunRequest[] {
  return (requests ?? [])
    .filter((r) => r.from.length && r.from.every((x) => ids.has(x)))
    .map((r) => ({ ...structuredClone(r), from: r.from.map((x) => ids.get(x)!) }));
}

/**
 * A run-part key (`kind|idA,idB`) with its piece ids mapped through `ids`; null when one of them is not mapped (the
 * piece is not there any more).
 */
export function remapRunKey(key: string, ids: ReadonlyMap<string, string>): string | null {
  const bar = key.indexOf('|');
  if (bar < 0) return null;
  const from = key.slice(bar + 1).split(',');
  const mapped = from.map((id) => ids.get(id));
  if (!from.length || mapped.some((id) => id === undefined)) return null;
  return `${key.slice(0, bar)}|${mapped.join(',')}`;
}

/**
 * Hobs, common tops and bottoms, shared sides and worktop joints with new ids and their pieces mapped through `ids`
 * (ADR-323). As `pruneCommon` and `pruneShared` do, a piece not mapped leaves its panel, and one left with fewer than
 * two goes; a joint goes when one of its worktops names a piece not mapped.
 */
export function remapJoined(
  from: Pick<ProjectTemplate, 'hobs' | 'common' | 'sharedSides' | 'worktopJoints'>,
  ids: ReadonlyMap<string, string>,
): {
  hobs: RunHob[];
  common: CommonPanel[];
  sharedSides: SharedSides[];
  worktopJoints: WorktopJoint[];
} {
  const map = (xs: readonly string[]) =>
    xs.map((x) => ids.get(x)).filter((x): x is string => x !== undefined);
  return {
    hobs: remapCutouts(from.hobs, ids),
    common: (from.common ?? [])
      .map((c) => ({
        id: newId(),
        kind: c.kind,
        itemIds: map(c.itemIds),
        ...(c.band ? { band: c.band } : {}),
      }))
      .filter((c) => c.itemIds.length >= 2),
    sharedSides: (from.sharedSides ?? [])
      .map((s) => ({ id: newId(), itemIds: map(s.itemIds) }))
      .filter((s) => s.itemIds.length >= 2),
    worktopJoints: (from.worktopJoints ?? []).flatMap((j) => {
      const a = remapRunKey(j.a, ids),
        b = remapRunKey(j.b, ids);
      return a && b
        ? [{ id: newId(), a, b, kind: j.kind, ...(j.through ? { through: j.through } : {}) }]
        : [];
    }),
  };
}

/** The run parts that joints, worktop edges and products name, by key (ADR-323, ADR-324). */
export const namedRunKeys = (from: {
  worktopJoints: readonly Pick<WorktopJoint, 'a' | 'b'>[];
  worktopEdges: readonly Pick<WorktopEdge, 'key'>[];
  runProducts: Record<string, unknown>;
}): string[] => [
  ...from.worktopJoints.flatMap((j) => [j.a, j.b]),
  ...from.worktopEdges.map((e) => e.key),
  ...Object.keys(from.runProducts),
];

/** The pieces under the run parts `keys` name: their runs are planned along the side walls too. */
export const keyPieces = (keys: readonly string[]): string[] =>
  keys.flatMap((k) => k.slice(k.indexOf('|') + 1).split(','));

const withoutId = <T extends { id: string }>({ id: _id, ...rest }: T): Omit<T, 'id'> => {
  void _id;
  return rest;
};

const remapKeys = (keys: readonly string[], ids: ReadonlyMap<string, string>) =>
  keys.map((k) => remapRunKey(k, ids)).filter((k): k is string => k !== null);

export function templateFromProject(
  source: Project,
  name: string,
  opts: { description?: string; includeRoom?: boolean } = {},
): ProjectTemplate {
  // Value-set duplicates (ADR-167) are copies of set-1 pieces and a template keeps no sets: they are removed as any
  // piece is, so what names them goes with them.
  const p = source.items
    .filter((i) => i.set)
    .reduce((acc, i) => removeProjectItem(acc, i.id), source);
  const withRoom = !!opts.includeRoom && !!p.room;
  const ox = withRoom || !p.items.length ? 0 : Math.min(...p.items.map((i) => i.position.x));
  const oz = withRoom || !p.items.length ? 0 : Math.min(...p.items.map((i) => i.position.z));
  const now = new Date().toISOString();
  // Template refs are the project's item ids; removed keys of pieces no longer there are dropped.
  const refs = new Map(p.items.map((i) => [i.id, i.id]));
  const removed = remapKeys(p.runPartsRemoved ?? [], refs);
  const variables = p.variables?.length ? structuredClone(p.variables) : undefined;
  const connections = p.connections
    ?.filter((c) => c.itemIds.every((x) => refs.has(x)))
    .map((c): TemplateConnection => ({
      itemIds: [c.itemIds[0], c.itemIds[1]],
      ...(c.kind ? { kind: c.kind } : {}),
      ...(c.wall !== undefined ? { wall: c.wall } : {}),
    }));
  const bound = p.items.some((i) => i.bindings?.length);
  // Definition lists and links (ADR-307) need version 4.
  const lists = p.definitionLists?.length ? structuredClone(p.definitionLists) : undefined;
  const zoned = p.items.some((i) => i.zones);
  // Run handles and sinks over template refs (ADR-204): pieces no longer there are dropped.
  const extras = remapRunExtras(p.runHandles, p.sinks, refs);
  const runHandles: TemplateRunHandle[] = extras.runHandles.map(({ id: _i, ...rh }) => {
    void _i;
    return rh;
  });
  const sinks: TemplateSink[] = extras.sinks.map(({ id: _i, ...sk }) => {
    void _i;
    return sk;
  });
  // Run requests over template refs (ADR-209): ones over pieces no longer there are dropped.
  const runRequests = remapRunRequests(p.runRequests, refs);
  // Hobs, common tops and bottoms, shared sides and worktop joints over template refs need version 5 (ADR-323).
  const joined = remapJoined(p, refs);
  const hobs = joined.hobs.map(withoutId);
  const common = joined.common.map(withoutId);
  const sharedSides = joined.sharedSides.map(withoutId);
  const worktopJoints = joined.worktopJoints.map(withoutId);
  // The project settings and a kerf other than the default need version 5 too (ADR-323).
  const settings =
    p.settings && Object.keys(p.settings).length ? structuredClone(p.settings) : undefined;
  const kerf = p.cutting?.kerf ?? DEFAULT_KERF;
  const ownKerf = kerf !== DEFAULT_KERF;
  // Worktop edges, groups and run-part products over template refs need version 6 (ADR-324).
  const { worktopEdges, groups: kept, runProducts } = remapKept(p, refs);
  const groups = kept.map(withoutId);
  const products = Object.keys(runProducts).length ? runProducts : undefined;
  const models: TemplateModel[] = (p.models ?? []).map((m) => ({
    ref: m.id,
    modelId: m.modelId,
    name: m.name,
    size: { ...m.size },
    offset: { x: m.position.x - ox, y: m.position.y, z: m.position.z - oz },
    rotationY: m.rotationY,
    ...(m.front ? { front: m.front } : {}),
    ...(m.placement ? { placement: structuredClone(m.placement) } : {}),
  }));
  return {
    kind: 'project-template',
    // The lowest version that stores what the template holds: hobs, common tops and bottoms, shared sides, worktop
    // joints, project settings or a kerf need version 5 (ADR-323); definition lists version 4 (ADR-307).
    // Run handles, sinks, connection kinds, 3D models or item zones need version 3 (ADR-204, ADR-207, ADR-208,
    // ADR-205); variables, bindings or connections version 2 (ADR-170); without them an older app can still read it.
    schemaVersion:
      worktopEdges.length ||
      groups.length ||
      products ||
      p.items.some((i) => needsKeptVersion(fromProject(i), withRoom))
        ? EXTRAS_6_SINCE
        : hobs.length ||
            common.length ||
            sharedSides.length ||
            worktopJoints.length ||
            settings ||
            ownKerf
          ? JOINED_SINCE
          : lists
            ? LISTS_SINCE_T
            : runHandles.length ||
                sinks.length ||
                runRequests.length ||
                connections?.some((c) => c.kind) ||
                models.length ||
                zoned ||
                p.sellerItems?.length
              ? RUN_EXTRAS_SINCE
              : variables || connections?.length || bound
                ? VARS_SINCE
                : 1,
    id: newId(),
    name,
    description: opts.description ?? '',
    createdAt: now,
    updatedAt: now,
    items: p.items.map((i) => ({
      ref: i.id,
      design: structuredClone(i.design),
      quantity: i.quantity,
      rotationY: i.rotationY,
      offset: { x: i.position.x - ox, y: i.position.y, z: i.position.z - oz },
      ...(i.placement ? { placement: structuredClone(i.placement) } : {}),
      ...(i.linkId ? { linkId: i.linkId } : {}),
      ...(i.angle ? { angle: i.angle } : {}),
      ...(i.bindings?.length ? { bindings: structuredClone(i.bindings) } : {}),
      ...(i.zones ? { zones: structuredClone(i.zones) } : {}),
      ...(lists && i.list ? { list: structuredClone(i.list) } : {}),
      ...keptItemFields(fromProject(i), withRoom),
    })),
    ...(variables ? { variables } : {}),
    ...(lists ? { definitionLists: lists } : {}),
    ...(connections?.length ? { connections } : {}),
    ...(runHandles.length ? { runHandles } : {}),
    ...(sinks.length ? { sinks } : {}),
    ...(runRequests.length ? { runRequests } : {}),
    ...(models.length ? { models } : {}),
    ...(p.sellerItems?.length ? { sellerItems: structuredClone(p.sellerItems) } : {}),
    ...(hobs.length ? { hobs } : {}),
    ...(common.length ? { common } : {}),
    ...(sharedSides.length ? { sharedSides } : {}),
    ...(worktopJoints.length ? { worktopJoints } : {}),
    ...(settings ? { settings } : {}),
    ...(ownKerf ? { cutting: { kerf } } : {}),
    ...(worktopEdges.length ? { worktopEdges } : {}),
    ...(groups.length ? { groups } : {}),
    ...(products ? { runProducts: products } : {}),
    ...(p.runParts?.length || p.runSettings
      ? {
          runRecipe: {
            settings: { scribe: p.runSettings?.scribe ?? 0, auto: p.runSettings?.auto ?? true },
            ...(removed.length ? { removed } : {}),
          },
        }
      : {}),
    ...(withRoom ? { room: structuredClone(p.room!) } : {}),
  };
}

/** A new project from a template: fresh ids (placements follow), run parts suggested from the recipe. */
export function projectFromTemplate(t: ProjectTemplate, name = t.name): Project {
  const now = new Date().toISOString();
  const ids = new Map(t.items.map((i) => [i.ref, newId()]));
  // Lists get new ids too; links follow (ADR-307).
  const listIds = new Map((t.definitionLists ?? []).map((l) => [l.id, newId()]));
  const definitionLists = (t.definitionLists ?? []).map((l) => ({
    ...structuredClone(l),
    id: listIds.get(l.id)!,
  }));
  const items = t.items.map((i) => {
    const pl =
      i.placement?.kind === 'above'
        ? { ...i.placement, baseId: ids.get(i.placement.baseId) ?? i.placement.baseId }
        : i.placement;
    return {
      id: ids.get(i.ref)!,
      design: { ...structuredClone(i.design), id: newId() },
      quantity: i.quantity,
      position: { ...i.offset },
      rotationY: i.rotationY,
      ...(pl ? { placement: pl } : {}),
      ...(i.linkId ? { linkId: i.linkId } : {}),
      ...(i.angle ? { angle: i.angle } : {}),
      ...(i.bindings?.length ? { bindings: structuredClone(i.bindings) } : {}),
      ...(i.zones ? { zones: structuredClone(i.zones) } : {}),
      ...(i.list && listIds.has(i.list.id)
        ? { list: { ...structuredClone(i.list), id: listIds.get(i.list.id)! } }
        : {}),
      ...toProject(i, !!t.room),
    };
  });
  const connections = templateConnections(t.connections, ids, t.room).connections;
  const extras = remapRunExtras(t.runHandles, t.sinks, ids);
  const runRequests = remapRunRequests(t.runRequests, ids);
  const models = templateModels(t.models, ids);
  const joined = remapJoined(t, ids);
  const keptExtras = remapKept(t, ids);
  const products = Object.keys(keptExtras.runProducts).length ? keptExtras.runProducts : undefined;
  // A room can hold what only a later project version stores, such as a painted wall (audit P1-03).
  const extended =
    !!t.room ||
    items.some((i) => i.linkId || i.angle || i.bindings || i.zones) ||
    items.some((i) => i.ref) ||
    t.items.some((i) => needsKeptVersion(i, !!t.room)) ||
    definitionLists.length ||
    t.variables?.length ||
    connections.length ||
    extras.runHandles.length ||
    extras.sinks.length ||
    runRequests.length ||
    models.length ||
    joined.hobs.length ||
    joined.common.length ||
    joined.sharedSides.length ||
    joined.worktopJoints.length ||
    t.settings ||
    keptExtras.worktopEdges.length ||
    keptExtras.groups.length ||
    products ||
    t.sellerItems?.length;
  const base: Project = {
    // Linked copies, angled pieces, bindings, connections, run handles and sinks need the project version that stores
    // them (ADR-111, ADR-121, ADR-166, ADR-168, ADR-125).
    schemaVersion: extended ? PROJECT_SCHEMA : 1,
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
    items,
    cutting: { kerf: t.cutting?.kerf ?? DEFAULT_KERF },
    ...(t.settings ? { settings: structuredClone(t.settings) } : {}),
    ...(t.room ? { room: structuredClone(t.room) } : {}),
    ...(t.variables?.length ? { variables: structuredClone(t.variables) } : {}),
    ...(definitionLists.length ? { definitionLists } : {}),
    ...(connections.length ? { connections } : {}),
    ...(extras.runHandles.length ? { runHandles: extras.runHandles } : {}),
    ...(extras.sinks.length ? { sinks: extras.sinks } : {}),
    ...(runRequests.length ? { runRequests } : {}),
    ...(models.length ? { models } : {}),
    ...(t.sellerItems?.length ? { sellerItems: structuredClone(t.sellerItems) } : {}),
    ...(joined.hobs.length ? { hobs: joined.hobs } : {}),
    ...(joined.common.length ? { common: joined.common } : {}),
    ...(joined.sharedSides.length ? { sharedSides: joined.sharedSides } : {}),
    ...(joined.worktopJoints.length ? { worktopJoints: joined.worktopJoints } : {}),
    ...(keptExtras.worktopEdges.length ? { worktopEdges: keptExtras.worktopEdges } : {}),
    ...(keptExtras.groups.length ? { groups: keptExtras.groups } : {}),
    ...(products ? { runProducts: products } : {}),
  };
  if (!t.runRecipe) return t.variables?.length ? applyBindings(base) : base;
  const removed = remapKeys(t.runRecipe.removed ?? [], ids);
  const withSettings: Project = {
    ...base,
    runSettings: { ...t.runRecipe.settings },
    ...(removed.length ? { runPartsRemoved: removed } : {}),
  };
  // A joint needs both its worktops, also the one along a side wall (ADR-323); so does an edge or a product (ADR-324).
  const planned = {
    ...withSettings,
    runParts: planRuns(withSettings, {
      sidesOf: keyPieces(namedRunKeys({ worktopJoints: joined.worktopJoints, ...keptExtras })),
    }).parts,
  };
  // Bound sizes take their variables' values at once (ADR-166).
  return t.variables?.length ? applyBindings(planned) : planned;
}

/**
 * A template's connections over the new piece ids (ADR-168, ADR-207); a wall connection to a wall `room` lacks is
 * dropped and counted, for the notice.
 */
export function templateConnections(
  list: readonly TemplateConnection[] | undefined,
  ids: ReadonlyMap<string, string>,
  room: Room | undefined,
): { connections: Connection[]; droppedWalls: number } {
  let droppedWalls = 0;
  const connections: Connection[] = [];
  for (const c of list ?? []) {
    if (!c.itemIds.every((x) => ids.has(x))) continue;
    if (c.kind === 'wall' && (!room || c.wall === undefined || c.wall >= room.outline.length)) {
      droppedWalls++;
      continue;
    }
    connections.push({
      id: newId(),
      ...(c.kind ? { kind: c.kind } : {}),
      itemIds: [ids.get(c.itemIds[0])!, ids.get(c.itemIds[1])!],
      ...(c.wall !== undefined ? { wall: c.wall } : {}),
    });
  }
  return { connections, droppedWalls };
}

/**
 * A template's 3D models as project model items (ADR-208): new ids, at their offsets moved by `dx`, `dz`; one on a
 * piece follows that piece's new id.
 */
export function templateModels(
  list: readonly TemplateModel[] | undefined,
  ids: ReadonlyMap<string, string>,
  dx = 0,
  dz = 0,
): ModelItem[] {
  return (list ?? []).map((m) => ({
    id: newId(),
    modelId: m.modelId,
    name: m.name,
    size: { ...m.size },
    position: { x: m.offset.x + dx, y: m.offset.y, z: m.offset.z + dz },
    rotationY: m.rotationY,
    ...(m.front ? { front: m.front } : {}),
    ...(m.placement
      ? {
          placement:
            m.placement.kind === 'above'
              ? { ...m.placement, baseId: ids.get(m.placement.baseId) ?? m.placement.baseId }
              : { ...m.placement },
        }
      : {}),
  }));
}

/** Problems of a template read from storage or a file; never throws (ADR-008). Empty = usable. */
export function validateProjectTemplate(t: unknown): string[] {
  if (!isObj(t)) return [tx('Template must be an object')];
  const errs: string[] = [];
  if (
    t.kind !== 'project-template' ||
    ![1, VARS_SINCE, RUN_EXTRAS_SINCE, LISTS_SINCE_T, JOINED_SINCE, TEMPLATE_SCHEMA].includes(
      t.schemaVersion as number,
    )
  )
    errs.push(tx('Not a project template'));
  const v2 = typeof t.schemaVersion === 'number' && t.schemaVersion >= VARS_SINCE;
  const v3 = typeof t.schemaVersion === 'number' && t.schemaVersion >= RUN_EXTRAS_SINCE;
  const v4 = typeof t.schemaVersion === 'number' && t.schemaVersion >= LISTS_SINCE_T;
  const v5 = typeof t.schemaVersion === 'number' && t.schemaVersion >= JOINED_SINCE;
  const v6 = typeof t.schemaVersion === 'number' && t.schemaVersion >= EXTRAS_6_SINCE;
  const listIds = new Set(
    Array.isArray(t.definitionLists)
      ? t.definitionLists
          .filter((l) => isObj(l) && typeof l.id === 'string')
          .map((l) => l.id as string)
      : [],
  );
  if (typeof t.id !== 'string' || !t.id || typeof t.name !== 'string' || !t.name)
    errs.push(tx('Missing template id or name'));
  if (typeof t.description !== 'string') errs.push(tx('Missing description'));
  if (!Array.isArray(t.items)) return [...errs, tx('Items missing')];
  const refs = new Set(
    t.items.flatMap((it) => (isObj(it) && typeof it.ref === 'string' ? [it.ref] : [])),
  );
  const seen = new Set<string>();
  for (const it of t.items) {
    if (!isObj(it) || typeof it.ref !== 'string' || !it.ref) {
      errs.push(tx('Invalid template item'));
      continue;
    }
    const name = tx('Item {ref}', { ref: it.ref });
    if (seen.has(it.ref)) errs.push(tx('{name}: duplicate ref', { name }));
    seen.add(it.ref);
    const de = validateDesign(it.design);
    if (de.length) errs.push(`${name}: ${de[0]}`);
    if (!isInt(it.quantity, 1, 99)) errs.push(tx('{name}: quantity must be 1 to 99', { name }));
    if (![0, 90, 180, 270].includes(it.rotationY as number))
      errs.push(tx('{name}: rotation must be a quarter turn', { name }));
    if (
      it.angle !== undefined &&
      !(Number.isInteger(it.angle) && (it.angle as number) >= 1 && (it.angle as number) <= 89)
    )
      errs.push(tx('{name}: angle must be whole degrees from 1 to 89', { name }));
    const o = it.offset;
    if (!isObj(o) || !isInt(o.x) || !isInt(o.y, 0) || !isInt(o.z))
      errs.push(tx('{name}: offset must be whole mm (height ≥ 0)', { name }));
    const pl = it.placement;
    if (
      pl !== undefined &&
      !(
        isObj(pl) &&
        (pl.kind === 'floor' ||
          (pl.kind === 'wall' && isInt(pl.height, 0)) ||
          (pl.kind === 'above' &&
            typeof pl.baseId === 'string' &&
            refs.has(pl.baseId) &&
            pl.baseId !== it.ref &&
            isInt(pl.gap, 0) &&
            isInt(pl.offsetX)))
      )
    )
      errs.push(tx('{name}: invalid placement', { name }));
    if (
      it.linkId !== undefined &&
      (typeof it.linkId !== 'string' || !it.linkId || it.linkId.length > 100)
    )
      errs.push(tx('{name}: invalid link', { name }));
    // Bindings need version 2; their shape and targets are checked on the project the template makes.
    if (it.bindings !== undefined && (!v2 || !Array.isArray(it.bindings)))
      errs.push(tx('{name}: bindings need template schemaVersion {v}', { name, v: VARS_SINCE }));
    // Zones need version 3 (ADR-205); their values are checked on the project the template makes.
    if (it.zones !== undefined && (!v3 || !isObj(it.zones)))
      errs.push(
        tx('{name}: clearance zones need template schemaVersion {v}', {
          name,
          v: RUN_EXTRAS_SINCE,
        }),
      );
    // Locks, own template values and back cut-outs (ADR-324): version 6; the project checks the rest of their shape.
    const bad =
      LOCK_FLAGS.some((k) => it[k] !== undefined && (!v6 || it[k] !== true)) ||
      (it.sizeLocks !== undefined && (!v6 || !Array.isArray(it.sizeLocks))) ||
      (it.backCuts !== undefined && (!v6 || !t.room || !Array.isArray(it.backCuts))) ||
      (it.templateRef !== undefined &&
        (!isObj(it.templateRef) ||
          !isObj(it.templateRef.overrides) ||
          (!v6 && Object.keys(it.templateRef.overrides).length > 0))) ||
      (it.libraryId !== undefined && typeof it.libraryId !== 'string');
    if (bad)
      errs.push(
        tx('{name}: locks, own values or back cut-outs need template schemaVersion {v}', {
          name,
          v: EXTRAS_6_SINCE,
        }),
      );
    // A definition list link (ADR-307): version 4, to a list of the template; values are checked on the project.
    if (it.list !== undefined && (!v4 || !isObj(it.list) || !listIds.has(it.list.id as string)))
      errs.push(
        tx('{name}: definition list links need template schemaVersion {v}', {
          name,
          v: LISTS_SINCE_T,
        }),
      );
  }
  if (t.definitionLists !== undefined && (!v4 || !Array.isArray(t.definitionLists)))
    errs.push(tx('Definition lists need template schemaVersion {v}', { v: LISTS_SINCE_T }));
  if (t.variables !== undefined && (!v2 || !Array.isArray(t.variables)))
    errs.push(tx('Variables need template schemaVersion {v}', { v: VARS_SINCE }));
  if (t.connections !== undefined) {
    const pairs = new Set<string>();
    if (!v2 || !Array.isArray(t.connections))
      errs.push(tx('Connections need template schemaVersion {v}', { v: VARS_SINCE }));
    else
      for (const c of t.connections) {
        const kind = isObj(c) ? c.kind : undefined;
        // Kinds and wall connections need version 3 (ADR-207).
        if ((kind !== undefined || (isObj(c) && c.wall !== undefined)) && !v3) {
          errs.push(
            tx('Connection kinds need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }),
          );
          continue;
        }
        const wall = kind === 'wall';
        const ids = isObj(c) && Array.isArray(c.itemIds) ? (c.itemIds as unknown[]) : null;
        const key =
          ids &&
          ids.length === 2 &&
          ids.every((x) => typeof x === 'string' && refs.has(x)) &&
          (!wall || ids[0] === ids[1])
            ? wall
              ? `wall:${ids[0] as string}:${String(c.wall)}`
              : [...(ids as string[])].sort().join('|')
            : '';
        if (
          !key ||
          (kind !== undefined && !['side', 'corner', 'stacked', 'wall'].includes(kind as string)) ||
          (wall ? !isInt(c.wall, 0, 999) : c.wall !== undefined) ||
          (!wall && ids![0] === ids![1]) ||
          pairs.has(key)
        ) {
          errs.push(tx('Invalid template connection'));
          continue;
        }
        pairs.add(key);
      }
  }
  // Run handles and sinks (ADR-204): version 3, every ref a template item; their shape is checked on the project.
  const allRefs = (v: unknown) =>
    Array.isArray(v) && v.every((x) => typeof x === 'string' && refs.has(x));
  if (t.runHandles !== undefined) {
    if (!v3 || !Array.isArray(t.runHandles))
      errs.push(tx('Run handles need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }));
    else
      for (const rh of t.runHandles)
        if (
          !isObj(rh) ||
          !allRefs(rh.from) ||
          !(rh.from as string[]).length ||
          (rh.own !== undefined && !allRefs(rh.own)) ||
          !isObj(rh.handle)
        )
          errs.push(tx('Invalid template run handle'));
  }
  if (t.sinks !== undefined) {
    if (!v3 || !Array.isArray(t.sinks))
      errs.push(tx('Sinks need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }));
    else
      for (const sk of t.sinks)
        if (!isObj(sk) || typeof sk.baseId !== 'string' || !refs.has(sk.baseId))
          errs.push(tx('Invalid template sink'));
  }
  // Run requests (ADR-209): version 3, every piece a template item; their shape is checked on the project.
  if (t.runRequests !== undefined) {
    if (!v3 || !Array.isArray(t.runRequests))
      errs.push(tx('Run requests need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }));
    else
      for (const r of t.runRequests)
        if (!isObj(r) || !allRefs(r.from) || !(r.from as string[]).length)
          errs.push(tx('Invalid template run request'));
  }
  if (t.models !== undefined) {
    if (!v3 || !Array.isArray(t.models))
      errs.push(tx('3D models need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }));
    else {
      const seen = new Set<string>();
      for (const m of t.models) {
        const size = isObj(m) ? m.size : null;
        const o = isObj(m) ? m.offset : null;
        const pl = isObj(m) ? m.placement : undefined;
        if (
          !isObj(m) ||
          typeof m.ref !== 'string' ||
          !m.ref ||
          seen.has(m.ref) ||
          refs.has(m.ref) ||
          typeof m.modelId !== 'string' ||
          !m.modelId ||
          typeof m.name !== 'string' ||
          m.name.length > 200 ||
          !isObj(size) ||
          !['w', 'h', 'd'].every((k) => isInt(size[k], 1)) ||
          !isObj(o) ||
          !isInt(o.x) ||
          !isInt(o.y, 0) ||
          !isInt(o.z) ||
          ![0, 90, 180, 270].includes(m.rotationY as number) ||
          (m.front !== undefined && !((m.front as string) in FRONT_TURN)) ||
          (pl !== undefined &&
            (!validModelPlacement(pl) ||
              (isObj(pl) && pl.kind === 'above' && !refs.has(pl.baseId as string))))
        ) {
          errs.push(tx('Invalid template 3D model'));
          continue;
        }
        seen.add(m.ref);
      }
    }
  }
  // The project's own seller items (ADR-210): version 3; each item is checked on the project the template makes.
  if (t.sellerItems !== undefined && (!v3 || !Array.isArray(t.sellerItems)))
    errs.push(tx('Seller items need template schemaVersion {v}', { v: RUN_EXTRAS_SINCE }));
  // Hobs, common tops and bottoms, shared sides and worktop joints (ADR-323): version 5, every piece a template item;
  // the rest of their shape is checked on the project the template makes.
  if (t.hobs !== undefined) {
    if (!v5 || !Array.isArray(t.hobs))
      errs.push(tx('Hobs need template schemaVersion {v}', { v: JOINED_SINCE }));
    else
      for (const hb of t.hobs)
        if (!isObj(hb) || typeof hb.baseId !== 'string' || !refs.has(hb.baseId))
          errs.push(tx('Invalid template hob'));
  }
  const joinsItems = (c: unknown) =>
    isObj(c) && allRefs(c.itemIds) && (c.itemIds as string[]).length >= 2;
  if (t.common !== undefined) {
    if (!v5 || !Array.isArray(t.common))
      errs.push(tx('Common tops and bottoms need template schemaVersion {v}', { v: JOINED_SINCE }));
    else if (!t.common.every(joinsItems)) errs.push(tx('Invalid template common top or bottom'));
  }
  if (t.sharedSides !== undefined) {
    if (!v5 || !Array.isArray(t.sharedSides))
      errs.push(tx('Shared sides need template schemaVersion {v}', { v: JOINED_SINCE }));
    else if (!t.sharedSides.every(joinsItems)) errs.push(tx('Invalid template shared sides'));
  }
  if (t.worktopJoints !== undefined) {
    const same = new Map([...refs].map((r) => [r, r]));
    const overItems = (k: unknown) => typeof k === 'string' && remapRunKey(k, same) !== null;
    if (!v5 || !Array.isArray(t.worktopJoints))
      errs.push(tx('Worktop joints need template schemaVersion {v}', { v: JOINED_SINCE }));
    else if (!t.worktopJoints.every((j) => isObj(j) && overItems(j.a) && overItems(j.b)))
      errs.push(tx('Invalid template worktop joint'));
  }
  // Worktop edges, groups and run-part products (ADR-324): version 6, every piece a template item.
  const sameRefs = new Map([...refs].map((r) => [r, r]));
  const ownKey = (k: unknown) => typeof k === 'string' && remapRunKey(k, sameRefs) !== null;
  if (t.worktopEdges !== undefined) {
    if (!v6 || !Array.isArray(t.worktopEdges))
      errs.push(tx('Worktop edges need template schemaVersion {v}', { v: EXTRAS_6_SINCE }));
    else if (!t.worktopEdges.every((e) => isObj(e) && ownKey(e.key)))
      errs.push(tx('Invalid template worktop edge'));
  }
  if (t.groups !== undefined) {
    if (!v6 || !Array.isArray(t.groups))
      errs.push(tx('Groups need template schemaVersion {v}', { v: EXTRAS_6_SINCE }));
    else if (!t.groups.every(joinsItems)) errs.push(tx('Invalid template group'));
  }
  if (t.runProducts !== undefined) {
    if (!v6 || !isObj(t.runProducts))
      errs.push(tx('Run part products need template schemaVersion {v}', { v: EXTRAS_6_SINCE }));
    else if (!Object.keys(t.runProducts).every(ownKey))
      errs.push(tx('Invalid template run part product'));
  }
  // Project settings and the saw kerf (ADR-323): version 5; their values are checked on the project too.
  if (t.settings !== undefined && (!v5 || !isObj(t.settings)))
    errs.push(tx('Project settings need template schemaVersion {v}', { v: JOINED_SINCE }));
  if (t.cutting !== undefined && (!v5 || !isObj(t.cutting) || !isInt(t.cutting.kerf, 0)))
    errs.push(tx('The saw kerf needs template schemaVersion {v}', { v: JOINED_SINCE }));
  const rr = t.runRecipe;
  if (rr !== undefined) {
    const s = isObj(rr) ? rr.settings : null;
    if (
      !isObj(rr) ||
      !isObj(s) ||
      !isInt(s.scribe, 0, 200) ||
      typeof s.auto !== 'boolean' ||
      (rr.removed !== undefined &&
        !(Array.isArray(rr.removed) && rr.removed.every((k) => typeof k === 'string')))
    )
      errs.push(tx('Invalid run-part recipe'));
  }
  if (t.room !== undefined) errs.push(...validateRoom(t.room));
  if (!errs.length) {
    // The project it makes must be valid too; a failure there is a problem, never a crash.
    try {
      errs.push(...validateProject(projectFromTemplate(t as unknown as ProjectTemplate)));
    } catch (e) {
      errs.push(
        tx('The template cannot be used: {why}', {
          why: e instanceof Error ? e.message : String(e),
        }),
      );
    }
  }
  return errs;
}
