// MU-24: the projects and the six edit flows the run-time measurements share (tests/project-edit-time.test.ts,
// tests/model-build-count.test.ts, tests/edit-flow-time.test.ts, tests/nesting-run-count.test.tsx). Test data only:
// the sizes 6 and 240, the room and the fastener edge distance are measurement inputs, not product facts.
import { buildModel } from '../../src/core/build';
import { splitSpace, templates } from '../../src/core/design';
import type { FastenerChoice } from '../../src/core/fasteners';
import { makeItem, newProject, type Project, type ProjectItem } from '../../src/core/project';
import type { Room } from '../../src/core/room';
import { DEFAULT_STAGGER_WIDTHS, refreshStagger } from '../../src/core/stagger';
import type { Design, Space } from '../../src/core/types';
import { useDesign } from '../../src/store/designStore';

const IDS = ['base-door', 'wall-cabinet', 'chest', 'bookcase', 'sideboard', 'wardrobe'];
const t = (id: string) => templates.find((x) => x.id === id)!.create();
const st = () => useDesign.getState();

/** 60 pieces of six kinds, each placed beside the last. */
export function project60(): Project {
  let p = newProject('Sixty');
  for (let i = 0; i < 60; i++)
    p = { ...p, items: [...p.items, makeItem(p, t(IDS[i % IDS.length]))] };
  return p;
}

/** The sizes measured: 60 is the existing harness's; 6 (one of each kind) and 240 are this unit's. */
export const PERF_SIZES = [6, 60, 240] as const;

/** Where the three special pieces of the variant project stand (the first six pieces, so every size has them). */
export const VARIANT = { locked: 0, staggered: 2, profiled: 3, plain: 1 } as const;

/** An open chest whose interior is a staggered stacked split of 3 rows (ADR-282), as tests/stagger-project.test.ts. */
export function staggeredChest(): Design {
  const d = t('chest');
  if (d.product.kind !== 'cabinet') throw Error('not a cabinet');
  const split = splitSpace({ id: 'root', kind: 'empty' }, 'y', 3);
  if (split.kind !== 'split') throw Error('not a split');
  const interior: Space = { ...split, stagger: { widths: [...DEFAULT_STAGGER_WIDTHS], seed: 7 } };
  const raw: Design = {
    ...d,
    product: { ...d.product, params: { ...d.product.params, interior } },
  };
  return refreshStagger(raw, buildModel(raw));
}

/** A diagonal corner unit: its top and bottom are profiled boards (ADR-040), as tests/common-shapes.test.ts. */
export function diagonalCorner(): Design {
  const d = t('corner-l');
  if (d.product.kind !== 'corner') throw Error('not a corner');
  return {
    ...d,
    product: {
      ...d.product,
      params: {
        ...d.product.params,
        variant: 'diagonal',
        interior: { id: 'i', kind: 'shelves', count: 1, front: { kind: 'doors', count: 1 } },
      },
    },
  };
}

/**
 * `n` pieces built as `project60` builds its 60. The variant has, among its first six pieces, one with its size
 * locked (a base cabinet), one with staggered rows (a chest) and one with profiled boards (a diagonal corner in the
 * bookcase's place), so the conditional builds have something to act on. The same object is returned for the same
 * arguments.
 */
export function perfProject(n: number, variant = false): Project {
  const key = `${n}:${variant}`;
  let made = madeProjects.get(key);
  if (!made) madeProjects.set(key, (made = makeProject(n, variant)));
  return made;
}

/** Projects are immutable snapshots, so one per size and kind serves every flow of a test file. */
const madeProjects = new Map<string, Project>();

function makeProject(n: number, variant: boolean): Project {
  let p = newProject(variant ? `Variant ${n}` : `Plain ${n}`);
  for (let i = 0; i < n; i++) {
    const design =
      variant && i === VARIANT.staggered
        ? staggeredChest()
        : variant && i === VARIANT.profiled
          ? diagonalCorner()
          : t(IDS[i % IDS.length]);
    const item: ProjectItem = makeItem(p, design);
    p = {
      ...p,
      items: [...p.items, variant && i === VARIANT.locked ? { ...item, sizeLocked: true } : item],
    };
  }
  return p;
}

/** The same project with every item a new object, so nothing placed before is found in the per-item cache (ADR-221). */
export const uncached = (p: Project): Project => ({ ...p, items: p.items.map((i) => ({ ...i })) });

/** Wall 2 of `withRoom`'s room: the front wall, 5 m in front of the pieces. */
export const FRONT_WALL = 2;

/** The project inside a rectangular room around its row of pieces (wall 0 is the back wall, z = 0). */
export function withRoom(p: Project): Project {
  const right = Math.max(4000, ...p.items.map((i) => i.position.x + 2000));
  const room: Room = {
    height: 2600,
    outline: [
      [0, 0],
      [right, 0],
      [right, 5000],
      [0, 5000],
    ],
    features: [],
  };
  return { ...p, room };
}

/**
 * A carcass fastener with an edge distance typed (ADR-209), so `makeView` builds every piece for its drilling
 * positions (src/store/useView.ts). The numbers are test inputs, not a recommendation (ADR-010).
 */
export const EDGE_TYPED: FastenerChoice = {
  joint: 'carcass-joint',
  name: 'Test fastener',
  per: 2,
  edge: 50,
};

/** What `viewOf` reads from the store, with the user's carcass fastener when the flow has one. */
export const viewInputs = (carcass?: FastenerChoice) => {
  const s = st();
  return {
    design: s.design,
    model: s.model,
    project: s.project,
    projectModel: s.projectModel,
    editing: s.editingItemId,
    carcass,
    back: undefined,
  };
};

/** One measured flow: `setup` opens the project, `edit` is the store action counted and timed. */
export interface PerfFlow {
  id: string;
  title: string;
  /** The carcass fastener `viewOf` is given (flow 6). */
  carcass?: FastenerChoice;
  /** Open the project and bring the store to where the edits start. `target` is the index of the piece edited. */
  setup: (p: Project, target: number) => void;
  /** Before each edit, outside what is counted and timed. */
  before?: (n: number) => void;
  /** The n-th edit. */
  edit: (n: number) => void;
  /** After each edit, outside what is counted and timed. */
  after?: (n: number) => void;
}

let target = 0;
let opened: Project | null = null;
let fresh: Project | null = null;
let baseRoom: Room | undefined;

/** Move one piece 10 mm through the store, as tests/project-edit-time.test.ts does; `only` keeps to one piece. */
function move(n: number, only?: number) {
  const p = st().project!;
  const item = p.items[only ?? n % p.items.length];
  st().updateItem(item.id, {
    position: { ...item.position, x: item.position.x + (n % 2 ? -10 : 10) },
  });
}

/** The steps of one wall drag: 10 mm to 200 mm from where the wall stood, then the next drag starts again. */
export const WALL_STEPS = 20;

/** The six flows of MU-24; undo and redo of flow 4 are measured apart. */
export const FLOWS: PerfFlow[] = [
  {
    id: '1',
    title: 'size edit of a piece opened from the project (commit, then commitProject)',
    setup: (p, at) => {
      st().openProject(p);
      st().selectItem(st().project!.items[at].id);
      target = at;
    },
    edit: (n) => {
      const prod = st().project!.items[target].design.product;
      if (prod.kind !== 'cabinet' && prod.kind !== 'corner') throw Error('no width to edit');
      st().resizePiece('width', prod.params.width + (n % 2 ? -10 : 10));
    },
  },
  {
    id: '2',
    title: 'move of one project piece (updateItem)',
    setup: (p, at) => {
      st().openProject(p);
      target = at;
    },
    edit: (n) => move(n, target < 0 ? undefined : target),
  },
  {
    id: '3',
    title: 'one 10 mm step of a wall move (editRoomWall with amend)',
    setup: (p) => {
      st().openProject(withRoom(p));
      baseRoom = st().project!.room;
    },
    before: (n) => {
      // A new drag starts from the room as it stands, as src/viewer/wallDrag.ts reads its base at pointer down.
      if (n % WALL_STEPS === 0) baseRoom = st().project!.room;
    },
    edit: (n) => {
      const k = (n % WALL_STEPS) + 1;
      const why = st().editRoomWall('move', FRONT_WALL, 10 * k, { base: baseRoom, amend: k > 1 });
      if (why) throw Error(why);
    },
    after: (n) => {
      // The drag ends: the wall goes back, outside the measurement, so the room never runs out.
      if (n % WALL_STEPS === WALL_STEPS - 1)
        st().editRoomWall('move', FRONT_WALL, 0, { base: baseRoom, amend: true });
    },
  },
  {
    id: '4u',
    title: 'undo of flow 2 (undoProject)',
    setup: (p, at) => {
      st().openProject(p);
      move(0, Math.max(at, 0));
    },
    edit: () => st().undoProject(),
    after: () => st().redoProject(),
  },
  {
    id: '4r',
    title: 'redo of flow 2 (redoProject)',
    setup: (p, at) => {
      st().openProject(p);
      move(0, Math.max(at, 0));
      st().undoProject();
    },
    edit: () => st().redoProject(),
    after: () => st().undoProject(),
  },
  {
    id: '5',
    title: 'opening the project with nothing placed yet (openProject)',
    setup: (p) => {
      opened = p;
    },
    before: () => {
      fresh = uncached(opened!);
    },
    edit: () => st().openProject(fresh!),
  },
  {
    id: '6',
    title: 'flow 2 with a fastener edge distance typed (makeView builds every piece)',
    carcass: EDGE_TYPED,
    setup: (p, at) => {
      st().openProject(p);
      target = at;
    },
    edit: (n) => move(n, target < 0 ? undefined : target),
  },
];

export const flow = (id: string) => FLOWS.find((f) => f.id === id)!;

/** The value at quantile `q` (0 to 1) of `xs`, by the nearest rank: 0.5 is the median, 0.9 the 90th percentile. */
export function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
}
