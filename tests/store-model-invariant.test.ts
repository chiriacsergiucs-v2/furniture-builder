// Characterization (MU-33, AUD-004): the models the store keeps next to the documents are the models built from
// them. After every action of the table below, `model` deep-equals `buildModel(design)`, `projectModel` deep-equals
// `buildProjectModel(project)`, and a piece loaded from the project (drilled into, or open in the piece editor)
// equals its project item. The table is written by hand: one valid call per action, made from the fixture's ids.
//
// `tests/store-undo-property.test.ts` draws its sequences from the same table (`ACTIONS`, `fixture`, `invariant`).
import { describe, expect, it } from 'vitest';
import type { Space } from '../src/core/types';
import { buildModel } from '../src/core/build';
import { productRoots, templates } from '../src/core/design';
import { makeItem, newProject, buildProjectModel, type Project } from '../src/core/project';
import { templateFromProject } from '../src/core/projectTemplate';
import { builtInStyles } from '../src/core/styles';
import { actionSpecs, CATALOG, EXCLUDED } from '../src/store/assistantActions';
import { positional } from '../src/core/assistant';
import { useDesign } from '../src/store/designStore';

export type Mode = 'piece' | 'project' | 'drill' | 'editing';
const P: Mode = 'piece';
const J: Mode = 'project';
const D: Mode = 'drill';
const E: Mode = 'editing';
/** Actions on the open piece: a single piece, a piece drilled into from the project, or the piece editor. */
const PIECE: Mode[] = [P, D, E];
/** Actions on the open project (with or without a piece drilled into). */
const PROJ: Mode[] = [J, D];
const ALL: Mode[] = [P, J, D, E];

const st = () => useDesign.getState();
const byTemplate = (id: string) => templates.find((t) => t.id === id)!.create();

export interface Ctx {
  s: ReturnType<typeof st>;
  /** Project pieces: a chest, a bookcase, two base units, a wall cabinet (empty strings in piece mode). */
  a: string;
  b: string;
  d: string;
  e: string;
  w: string;
  /** The root space of the open piece, when it has one, and its first space that is not divided. */
  space: string;
  leaf: string;
  /** A generated part of the open piece, and (a loose-panels piece) its first loose panel. */
  part: string;
  panel: string;
  /** A unique number per call, for names. */
  k: number;
  /** A first variable, variable set, definition list, group, material of the open document. */
  varId: string;
  setId: string;
  listId: string;
  groupId: string;
}

type Args = Record<string, unknown> | null;
export interface Row {
  name: string;
  modes: Mode[];
  /** Table rows that run first, so the call has something to act on. */
  pre?: string[];
  /** The template of the piece in piece mode (default: a sideboard); the other modes use a chest. */
  tpl?: string;
  /** Fixture steps that are not table rows (a selection), run after `pre` and before the call. */
  setup?: (c: Ctx) => void;
  /** The assistant-catalogue call: its arguments by name, or null when the fixture has nothing for it. */
  args?: (c: Ctx) => Args;
  /** A direct store call, for the actions the assistant may not call. */
  call?: (c: Ctx) => void;
}

const firstLeaf = (sp: Space): string =>
  sp.kind === 'split' && sp.children.length ? firstLeaf(sp.children[0]) : sp.id;

let counter = 0;
export function ctx(): Ctx {
  const s = st();
  const items = s.project?.items ?? [];
  const at = (i: number) => items[i]?.id ?? '';
  const root = productRoots(s.design.product)[0]?.root;
  return {
    s,
    a: at(0),
    b: at(1),
    d: at(2),
    e: at(3),
    w: at(4),
    space: root?.id ?? '',
    leaf: root ? firstLeaf(root) : '',
    part: s.model.panels[0]?.id ?? 'none',
    panel: s.design.product.kind === 'panels' ? s.design.product.params.panels[0].id : 'none',
    k: ++counter,
    varId: (s.project?.variables ?? s.design.variables ?? [])[0]?.id ?? 'none',
    setId: s.project?.variableSets?.[0]?.id ?? 'none',
    listId: s.project?.definitionLists?.[0]?.id ?? 'none',
    groupId: s.project?.groups?.[0]?.id ?? 'none',
  };
}

// A board as the editor writes it: a copy of one a template carries (its sheet size included), with another id.
const board = (id: string) => ({ ...byTemplate('chest').materials[0], id, name: `Board ${id}` });
const hp = (id: string) => ({ seller: 'test', id, name: `Product ${id}`, per: 2 });
const KEYS = ['width', 'height', 'depth'] as const;

/** Make a project of template pieces the way tests/assistant.test.ts `twoPieces` does, with two base units in a row. */
export function fixtureProject(): Project {
  let p = newProject();
  for (const id of ['chest', 'bookcase', 'base-door', 'base-door', 'wall-cabinet'])
    p = { ...p, items: [...p.items, makeItem(p, byTemplate(id))] };
  return p;
}

/** The project as it was when the piece editor opened (see `invariant`). */
let editBase: Project | null = null;

export function fixture(mode: Mode, tpl = 'sideboard'): void {
  st().load(byTemplate(mode === 'piece' ? tpl : 'chest'));
  if (mode === 'piece') return;
  st().openProject(fixtureProject());
  const a = st().project!.items[0].id;
  if (mode === 'drill') st().selectItem(a);
  if (mode === 'editing') {
    st().editItem(a);
    editBase = st().project;
  }
}

// ---- The table ---------------------------------------------------------------------------------------------------
/** A catalogue action: arguments by name, as the assistant sends them. */
const cat = (
  name: string,
  modes: Mode[],
  args: (c: Ctx) => Args,
  pre?: string[],
  setup?: Row['setup'],
): Row => ({ name, modes, args, pre, setup });
const pair = (c: Ctx) => st().selectItems([c.d, c.e]);
/** An action outside the catalogue, or one that needs a call the catalogue does not make. */
const dir = (
  name: string,
  modes: Mode[],
  call: (c: Ctx) => void,
  pre?: string[],
  setup?: Row['setup'],
): Row => ({ name, modes, call, pre, setup });

const groupAll = ['selectAll', 'groupSelection'];

export const ACTIONS: Row[] = [
  // ---- The open piece
  cat('rename', PIECE, (c) => ({ name: `Piece ${c.k}` })),
  cat('setKerf', [P, D, E, J], (c) => ({ kerf: 2 + (c.k % 3) })),
  cat('updateParams', PIECE, (c) => ({
    kind: c.s.design.product.kind,
    patch: { width: 700 + (c.k % 5) * 10 },
  })),
  cat('updateCabinet', PIECE, (c) => ({ patch: { width: 640 + (c.k % 5) * 10 } })),
  // These act on one kind of piece, so the piece-mode fixture is of that kind (`tpl`); no template is a panel or a frame.
  { ...cat('updateDesk', [P], () => ({ patch: { width: 1200 } })), tpl: 'desk-pedestal' },
  { ...cat('updateCorner', [P], () => ({ patch: { width: 900 } })), tpl: 'corner-l' },
  { ...cat('updatePanelSet', [P], () => ({ patch: { note: 'n' } })), tpl: 'panels' },
  cat('updatePanel', [P], () => ({ patch: { width: 900 } })),
  cat('updateFrame', [P], () => ({ patch: { width: 900 } })),
  {
    ...cat('setLoosePanelBoard', [P], (c) => ({ panelId: c.panel, board: board('pal18oak') })),
    tpl: 'panels',
  },
  cat('setPartMaterial', PIECE, (c) => ({ panelId: c.part, materialId: 'pal18oak' })),
  cat(
    'clearPartBoard',
    PIECE,
    (c) => ({ id: null, panelId: c.part }),
    undefined,
    (c) => void c.s.setPartMaterial(c.part, 'pal18oak'),
  ),
  cat('resizePiece', PIECE, (c) => ({ key: KEYS[c.k % 3], value: 600 + (c.k % 7) * 20 })),
  cat('updateMeta', PIECE, (c) => ({ patch: { catalog: { notes: `n${c.k}` } } })),
  cat('updateSpace', PIECE, (c) =>
    c.space ? { id: c.space, patch: { kind: 'shelves', count: 1 + (c.k % 3) } } : null,
  ),
  cat('select', PIECE, (c) => ({ id: c.leaf || null })),
  cat(
    'stepCount',
    PIECE,
    () => ({ key: 'shelves', delta: 1 }),
    undefined,
    (c) => st().select(c.leaf || null),
  ),
  cat('updateMaterial', PIECE, (c) => ({ id: 'pal18', patch: { color: `#10${c.k % 90}00` } })),
  cat('addMaterial', PIECE, (c) => ({ board: board(`m${c.k}`) })),
  cat('removeMaterial', PIECE, (c) => ({ id: c.s.design.materials.at(-1)!.id }), ['addMaterial']),
  cat('setHardwareProduct', PIECE, (c) => ({ key: 'hinge', hp: hp(`h${c.k}`) })),
  cat('addSellerItem', PIECE, (c) => ({ item: { ...hp(`s${c.k % 3}`), quantity: 1 } })),
  cat('setSellerItemQuantity', PIECE, (c) => ({ index: 0, quantity: 2 + (c.k % 3) }), [
    'addSellerItem',
  ]),
  cat('setProjectSellerItemQuantity', PROJ, (c) => ({
    seller: 'test',
    itemId: 'none',
    quantity: 1 + (c.k % 3),
  })),
  cat('setRunProduct', PROJ, (c) => ({ key: 'worktop', hp: hp(`r${c.k}`) })),
  cat('addDesignVariable', PIECE, (c) => ({ name: `dv${c.k}`, expr: '100' })),
  cat('updateDesignVariable', PIECE, (c) => ({ id: c.varId, patch: { expr: `${100 + c.k}` } }), [
    'addDesignVariable',
  ]),
  cat('deleteDesignVariable', PIECE, (c) => ({ id: c.varId }), ['addDesignVariable']),
  cat('bindDesignTarget', PIECE, (c) => ({ target: 'width', expr: c.k % 2 ? '700' : null }), [
    'addDesignVariable',
  ]),
  cat('setAssembly', PIECE, (c) => ({ itemId: null, edit: null, name: `step${c.k}` })),

  // ---- Project pieces and the selection
  cat('selectItem', PROJ, (c) => ({ id: c.b })),
  cat('selectItems', PROJ, (c) => ({ ids: [c.a, c.b] })),
  cat('toggleItem', PROJ, (c) => ({ id: c.b })),
  cat('selectAll', PROJ, () => ({})),
  cat('addTemplatePiece', PROJ, (c) => ({ template: 'chest', x: 100 * (c.k % 20), z: 50 })),
  cat('removeItem', PROJ, (c) => ({ id: c.w })),
  cat('duplicateItem', PROJ, (c) => ({ id: c.a })),
  cat('addLinkedCopy', PROJ, (c) => ({ id: c.a })),
  cat('linkIdentical', PROJ, (c) => ({ id: c.d })),
  cat('mergeItems', PROJ, (c) => ({ a: c.d, b: c.e })),
  cat('updateItem', PROJ, (c) => ({
    id: c.a,
    patch: { quantity: 1 + (c.k % 3) },
  })),
  cat('resizeItem', PROJ, (c) => ({ id: c.a, key: KEYS[c.k % 3], value: 600 + (c.k % 7) * 20 })),
  cat(
    'resizeGroup',
    PROJ,
    (c) => ({ groupId: c.groupId, key: 'width', value: 1500, split: 'equal' }),
    [...groupAll],
  ),
  cat('setItemHeight', PROJ, (c) => ({ id: c.w, height: 1400 + (c.k % 5) * 10 })),
  cat('moveItemBy', PROJ, (c) => ({ id: c.b, dx: 100, dz: 0 })),
  cat('moveItemTo', PROJ, (c) => ({ id: c.b, action: 'wall' })),
  cat('setGap', PROJ, (c) => ({ id: c.e, gap: 10 + (c.k % 5), moveRight: true })),
  cat('turnItem', PROJ, (c) => ({ id: c.a, dir: '1' })),
  cat('turnModel', PROJ, () => ({ id: 'none', dir: '1' })),
  cat('setRotation', PROJ, (c) => ({ id: c.a, deg: 15 * (c.k % 6) })),
  cat('mirrorItem', PROJ, (c) => ({ id: c.a })),
  cat('mirrorRun', PROJ, (c) => ({ id: c.d })),
  cat('setLocked', PROJ, (c) => ({ id: c.a, on: true })),
  cat('setSizeLocked', PROJ, (c) => ({ id: c.a, on: true })),
  cat('setTurnLocked', PROJ, (c) => ({ id: c.a, on: true })),
  cat('setAxisLocked', PROJ, (c) => ({ id: c.a, axis: 'width', on: true })),
  cat('setBoardsLocked', PROJ, (c) => ({ id: c.a, on: true })),
  cat('setConstructionLocked', PROJ, (c) => ({ id: c.a, on: true })),
  cat('keepTemplate', PROJ, (c) => ({ id: c.a, revision: 1 })),
  cat('setAgainstWall', PROJ, (c) => ({ id: c.a, on: true })),
  cat('setLinkAll', PROJ, (c) => ({ on: !!(c.k % 2) })),
  cat('moveSelectionBy', PROJ, () => ({ dx: 50, dz: 20 }), ['selectAll']),
  cat('turnSelectionBy', PROJ, () => ({ dir: '1' }), ['selectAll']),
  cat('mirrorSelection', PROJ, () => ({}), ['selectAll']),
  cat('deleteSelection', PROJ, () => ({}), ['selectItems']),
  cat('duplicateSelection', PROJ, () => ({}), ['selectItems']),
  cat('alignSelection', PROJ, (c) => ({ how: c.k % 2 ? 'top' : 'left' }), ['selectAll']),
  cat(
    'distributeSelection',
    PROJ,
    () => ({}),
    undefined,
    (c) => {
      st().moveItemBy(c.b, 300, 0);
      st().selectItems([c.a, c.b, c.d]);
    },
  ),
  cat('groupSelection', PROJ, () => ({}), ['selectItems']),
  cat('ungroup', PROJ, (c) => ({ groupId: c.groupId }), groupAll),
  cat('renameGroup', PROJ, (c) => ({ groupId: c.groupId, name: `G${c.k}` }), groupAll),
  cat('setCommon', PROJ, () => ({ kind: 'top', on: true }), undefined, pair),
  cat('setShared', PROJ, () => ({ on: true }), undefined, pair),
  cat('setConnected', PROJ, () => ({ on: true }), undefined, pair),

  // ---- Materials and styles
  cat('applyMaterial', ALL, (c) => ({
    id: c.s.project ? c.a : null,
    roles: ['front'],
    board: board('pal18'),
    scope: 'item',
    panelId: undefined,
    band: null,
    force: !!(c.k % 2),
  })),
  cat('applyFinish', PROJ, (c) => ({
    id: c.a,
    role: 'front',
    board: board('pal18oak'),
    scope: c.k % 2 ? 'piece' : 'project',
  })),
  cat('applyStyle', PROJ, (c) => ({
    id: c.a,
    style: builtInStyles()[c.k % builtInStyles().length],
    scope: 'piece',
  })),

  // ---- Project settings, variables, runs and the room
  cat('setProjectSetting', PROJ, (c) => ({ key: 'plinthHeight', value: 100 + (c.k % 3) * 10 })),
  cat('followProject', PROJ, (c) => ({ id: c.a, key: 'plinthHeight' }), ['setProjectSetting']),
  cat('addVariable', PROJ, (c) => ({ name: `pv${c.k}`, expr: '50' })),
  cat('updateVariable', PROJ, (c) => ({ id: c.varId, patch: { expr: `${60 + c.k}` } }), [
    'addVariable',
  ]),
  cat('deleteVariable', PROJ, (c) => ({ id: c.varId }), ['addVariable']),
  cat('bindTarget', PROJ, (c) => ({ itemId: c.a, target: 'width', expr: 'pv1' }), ['addVariable']),
  cat('addVariableSet', PROJ, () => ({})),
  cat('updateVariableSet', PROJ, (c) => ({ id: c.setId, patch: { name: `S${c.k}` } }), [
    'addVariableSet',
  ]),
  cat('removeVariableSet', PROJ, (c) => ({ id: c.setId }), ['addVariableSet']),
  cat('addDefinitionList', PROJ, () => ({})),
  cat('renameDefinitionList', PROJ, (c) => ({ id: c.listId, name: `DL${c.k}` }), [
    'addDefinitionList',
  ]),
  cat(
    'setDefinitionListValue',
    PROJ,
    (c) => ({ listId: c.listId, variableId: c.varId, expr: '70' }),
    ['addVariable', 'addDefinitionList'],
  ),
  cat(
    'setDefinitionListSetting',
    PROJ,
    (c) => ({ listId: c.listId, key: 'plinthHeight', value: 90 }),
    ['addDefinitionList'],
  ),
  cat('removeDefinitionList', PROJ, (c) => ({ id: c.listId }), ['addDefinitionList']),
  cat('linkToList', PROJ, (c) => ({ itemId: c.a, listId: c.listId }), ['addDefinitionList']),
  cat('setListOverride', PROJ, (c) => ({ itemId: c.a, variableId: c.varId, expr: '55' }), [
    'addVariable',
    'addDefinitionList',
    'linkToList',
  ]),
  cat('suggestRunParts', PROJ, () => ({})),
  cat('removeRunPart', PROJ, (c) => ({ id: c.s.project?.runParts?.[0]?.id ?? 'none' }), [
    'suggestRunParts',
  ]),
  cat('setRunSettings', PROJ, (c) => ({ patch: { scribe: c.k % 4 } })),
  cat('setRunRequest', PROJ, (c) => ({
    request: { kind: 'worktop', from: [c.d, c.e], front: 20 + (c.k % 3) },
  })),
  cat('removeRunRequest', PROJ, (c) => ({ key: `worktop|${c.d},${c.e}` }), ['setRunRequest']),
  cat('setRunHandle', PROJ, (c) => ({
    handle: { id: 'rh1', from: [c.d, c.e], handle: { kind: 'bar' } },
  })),
  cat('removeRunHandle', PROJ, () => ({ id: 'rh1' }), ['setRunHandle']),
  cat('setSink', PROJ, (c) => ({ sink: { id: 'sk1', baseId: c.d, w: 400, d: 400 } })),
  cat('removeSink', PROJ, () => ({ id: 'sk1' }), ['setSink']),
  cat('setHob', PROJ, (c) => ({ hob: { id: 'hb1', baseId: c.e, w: 500, d: 400 } })),
  cat('removeHob', PROJ, () => ({ id: 'hb1' }), ['setHob']),
  cat('setWorktopJoint', PROJ, () => ({
    joint: { id: 'j1', a: 'worktop|x', b: 'worktop|y', kind: 'mitre' },
  })),
  cat(
    'setWorktopEdge',
    PROJ,
    (c) => ({ edge: { key: `worktop|${c.d},${c.e}`, kind: 'rounded', size: 10 } }),
    ['setRunRequest'],
  ),
  cat(
    'bindRequest',
    PROJ,
    (c) => ({
      request: { kind: 'worktop', from: [c.d, c.e], front: 20 },
      target: 'front',
      expr: 'pv1',
    }),
    ['addVariable', 'setRunRequest'],
  ),
  cat('setRoom', PROJ, (c) => ({
    room:
      c.k % 3
        ? {
            height: 2500,
            outline: [
              [0, 0],
              [5000, 0],
              [5000, 4000],
              [0, 4000],
            ],
            features: [],
          }
        : null,
  })),

  // ---- Excluded from the assistant: the paths that commit a whole document, called by hand
  dir('updateProject', PROJ, (c) => void c.s.updateProject((p) => ({ ...p, name: `P${c.k}` }))),
  dir('addPiece', PROJ, (c) => c.s.addPiece(byTemplate('chest'))),
  dir('addPieceAt', PROJ, (c) =>
    c.s.addPieceAt(byTemplate('bookcase'), 200 * (c.k % 10), 300, undefined, !!(c.k % 2)),
  ),
  dir(
    'insertTemplate',
    PROJ,
    (c) => void c.s.insertTemplate(templateFromProject(fixtureProject(), 'T')),
  ),
  dir('replaceItem', PROJ, (c) => void c.s.replaceItem(c.a, byTemplate('wardrobe'))),
  dir('linkTemplate', PROJ, (c) =>
    c.s.linkTemplate(c.a, { family: 'f', variant: 'v', revision: 1 } as never),
  ),
  dir('fillRoom', PROJ, (c) => void c.s.fillRoom({ ...fixtureProject(), name: 'mix' }), [
    'setRoom',
  ]),
  dir('editItem', [J], (c) => {
    c.s.editItem(c.b);
    editBase = st().project;
  }),
  dir('backToProject', [E], (c) => c.s.backToProject(), ['rename']),
  dir(
    'dropItemAt',
    PROJ,
    (c) => void c.s.dropItemAt(c.b, { x: 0, z: 0 }, { x: 150, z: 90 }, !!(c.k % 2)),
  ),
  dir('dropModel', PROJ, (c) => c.s.dropModel('none', 100, 100, true)),
  dir('placeAt', PROJ, (c) => c.s.placeAt(400, 400), ['addPiece']),
  dir('stopPlacing', PROJ, (c) => c.s.stopPlacing(), ['addPiece']),
  dir('replaceDesign', [P], (c) => void c.s.replaceDesign(byTemplate('bookcase'))),
  dir('restoreProjectTo', PROJ, (c) => c.s.restoreProjectTo({ ...fixtureProject(), name: 'old' })),
  dir('unlockKit', PIECE, (c) => c.s.unlockKit()),
  dir('setOwnedParts', PROJ, (c) => void c.s.setOwnedParts('row-key', 1 + (c.k % 3))),
  dir('transact', PROJ, (c) =>
    c.s.transact('Two steps', () => {
      st().moveItemBy(c.b, 50, 0);
      st().rename?.(`T${c.k}`);
    }),
  ),
  dir('takeSessionBase', PROJ, (c) => void c.s.takeSessionBase()),

  // ---- Excluded: screen, view and gesture state (no document is written, the models must still agree)
  dir('tapPiece', PIECE, (c) => c.s.tapPiece(100, 100, !!(c.k % 2))),
  dir('tapItem', PROJ, (c) => c.s.tapItem(c.a, { x: 100, y: 100, z: 100 })),
  dir('setLit', ALL, (c) => c.s.setLit(['x'])),
  dir('setHighlight', ALL, (c) => c.s.setHighlight(c.k % 2 ? ['x'] : [])),
  dir('setShowFronts', ALL, (c) => c.s.setShowFronts(!!(c.k % 2))),
  dir('setExploded', ALL, (c) => c.s.setExploded(true)),
  dir('setTab', ALL, (c) => c.s.setTab('cuts' as never)),
  dir('toggleTab', ALL, (c) => c.s.toggleTab('cuts' as never)),
  dir('setMultiSelect', PROJ, (c) => c.s.setMultiSelect(true)),
  dir('startDrawRoom', PROJ, (c) => c.s.startDrawRoom()),
  dir('addRoomCorner', PROJ, (c) => c.s.addRoomCorner(100, 100), ['startDrawRoom']),
  dir(
    'finishDrawRoom',
    PROJ,
    (c) => void c.s.finishDrawRoom(),
    ['startDrawRoom'],
    (c) => {
      for (const [x, z] of [
        [0, 0],
        [3000, 0],
        [3000, 2000],
        [0, 2000],
      ])
        c.s.addRoomCorner(x, z);
    },
  ),
  dir('cancelDrawRoom', PROJ, (c) => c.s.cancelDrawRoom(), ['startDrawRoom']),
  dir('selectRoomWall', PROJ, (c) => c.s.selectRoomWall(0), ['setRoom']),
  dir('editRoomWall', PROJ, (c) => void c.s.editRoomWall('move', 0, 100), ['setRoom']),
  dir(
    'setRoomFromWalls',
    PROJ,
    (c) =>
      void c.s.setRoomFromWalls([
        { length: 3000, turn: 'right' },
        { length: 2000, turn: 'right' },
        { length: 3000, turn: 'right' },
        { length: 2000, turn: 'right' },
      ]),
  ),
  dir('startScalePlan', PROJ, (c) => c.s.startScalePlan()),
  dir('addScalePoint', PROJ, (c) => c.s.addScalePoint([10, 10]), ['startScalePlan']),
  dir('cancelScalePlan', PROJ, (c) => c.s.cancelScalePlan(), ['startScalePlan']),
];

/**
 * Store actions with no row in `ACTIONS`, each with its reason. Every name is a function-valued key of the store.
 */
export const SKIPPED: Record<string, string> = {
  // Set the fixture up; the invariant is checked after they run, in `fixture` below.
  load: 'opens a document; `fixture` calls it and the invariant is checked right after',
  openProject: 'opens a project; `fixture` calls it and the invariant is checked right after',
  // The history actions are checked after every step of tests/store-undo-property.test.ts.
  undo: 'history; checked after each step of the undo test',
  redo: 'history; checked after each step of the undo test',
  undoProject: 'history; checked after each step of the undo test',
  redoProject: 'history; checked after each step of the undo test',
  jumpProject: 'history; calls undoProject or redoProject, checked in the undo test',
  // Template mode swaps the whole store content for a library template and needs a saved LocalTemplate.
  editTemplateVariant: 'enters template mode with a saved LocalTemplate; the fixture has none',
  finishTemplateEdit: 'leaves template mode; the fixture is never in it',
};

/**
 * Rows whose call changes nothing in any of their modes, each with why. The "rows act" test below fails for any other
 * row that changes no state, so the table cannot fill up with calls that do nothing.
 */
export const NO_EFFECT: Record<string, string> = {
  updatePanel: 'no built-in template is a loose panel, so the fixture has no piece of this kind',
  updateFrame: 'no built-in template is a frame, so the fixture has no piece of this kind',
  setProjectSellerItemQuantity:
    'the fixture project has no seller item and no store action adds one',
  turnModel: 'the fixture project has no 3D model (a model comes from an imported file)',
  dropModel: 'the fixture project has no 3D model (a model comes from an imported file)',
  takeSessionBase:
    'changes state only after the opened project changed; the fixture is just opened',
  addScalePoint: 'needs a plan picture to scale; the fixture room has none',
};

/** The invariant of the unit; the label goes into the failure message. */
export function invariant(label: string): void {
  const s = st();
  expect(s.model, `${label}: model equals buildModel(design)`).toEqual(buildModel(s.design));
  if (s.project) {
    if (s.editingItemId) {
      // NARROWED (AUD-004, found by this test): while the piece editor is open, an edit rewrites the project's copy
      // of the piece (`project`) but not `projectModel`, which stays the model of the project as it was when the
      // editor opened until `backToProject`. The full property holds in every other state.
      expect(
        s.projectModel,
        `${label}: while editing, projectModel is the model of the project as the editor opened`,
      ).toEqual(buildProjectModel(editBase!));
    } else {
      expect(s.projectModel, `${label}: projectModel equals buildProjectModel(project)`).toEqual(
        buildProjectModel(s.project),
      );
    }
    const open = s.editingItemId ?? s.drillItemId;
    if (open) {
      const item = s.project.items.find((i) => i.id === open);
      expect(item, `${label}: the open piece is still in the project`).toBeDefined();
      expect(s.design, `${label}: the open piece equals its project item`).toEqual(item!.design);
    }
  } else {
    expect(s.projectModel, `${label}: no project, no projectModel`).toBeNull();
  }
}

/** Run one row (its `pre` rows first), checking the invariant after each step. */
export function runRow(row: Row, label: string): void {
  for (const name of row.pre ?? []) {
    const pre = ACTIONS.find((r) => r.name === name)!;
    runRow({ ...pre, pre: undefined }, `${label} / pre ${name}`);
  }
  const c0 = ctx();
  row.setup?.(c0);
  const c = ctx();
  if (row.call) row.call(c);
  else {
    const args = row.args!(c);
    if (!args) return;
    const entry = CATALOG[row.name];
    const spec = actionSpecs().find((x) => x.name === row.name)!;
    if (entry.run) entry.run(c.s, args);
    else
      (st()[row.name as keyof typeof c.s] as (...a: unknown[]) => unknown)(
        ...positional(spec, args),
      );
  }
  invariant(label);
}

/** Function-valued keys of the store, listed the way tests/assistant.test.ts lists them. */
export const storeActions = (): string[] =>
  Object.entries(st())
    .filter(([, v]) => typeof v === 'function')
    .map(([k]) => k);

// The describe blocks run only in this file: the undo test imports the table above.
const own = expect.getState().testPath?.endsWith('store-model-invariant.test.ts');

// Imported by the undo test, the suite is not registered at all (no skipped tests there).
const suite = own ? describe : ((() => undefined) as unknown as typeof describe);

suite('the stored models equal the models built from their sources', () => {
  it('fixtures: the models agree right after load and openProject', () => {
    for (const mode of ALL) {
      fixture(mode);
      invariant(`fixture ${mode}`);
    }
  });

  it('completeness: every store action is in the table or in the skip list, with a reason', () => {
    const rows = new Set(ACTIONS.map((r) => r.name));
    expect(ACTIONS.length).toBe(rows.size); // no name twice
    const missing = storeActions().filter((k) => !rows.has(k) && !(k in SKIPPED));
    expect(missing).toEqual([]);
    // Nothing is in both, and nothing names an action the store does not have.
    const fns = new Set(storeActions());
    expect([...rows].filter((k) => k in SKIPPED)).toEqual([]);
    // `addTemplatePiece` is the one catalogue action with its own `run` and no store function of that name.
    expect(
      [...rows, ...Object.keys(SKIPPED)].filter((k) => !fns.has(k) && !CATALOG[k]?.run),
    ).toEqual([]);
    // Every catalogue action (assistantActions.ts) and every excluded name has a row or a skip line.
    for (const k of [...Object.keys(CATALOG), ...Object.keys(EXCLUDED)])
      expect(rows.has(k) || k in SKIPPED, `${k} has a row or a skip line`).toBe(true);
    for (const [k, why] of Object.entries(SKIPPED)) expect(why.length, k).toBeGreaterThan(10);
    // `args` rows are catalogue actions; `call` rows are not.
    for (const r of ACTIONS) expect(r.name in CATALOG, `${r.name}: catalogue row`).toBe(!!r.args);
  });

  it('rows act: each row changes some state in some mode, or is listed in NO_EFFECT with a reason', () => {
    const idle: string[] = [];
    for (const row of ACTIONS) {
      let changed = false;
      for (const mode of row.modes) {
        fixture(mode, row.tpl);
        for (const name of row.pre ?? [])
          runRow({ ...ACTIONS.find((r) => r.name === name)!, pre: undefined }, `${row.name} pre`);
        const before = st() as unknown as Record<string, unknown>;
        runRow({ ...row, pre: undefined }, `${row.name} in ${mode} mode`);
        const after = st() as unknown as Record<string, unknown>;
        if (
          Object.keys(before).some(
            (k) => typeof before[k] !== 'function' && !Object.is(before[k], after[k]),
          )
        )
          changed = true;
      }
      if (!changed) idle.push(row.name);
    }
    expect(idle.sort()).toEqual(Object.keys(NO_EFFECT).sort());
  });

  for (const row of ACTIONS)
    it(`${row.name}: model, projectModel and the open piece agree after it (${row.modes.join(', ')})`, () => {
      for (const mode of row.modes) {
        fixture(mode, row.tpl);
        runRow(row, `${row.name} in ${mode} mode`);
      }
    });
});
