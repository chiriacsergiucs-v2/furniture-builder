// MU-33 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, section "MU-33: Stored-model invariant and
// undo property tests"; AUD-004, AUD-003, RC-14, RC-11): the hand-made action table shared by
// tests/store-model-invariant.test.ts and tests/store-undo-property.test.ts. Written against the unchanged store;
// nothing under src/ changes.
//
// Each case names one `useDesign` action, the fixture it starts from and a function that makes a valid call for that
// fixture (the id of a piece, of a space, of a run part are read from the state at call time). A case may make a few
// calls first when its action needs state the fixture does not have (a run part before `removeRunPart`, a group
// before `ungroup`); the action named is always the last thing it calls. Cases never throw on a state they do not
// expect: the undo property test draws them in random order, so an id may be gone by then.
import { vi } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { catalogFamilies, insertVariant } from '@furniture-builder/core/catalog';
import { frame, panel } from '@furniture-builder/core/catalog/helpers';
import { shadowOf } from '@furniture-builder/core/catalog/local';
import { stepCount } from '@furniture-builder/core/counts';
import { defaultMaterials, productRoots, templates } from '@furniture-builder/core/design';
import { makeModelItem } from '@furniture-builder/core/model3d';
import { MOVE_TO_ACTIONS } from '@furniture-builder/core/moveTo';
import {
  buildProjectModel,
  makeItem,
  newProject,
  PROJECT_SCHEMA,
  requestKey,
  runPartKey,
  type Project,
  type RunRequest,
} from '@furniture-builder/core/project';
import { templateFromProject } from '@furniture-builder/core/projectTemplate';
import { builtInStyles } from '@furniture-builder/core/styles';
import type { Design, Material } from '@furniture-builder/core/types';
import { useDesign, type State } from '../../src/store/designStore';

export const st = (): State => useDesign.getState();

// ---- Determinism ------------------------------------------------------------------------------------------------

const NOW = new Date('2026-12-01T00:00:00.000Z');
let uuid = 0;
let rnd = 12345;

/**
 * Seeded `crypto.randomUUID` (behind `newId`), seeded `Math.random` and a fixed `Date`, as
 * tests/commit-project-golden.test.ts does. Call from `beforeAll`; `resetDeterminism` restarts the sequences.
 */
export function useDeterminism(): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(() => {
    uuid += 1;
    const hex = (0xb0000000 + uuid).toString(16);
    return `${hex}-0000-4000-8000-000000000000` as `${string}-${string}-${string}-${string}-${string}`;
  });
  vi.spyOn(Math, 'random').mockImplementation(() => {
    rnd = (rnd * 1664525 + 1013904223) % 4294967296;
    return rnd / 4294967296;
  });
}

function resetDeterminism(): void {
  uuid = 0;
  rnd = 12345;
  vi.setSystemTime(NOW);
}

export function dropDeterminism(): void {
  vi.useRealTimers();
  vi.restoreAllMocks();
}

// ---- Fixtures ---------------------------------------------------------------------------------------------------

/**
 * `piece`: a single saved piece is open (no project). `project`: the project fixture is open in the project view,
 * nothing selected. `drill`: as `project`, with piece `a` selected and loaded for edits from the project editor
 * (ADR-088). `editing`: as `project`, with piece `a` open in the piece editor (`editItem`).
 */
type Fixture = 'piece' | 'project' | 'drill' | 'editing';

/** Ids of the project fixture: four base units in a row (a, b, c, d) and a display-only 3D model (m). */
export const FX = { a: '', b: '', c: '', d: '', m: 'm1' };

const tpl = (id: string): Design => templates.find((x) => x.id === id)!.create();

/** Four base units side by side against the back wall of a 4000 × 3000 room, a fridge model and a plan picture. */
function fixtureProject(): Project {
  let p: Project = newProject('Invariant');
  for (let k = 0; k < 4; k++) p = { ...p, items: [...p.items, makeItem(p, tpl('base-door'))] };
  return {
    ...p,
    schemaVersion: PROJECT_SCHEMA,
    room: {
      height: 2500,
      outline: [
        [0, 0],
        [4000, 0],
        [4000, 3000],
        [0, 3000],
      ],
      features: [],
    },
    models: [
      makeModelItem('m1', { id: 'mdl-1', name: 'Fridge', size: { w: 600, h: 1800, d: 650 } }, 3200),
    ],
    planPicture: { id: 'img-plan', name: 'plan.jpg', a: [100, 50], b: [500, 50], length: 4000 },
  };
}

/** Clears the screen and gesture state no fixture action resets, then opens the fixture. */
export function setUp(fixture: Fixture, design?: () => Design): void {
  resetDeterminism();
  useDesign.setState({
    templateEdit: null,
    drawingRoom: null,
    scalingPlan: null,
    scaleSamePoint: false,
    roomWall: null,
    notice: null,
    linkAll: true,
    multiSelect: false,
    selectedItemIds: [],
    highlight: [],
    litPanelIds: null,
  });
  st().load(design ? design() : tpl('base-door'));
  if (fixture === 'piece') return;
  st().openProject(fixtureProject());
  const [a, b, c, d] = st().project!.items.map((i) => i.id);
  Object.assign(FX, { a, b, c, d });
  if (fixture === 'drill') st().selectItem(a);
  if (fixture === 'editing') st().editItem(a);
}

// ---- The invariant ----------------------------------------------------------------------------------------------

/**
 * What the stored state must hold after any action (AUD-004): `model` is `buildModel(design)`, `projectModel` is
 * `buildProjectModel(project)` (null without a project), and a piece open from the project (drilled into or in the
 * piece editor) is the project's own copy of it. Returns the parts that do not hold, so a case can pin an exception.
 */
export function invariantBreaks(): string[] {
  const s = st();
  const out: string[] = [];
  if (!same(s.model, buildModel(s.design))) out.push('model');
  if (s.project ? !same(s.projectModel, buildProjectModel(s.project)) : s.projectModel !== null)
    out.push('projectModel');
  const open = s.drillItemId ?? s.editingItemId;
  if (s.project && open) {
    const item = s.project.items.find((i) => i.id === open);
    if (!item || !same(item.design, s.design)) out.push('open piece');
  }
  return out;
}

/** Deep equality as `toEqual` judges it (undefined keys ignored), through JSON: the models hold only plain data. */
const same = (x: unknown, y: unknown): boolean => JSON.stringify(x) === JSON.stringify(y);

// ---- The action table -------------------------------------------------------------------------------------------

export interface ActionCase {
  /** The store action this case calls last. */
  action: string;
  fixture: Fixture;
  /** The piece the `piece` fixture opens; absent = the base unit. */
  design?: () => Design;
  run: () => void;
  /** Left out of the undo property sequences, with the reason. */
  noSequence?: string;
}

const items = () => st().project?.items ?? [];
const has = (id: string) => items().some((i) => i.id === id);
const board = (): Material => ({ ...defaultMaterials()[1], id: 'mat-test', name: 'Test board' });
const firstPanel = () => st().model.panels[0]?.id ?? '';
const rootId = () => productRoots(st().design.product)[0]?.root.id ?? '';
const worktop = () => st().project?.runParts?.find((r) => r.kind === 'worktop');
const hp = { seller: 'test-seller', id: 'p1', name: 'Test product', per: 1 };
const localTemplate = () => shadowOf(catalogFamilies.find((x) => x.id === 'bookcase')!);
const cabinetIds = () => items().map((i) => i.id);

/** One step on a selection of `ids` that still exist; does nothing when fewer than `min` of them are left. */
const withSelected = (ids: string[], min: number, f: () => void) => {
  const keep = ids.filter(has);
  if (keep.length < min) return;
  st().selectItems(keep);
  f();
};

const PIECE_ACTIONS: ActionCase[] = [
  { action: 'rename', fixture: 'piece', run: () => st().rename('Renamed') },
  { action: 'setKerf', fixture: 'piece', run: () => st().setKerf(4) },
  {
    action: 'unlockKit',
    fixture: 'piece',
    design: () => {
      // The Room divider's Tall version, inserted as a kit (tests/kits.test.ts).
      const f = catalogFamilies.find((x) => x.id === 'room-divider')!;
      return insertVariant(
        f,
        f.variants.find((v) => v.id === 'room-divider-tall')!,
      )!;
    },
    run: () => st().unlockKit(),
  },
  {
    action: 'setHardwareProduct',
    fixture: 'piece',
    run: () => st().setHardwareProduct('fs:carcass-joint', hp),
  },
  {
    action: 'setHardwareProductIn',
    fixture: 'piece',
    run: () => st().setHardwareProductIn('hw:Hinge', hp, 'piece'),
  },
  {
    action: 'addSellerItem',
    fixture: 'piece',
    run: () => st().addSellerItem({ seller: 'test-seller', id: 's1', name: 'Hook', quantity: 2 }),
  },
  {
    action: 'setSellerItemQuantity',
    fixture: 'piece',
    run: () => {
      st().addSellerItem({ seller: 'test-seller', id: 's1', name: 'Hook', quantity: 2 });
      st().setSellerItemQuantity(0, 5);
    },
  },
  {
    action: 'updateParams',
    fixture: 'piece',
    run: () => st().updateParams('cabinet', { width: 700 }),
  },
  { action: 'updateCabinet', fixture: 'piece', run: () => st().updateCabinet({ height: 800 }) },
  {
    action: 'updateDesk',
    fixture: 'piece',
    design: () => tpl('desk-pedestal'),
    run: () => st().updateDesk({ width: 1300 }),
  },
  {
    action: 'updateCorner',
    fixture: 'piece',
    design: () => tpl('corner-l'),
    run: () => st().updateCorner({ height: 760 }),
  },
  {
    action: 'updatePanelSet',
    fixture: 'piece',
    design: () => tpl('panels'),
    run: () => {
      const p = st().design.product;
      if (p.kind !== 'panels') return;
      st().updatePanelSet({ panels: p.params.panels.slice(0, 1) });
    },
  },
  {
    action: 'setLoosePanelBoard',
    fixture: 'piece',
    design: () => tpl('panels'),
    run: () => {
      const p = st().design.product;
      if (p.kind !== 'panels' || !p.params.panels[0]) return;
      st().setLoosePanelBoard(p.params.panels[0].id, board());
    },
  },
  {
    action: 'updatePanel',
    fixture: 'piece',
    design: () => panel('Cover panel', 'cover'),
    run: () => st().updatePanel({ height: 700 }),
  },
  {
    action: 'updateFrame',
    fixture: 'piece',
    design: () => frame('Table', 'table'),
    run: () => st().updateFrame({ height: 740 }),
  },
  {
    action: 'setPartMaterial',
    fixture: 'piece',
    run: () => {
      const m = st().design.materials[1] ?? st().design.materials[0];
      if (m) st().setPartMaterial(firstPanel(), m.id);
    },
  },
  {
    action: 'clearPartBoard',
    fixture: 'piece',
    run: () => {
      const m = st().design.materials[1] ?? st().design.materials[0];
      if (m) st().setPartMaterial(firstPanel(), m.id);
      st().clearPartBoard(null, firstPanel());
    },
  },
  { action: 'resizePiece', fixture: 'piece', run: () => st().resizePiece('width', 700) },
  {
    action: 'updateMeta',
    fixture: 'piece',
    run: () => st().updateMeta({ catalog: { ...st().design.catalog, category: 'Test' } }),
  },
  {
    action: 'updateSpace',
    fixture: 'piece',
    run: () => {
      const id = rootId();
      if (id) st().updateSpace(id, (s) => stepCount(s, 'shelves', 1));
    },
  },
  { action: 'select', fixture: 'piece', run: () => st().select(null) },
  {
    action: 'stepCount',
    fixture: 'piece',
    run: () => {
      st().select(null);
      st().stepCount('shelves', 1);
    },
  },
  {
    action: 'updateMaterial',
    fixture: 'piece',
    run: () => {
      const m = st().design.materials[0];
      if (m) st().updateMaterial(m.id, { name: 'Renamed board' });
    },
  },
  { action: 'addMaterial', fixture: 'piece', run: () => st().addMaterial(board()) },
  {
    action: 'removeMaterial',
    fixture: 'piece',
    run: () => {
      st().addMaterial(board());
      st().removeMaterial('mat-test');
    },
  },
  {
    action: 'tapPiece',
    fixture: 'piece',
    run: () => {
      const b = st().model.bounds;
      st().tapPiece(b.x + b.w / 2, b.y + b.h / 2);
    },
  },
  {
    action: 'addDesignVariable',
    fixture: 'piece',
    run: () => void st().addDesignVariable('w', '700'),
  },
  {
    action: 'updateDesignVariable',
    fixture: 'piece',
    run: () => {
      const v = st().design.variables?.[0];
      if (v) st().updateDesignVariable(v.id, { expr: '650' });
      else st().updateDesignVariable(st().addDesignVariable('w', '700'), { expr: '650' });
    },
  },
  {
    action: 'deleteDesignVariable',
    fixture: 'piece',
    run: () => st().deleteDesignVariable(st().addDesignVariable('w2', '700')),
  },
  {
    action: 'bindDesignTarget',
    fixture: 'piece',
    run: () => st().bindDesignTarget('width', '720'),
  },
  {
    action: 'setAssembly',
    fixture: 'piece',
    run: () => st().setAssembly(null, { order: ['sides', 'bottom', 'prepare'] }, 'Reorder steps'),
  },
  {
    action: 'setOwnedParts',
    fixture: 'piece',
    run: () => st().setOwnedParts('test-key', 1),
  },
  {
    action: 'replaceDesign',
    fixture: 'piece',
    run: () => void st().replaceDesign(tpl('bookcase')),
    noSequence: 'replaces the whole document (roadmap: what it does to the history was not read)',
  },
  {
    action: 'editTemplateVariant',
    fixture: 'piece',
    run: () => {
      const t = localTemplate();
      st().editTemplateVariant(t, t.family.variants[0].id);
    },
    noSequence: 'template edit mode swaps the open document and drops the history',
  },
  {
    action: 'finishTemplateEdit',
    fixture: 'piece',
    run: () => {
      const t = localTemplate();
      st().editTemplateVariant(t, t.family.variants[0].id);
      st().updateCabinet({ height: 1500 });
      st().finishTemplateEdit(true);
    },
    noSequence: 'template edit mode swaps the open document and drops the history',
  },
  {
    action: 'undo',
    fixture: 'piece',
    run: () => {
      st().rename('Renamed');
      st().undo();
    },
    noSequence: 'history: the operation under test',
  },
  {
    action: 'redo',
    fixture: 'piece',
    run: () => {
      st().rename('Renamed');
      st().undo();
      st().redo();
    },
    noSequence: 'history: the operation under test',
  },
  {
    action: 'load',
    fixture: 'piece',
    run: () => st().load(tpl('chest')),
    noSequence: 'opens a document (roadmap: what it does to the history was not read)',
  },
  // View state: leaves both documents as they are.
  { action: 'setHighlight', fixture: 'piece', run: () => st().setHighlight([firstPanel()]) },
  { action: 'setShowFronts', fixture: 'piece', run: () => st().setShowFronts(false) },
  { action: 'setExploded', fixture: 'piece', run: () => st().setExploded(true) },
  { action: 'setTab', fixture: 'piece', run: () => st().setTab('sheets') },
  { action: 'toggleTab', fixture: 'piece', run: () => st().toggleTab('hardware') },
  { action: 'setLit', fixture: 'piece', run: () => st().setLit([firstPanel()]) },
  { action: 'markPristine', fixture: 'piece', run: () => st().markPristine() },
];

/** Piece edits made on project piece `a` drilled into from the project editor (each is one project step). */
const DRILLED: ActionCase[] = [
  'rename',
  'setKerf',
  'updateParams',
  'updateCabinet',
  'setPartMaterial',
  'clearPartBoard',
  'resizePiece',
  'updateMeta',
  'updateSpace',
  'stepCount',
  'updateMaterial',
  'addMaterial',
  'removeMaterial',
  'tapPiece',
  'addDesignVariable',
  'updateDesignVariable',
  'deleteDesignVariable',
  'bindDesignTarget',
  'setSellerItemQuantity',
  'replaceDesign',
].map((name) => {
  const c = PIECE_ACTIONS.find((x) => x.action === name)!;
  return {
    ...c,
    fixture: 'drill' as const,
    // A drilled case first selects `a` again, so in a random sequence it edits a piece of the project.
    run: () => {
      if (!has(FX.a)) return;
      if (st().drillItemId !== FX.a) st().selectItem(FX.a);
      c.run();
    },
  };
});

const PROJECT_ACTIONS: ActionCase[] = [
  {
    action: 'openProject',
    fixture: 'project',
    run: () => st().openProject(fixtureProject()),
    noSequence: 'opens a document (roadmap: what it does to the history was not read)',
  },
  {
    action: 'updateProject',
    fixture: 'project',
    run: () => void st().updateProject((p) => ({ ...p, name: 'Renamed project' })),
  },
  { action: 'addPiece', fixture: 'project', run: () => st().addPiece(tpl('chest')) },
  {
    action: 'addPieceAt',
    fixture: 'project',
    run: () => st().addPieceAt(tpl('chest'), 2400, 1500),
  },
  {
    action: 'updateItem',
    fixture: 'project',
    run: () => {
      const it = items().find((i) => i.id === FX.a);
      if (it) st().updateItem(it.id, { position: { ...it.position, z: it.position.z + 50 } });
    },
  },
  { action: 'moveItemBy', fixture: 'project', run: () => void st().moveItemBy(FX.a, 0, 100) },
  {
    action: 'dropItemAt',
    fixture: 'project',
    run: () => void st().dropItemAt(FX.d, { x: 2100, z: 300 }, { x: 2100, z: 700 }, false),
  },
  { action: 'setGap', fixture: 'project', run: () => void st().setGap(FX.c, 20, true) },
  {
    action: 'moveItemTo',
    fixture: 'project',
    run: () => void st().moveItemTo(FX.d, MOVE_TO_ACTIONS[2]),
  },
  { action: 'setLocked', fixture: 'project', run: () => st().setLocked(FX.a, true) },
  { action: 'setSizeLocked', fixture: 'project', run: () => st().setSizeLocked(FX.a, true) },
  { action: 'setTurnLocked', fixture: 'project', run: () => st().setTurnLocked(FX.a, true) },
  {
    action: 'setAxisLocked',
    fixture: 'project',
    run: () => st().setAxisLocked(FX.a, 'width', true),
  },
  { action: 'setBoardsLocked', fixture: 'project', run: () => st().setBoardsLocked(FX.a, true) },
  {
    action: 'setConstructionLocked',
    fixture: 'project',
    run: () => st().setConstructionLocked(FX.a, true),
  },
  {
    action: 'setItemHeight',
    fixture: 'project',
    run: () => {
      // Only a wall unit hangs at a height: one is added first.
      st().addPieceAt(tpl('wall-cabinet'), 0, 1500);
      const id = st().selectedItemId;
      if (id) st().setItemHeight(id, 1500);
    },
  },
  { action: 'keepTemplate', fixture: 'project', run: () => st().keepTemplate(FX.a, 2) },
  {
    action: 'linkTemplate',
    fixture: 'project',
    run: () =>
      st().linkTemplate(FX.a, {
        catalogId: 'base-door',
        revision: 1,
        productName: 'Base unit',
        takenAt: '2026-12-01T00:00:00.000Z',
      }),
  },
  { action: 'removeItem', fixture: 'project', run: () => st().removeItem(FX.d) },
  { action: 'mergeItems', fixture: 'project', run: () => void st().mergeItems(FX.a, FX.b) },
  {
    action: 'splitItem',
    fixture: 'project',
    // The fixture's units have no divider: merge two, then split the merged one at its divider.
    run: () => {
      st().mergeItems(FX.a, FX.b);
      void st().splitItem(st().selectedItemId!, 0);
    },
  },
  { action: 'duplicateItem', fixture: 'project', run: () => st().duplicateItem(FX.a) },
  { action: 'addLinkedCopy', fixture: 'project', run: () => st().addLinkedCopy(FX.a) },
  {
    action: 'linkIdentical',
    fixture: 'project',
    run: () => st().linkIdentical(FX.a),
  },
  {
    action: 'setAssembly',
    fixture: 'project',
    run: () => {
      if (has(FX.b)) st().setAssembly(FX.b, { order: ['sides', 'bottom'] }, 'Reorder steps');
    },
  },
  {
    action: 'setLinkAll',
    fixture: 'project',
    run: () => st().setLinkAll(!st().linkAll),
  },
  {
    action: 'replaceItem',
    fixture: 'project',
    run: () => void st().replaceItem(FX.c, tpl('sideboard')),
  },
  {
    action: 'setProjectSetting',
    fixture: 'project',
    run: () => void st().setProjectSetting('plinthHeight', 120),
  },
  {
    action: 'followProject',
    fixture: 'project',
    run: () => {
      if (!has(FX.a)) return;
      // Piece `a` gets its own plinth height first, so following the project changes it back.
      st().setProjectSetting('plinthHeight', 120);
      st().selectItem(FX.a);
      st().updateCabinet({ plinthHeight: 80 });
      st().followProject(FX.a, 'plinthHeight');
    },
  },
  { action: 'addVariable', fixture: 'project', run: () => void st().addVariable('h', '720') },
  {
    action: 'updateVariable',
    fixture: 'project',
    run: () => {
      const v = st().project?.variables?.[0];
      st().updateVariable(v ? v.id : st().addVariable('h', '720'), { expr: '700' });
    },
  },
  {
    action: 'deleteVariable',
    fixture: 'project',
    run: () => st().deleteVariable(st().addVariable('h2', '700')),
  },
  {
    action: 'bindTarget',
    fixture: 'project',
    run: () => {
      if (has(FX.a)) st().bindTarget(FX.a, 'height', '760');
    },
  },
  { action: 'addVariableSet', fixture: 'project', run: () => void st().addVariableSet() },
  {
    action: 'updateVariableSet',
    fixture: 'project',
    run: () => {
      const vid = st().project?.variables?.[0]?.id ?? st().addVariable('h', '720');
      const set = st().project?.variableSets?.[0]?.id ?? st().addVariableSet();
      st().updateVariableSet(set, { values: { [vid]: '650' } });
    },
  },
  {
    action: 'removeVariableSet',
    fixture: 'project',
    run: () => st().removeVariableSet(st().addVariableSet()),
  },
  { action: 'addDefinitionList', fixture: 'project', run: () => void st().addDefinitionList() },
  {
    action: 'renameDefinitionList',
    fixture: 'project',
    run: () => st().renameDefinitionList(st().addDefinitionList(), 'Doors'),
  },
  {
    action: 'setDefinitionListValue',
    fixture: 'project',
    run: () => {
      const vid = st().project?.variables?.[0]?.id ?? st().addVariable('h', '720');
      st().setDefinitionListValue(st().addDefinitionList(), vid, '700');
    },
  },
  {
    action: 'setDefinitionListSetting',
    fixture: 'project',
    run: () => void st().setDefinitionListSetting(st().addDefinitionList(), 'plinthHeight', 90),
  },
  {
    action: 'removeDefinitionList',
    fixture: 'project',
    run: () => st().removeDefinitionList(st().addDefinitionList()),
  },
  {
    action: 'linkToList',
    fixture: 'project',
    run: () => {
      if (has(FX.b)) st().linkToList(FX.b, st().addDefinitionList());
    },
  },
  {
    action: 'setListOverride',
    fixture: 'project',
    run: () => {
      if (!has(FX.b)) return;
      const vid = st().project?.variables?.[0]?.id ?? st().addVariable('h', '720');
      st().linkToList(FX.b, st().addDefinitionList());
      st().setListOverride(FX.b, vid, '680');
    },
  },
  { action: 'turnItem', fixture: 'project', run: () => void st().turnItem(FX.d, 1) },
  { action: 'turnModel', fixture: 'project', run: () => st().turnModel(FX.m, 1) },
  { action: 'setRotation', fixture: 'project', run: () => void st().setRotation(FX.d, 30) },
  { action: 'mirrorItem', fixture: 'project', run: () => void st().mirrorItem(FX.a) },
  { action: 'mirrorRun', fixture: 'project', run: () => void st().mirrorRun(FX.a) },
  { action: 'selectItem', fixture: 'project', run: () => st().selectItem(FX.b) },
  { action: 'toggleItem', fixture: 'project', run: () => st().toggleItem(FX.c) },
  { action: 'selectItems', fixture: 'project', run: () => st().selectItems([FX.a, FX.b]) },
  { action: 'selectAll', fixture: 'project', run: () => st().selectAll() },
  { action: 'setMultiSelect', fixture: 'project', run: () => st().setMultiSelect(true) },
  {
    action: 'tapItem',
    fixture: 'project',
    run: () => {
      st().tapItem(FX.a);
      st().tapItem(FX.a);
    },
  },
  {
    action: 'moveSelectionBy',
    fixture: 'project',
    run: () => withSelected([FX.c, FX.d], 1, () => st().moveSelectionBy(0, 200)),
  },
  {
    action: 'turnSelectionBy',
    fixture: 'project',
    run: () => withSelected([FX.c, FX.d], 1, () => st().turnSelectionBy(-1)),
  },
  {
    action: 'mirrorSelection',
    fixture: 'project',
    run: () => withSelected([FX.a, FX.b], 1, () => st().mirrorSelection()),
  },
  {
    action: 'deleteSelection',
    fixture: 'project',
    run: () => withSelected([FX.c, FX.d], 1, () => st().deleteSelection()),
  },
  {
    action: 'duplicateSelection',
    fixture: 'project',
    run: () => withSelected([FX.a, FX.b], 1, () => st().duplicateSelection()),
  },
  {
    action: 'alignSelection',
    fixture: 'project',
    run: () =>
      withSelected([FX.a, FX.c], 2, () => {
        st().moveItemBy(FX.c, 0, 100);
        st().alignSelection('back');
      }),
  },
  {
    action: 'distributeSelection',
    fixture: 'project',
    run: () =>
      withSelected([FX.b, FX.c, FX.d], 3, () => {
        st().moveItemBy(FX.d, 300, 0);
        st().distributeSelection();
      }),
  },
  {
    action: 'groupSelection',
    fixture: 'project',
    run: () => withSelected([FX.b, FX.c], 2, () => st().groupSelection()),
  },
  {
    action: 'ungroup',
    fixture: 'project',
    run: () =>
      withSelected([FX.b, FX.c], 2, () => {
        const g = st().groupSelection();
        if (g) st().ungroup(g);
      }),
  },
  {
    action: 'renameGroup',
    fixture: 'project',
    run: () =>
      withSelected([FX.b, FX.c], 2, () => {
        const g = st().groupSelection();
        if (g) st().renameGroup(g, 'Pair');
      }),
  },
  {
    action: 'resizeItem',
    fixture: 'project',
    run: () => st().resizeItem(FX.d, 'width', 500),
  },
  {
    action: 'resizeGroup',
    fixture: 'project',
    run: () =>
      withSelected([FX.c, FX.d], 2, () => {
        const g = st().groupSelection();
        if (g) st().resizeGroup(g, 'depth', 500, 'equal');
      }),
  },
  {
    action: 'editItem',
    fixture: 'project',
    run: () => st().editItem(FX.a),
    noSequence:
      'opens the piece editor; undoProject is refused while it is open (state, not a step)',
  },
  {
    action: 'backToProject',
    fixture: 'project',
    run: () => {
      st().editItem(FX.a);
      st().rename('Edited in the piece editor');
      st().backToProject();
    },
  },
  {
    action: 'undoProject',
    fixture: 'project',
    run: () => {
      st().moveItemBy(FX.a, 0, 100);
      st().undoProject();
    },
    noSequence: 'history: the operation under test',
  },
  {
    action: 'redoProject',
    fixture: 'project',
    run: () => {
      st().moveItemBy(FX.a, 0, 100);
      st().undoProject();
      st().redoProject();
    },
    noSequence: 'history: the operation under test',
  },
  {
    action: 'jumpProject',
    fixture: 'project',
    run: () => {
      st().moveItemBy(FX.a, 0, 100);
      st().moveItemBy(FX.a, 0, 100);
      st().jumpProject(-2);
    },
    noSequence: 'history: the operation under test',
  },
  {
    action: 'transact',
    fixture: 'project',
    run: () =>
      st().transact('Two moves', () => {
        st().moveItemBy(FX.a, 0, 50);
        st().moveItemBy(FX.a, 0, 50);
      }),
  },
  {
    action: 'insertTemplate',
    fixture: 'project',
    run: () => {
      let src = newProject('Kit');
      src = { ...src, items: [makeItem(src, tpl('chest'))] };
      st().insertTemplate(templateFromProject(src, 'Kit'));
    },
  },
  {
    action: 'restoreProjectTo',
    fixture: 'project',
    run: () => st().restoreProjectTo({ ...st().project!, name: 'Restored' }),
    noSequence: 'replaces the whole project (roadmap: what it does to the history was not read)',
  },
  {
    action: 'applyStyle',
    fixture: 'project',
    run: () => void st().applyStyle(FX.a, builtInStyles()[0], 'piece'),
  },
  { action: 'suggestRunParts', fixture: 'project', run: () => st().suggestRunParts() },
  {
    action: 'removeRunPart',
    fixture: 'project',
    run: () => {
      if (!st().project?.runParts?.length) st().suggestRunParts();
      const rp = st().project?.runParts?.[0];
      if (rp) st().removeRunPart(rp.id);
    },
  },
  { action: 'setRunSettings', fixture: 'project', run: () => st().setRunSettings({ scribe: 5 }) },
  {
    action: 'setRunRequest',
    fixture: 'project',
    run: () => {
      if (has(FX.a) && has(FX.b)) st().setRunRequest({ kind: 'worktop', from: [FX.a, FX.b] });
    },
  },
  {
    action: 'removeRunRequest',
    fixture: 'project',
    run: () => {
      if (!has(FX.a) || !has(FX.b)) return;
      const r: RunRequest = { kind: 'worktop', from: [FX.a, FX.b] };
      st().setRunRequest(r);
      st().removeRunRequest(requestKey(r));
    },
  },
  {
    action: 'bindRequest',
    fixture: 'project',
    run: () => {
      if (!has(FX.a) || !has(FX.b)) return;
      const r: RunRequest = { kind: 'worktop', from: [FX.a, FX.b] };
      st().setRunRequest(r);
      st().bindRequest(r, 'front', '30');
    },
  },
  {
    action: 'setRunHandle',
    fixture: 'project',
    run: () =>
      st().setRunHandle({
        id: 'h1',
        from: cabinetIds(),
        handle: { kind: 'bar', holeSpacing: 128 },
      }),
  },
  {
    action: 'removeRunHandle',
    fixture: 'project',
    run: () => {
      st().setRunHandle({ id: 'h1', from: cabinetIds(), handle: { kind: 'knob' } });
      st().removeRunHandle('h1');
    },
  },
  {
    action: 'setSink',
    fixture: 'project',
    run: () => {
      if (has(FX.b)) st().setSink({ id: 's1', baseId: FX.b, w: 400, d: 400 });
    },
  },
  {
    action: 'removeSink',
    fixture: 'project',
    run: () => {
      if (has(FX.b)) st().setSink({ id: 's1', baseId: FX.b, w: 400, d: 400 });
      st().removeSink('s1');
    },
  },
  {
    action: 'setHob',
    fixture: 'project',
    run: () => {
      if (has(FX.c)) st().setHob({ id: 'o1', baseId: FX.c, w: 500, d: 450 });
    },
  },
  {
    action: 'removeHob',
    fixture: 'project',
    run: () => {
      if (has(FX.c)) st().setHob({ id: 'o1', baseId: FX.c, w: 500, d: 450 });
      st().removeHob('o1');
    },
  },
  {
    action: 'setWorktopJoint',
    fixture: 'project',
    run: () => {
      if (!st().project?.runParts?.length) st().suggestRunParts();
      const w = worktop();
      if (w) st().setWorktopJoint({ id: 'j1', a: runPartKey(w), b: 'other', kind: 'mitre' });
    },
  },
  {
    action: 'setWorktopEdge',
    fixture: 'project',
    run: () => {
      if (!st().project?.runParts?.length) st().suggestRunParts();
      const w = worktop();
      if (w) st().setWorktopEdge({ key: runPartKey(w), kind: 'rounded', size: 5 });
    },
  },
  {
    action: 'setRunProduct',
    fixture: 'project',
    run: () => {
      if (!st().project?.runParts?.length) st().suggestRunParts();
      const w = worktop();
      if (w) st().setRunProduct(runPartKey(w), hp);
    },
  },
  {
    action: 'setHardwareProduct',
    fixture: 'project',
    run: () => st().setHardwareProduct('fs:carcass-joint', hp),
  },
  {
    action: 'setHardwareProductIn',
    fixture: 'project',
    run: () => st().setHardwareProductIn('hw:Hinge', hp, 'all'),
  },
  {
    action: 'addSellerItem',
    fixture: 'project',
    run: () => st().addSellerItem({ seller: 'test-seller', id: 's1', name: 'Hook', quantity: 2 }),
  },
  {
    action: 'setProjectSellerItemQuantity',
    fixture: 'project',
    run: () => {
      st().addSellerItem({ seller: 'test-seller', id: 's1', name: 'Hook', quantity: 2 });
      st().setProjectSellerItemQuantity('test-seller', 's1', 4);
    },
  },
  {
    action: 'applyFinish',
    fixture: 'project',
    run: () => void st().applyFinish(FX.a, 'front', board(), 'project'),
  },
  {
    action: 'applyMaterial',
    fixture: 'project',
    run: () => void st().applyMaterial(FX.b, ['body'], board(), 'item'),
  },
  {
    action: 'clearPartBoard',
    fixture: 'project',
    run: () => {
      const it = items().find((i) => i.id === FX.b);
      if (!it) return;
      const pid = buildModel(it.design).panels[0]?.id;
      if (!pid) return;
      st().applyMaterial(FX.b, [], board(), 'part', `${FX.b}:${pid}`);
      st().clearPartBoard(FX.b, pid);
    },
  },
  {
    action: 'setCommon',
    fixture: 'project',
    run: () => withSelected([FX.a, FX.b], 2, () => st().setCommon('top', true)),
  },
  {
    action: 'setCommonBand',
    fixture: 'project',
    run: () =>
      withSelected([FX.a, FX.b], 2, () => {
        st().setCommon('top', true);
        st().setCommonBand(st().project!.common![0].id, { kind: 'abs', thickness: 2, width: 22 });
      }),
  },
  {
    action: 'setShared',
    fixture: 'project',
    run: () => withSelected([FX.c, FX.d], 2, () => st().setShared(true)),
  },
  {
    action: 'setConnected',
    fixture: 'project',
    run: () => withSelected([FX.a, FX.b], 2, () => st().setConnected(true)),
  },
  {
    action: 'setWallHung',
    fixture: 'project',
    run: () => withSelected([FX.a, FX.b], 2, () => st().setWallHung(true)),
  },
  {
    action: 'setAgainstWall',
    fixture: 'project',
    run: () => {
      if (has(FX.c)) st().setAgainstWall(FX.c, true);
    },
  },
  {
    action: 'fillRoom',
    fixture: 'project',
    run: () => {
      const p = st().project;
      if (!p) return;
      const it = makeItem(p, tpl('chest'));
      st().fillRoom({
        ...newProject('Mix'),
        items: [{ ...it, position: { x: 0, y: 0, z: 2000 } }],
      });
    },
  },
  {
    action: 'setOwnedParts',
    fixture: 'project',
    run: () => void st().setOwnedParts('test-key', 1),
  },
  {
    action: 'setKerf',
    fixture: 'project',
    run: () => st().setKerf(3),
  },
  {
    action: 'setRoom',
    fixture: 'project',
    run: () =>
      st().setRoom({
        height: 2600,
        outline: [
          [0, 0],
          [4200, 0],
          [4200, 3000],
          [0, 3000],
        ],
        features: [],
      }),
  },
  { action: 'startDrawRoom', fixture: 'project', run: () => st().startDrawRoom() },
  {
    action: 'addRoomCorner',
    fixture: 'project',
    run: () => {
      st().startDrawRoom();
      st().addRoomCorner(0, 0);
    },
  },
  {
    action: 'finishDrawRoom',
    fixture: 'project',
    run: () => {
      st().startDrawRoom();
      st().addRoomCorner(0, 0);
      st().addRoomCorner(4500, 0);
      st().addRoomCorner(4500, 3200);
      st().addRoomCorner(0, 3200);
      st().finishDrawRoom();
    },
  },
  {
    action: 'cancelDrawRoom',
    fixture: 'project',
    run: () => {
      st().startDrawRoom();
      st().cancelDrawRoom();
    },
  },
  { action: 'selectRoomWall', fixture: 'project', run: () => st().selectRoomWall(1) },
  {
    action: 'editRoomWall',
    fixture: 'project',
    run: () => void st().editRoomWall('move', 1, -100),
  },
  {
    action: 'setRoomFromWalls',
    fixture: 'project',
    run: () =>
      void st().setRoomFromWalls([
        { length: 4400, turn: 'right' },
        { length: 3100, turn: 'right' },
        { length: 4400, turn: 'right' },
      ]),
  },
  { action: 'dropModel', fixture: 'project', run: () => st().dropModel(FX.m, 0, 400, false) },
  { action: 'startScalePlan', fixture: 'project', run: () => st().startScalePlan() },
  {
    action: 'addScalePoint',
    fixture: 'project',
    run: () => {
      st().startScalePlan();
      st().addScalePoint([10, 20]);
      st().addScalePoint([210, 20]);
    },
  },
  {
    action: 'cancelScalePlan',
    fixture: 'project',
    run: () => {
      st().startScalePlan();
      st().cancelScalePlan();
    },
  },
];

/** Piece edits made in the piece editor of project piece `a` (`editItem`); the piece keeps its own history there. */
const EDITING: ActionCase[] = ['rename', 'updateCabinet', 'resizePiece', 'undo', 'redo'].map(
  (name) => {
    const c = PIECE_ACTIONS.find((x) => x.action === name)!;
    return { ...c, fixture: 'editing' as const, noSequence: 'piece editor session' };
  },
);

/** Every case of the table, in order. */
export const CASES: ActionCase[] = [...PIECE_ACTIONS, ...DRILLED, ...PROJECT_ACTIONS, ...EDITING];

/**
 * Store actions with no case in the table, each with why. Empty today: every action of `useDesign` has a call.
 * A new action goes into the table, or here with its reason.
 */
export const SKIPPED: Record<string, string> = {
  markRoomDrag: 'writes nothing to the model: it returns how to put the history back after a drag',
};

/** The function-valued keys of the store, as tests/assistant.test.ts lists them. */
export const storeActions = (): string[] =>
  Object.entries(st())
    .filter(([, v]) => typeof v === 'function')
    .map(([k]) => k)
    .sort();
