// @vitest-environment jsdom
// Display-only 3D models in a project (ADR-076, ADR-102, ADR-208, ADR-259): adding one from the device's library,
// editing, placing, moving and removing it, and refusing to delete a file a project still uses. The model library, the
// file import and the confirm dialog are stubbed; no file or network is read.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeModelItem } from '@furniture-builder/core/model3d';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { buildProjectModel } from '@furniture-builder/core/projectModel';

const row = {
  id: 'm-sink',
  name: 'Sink',
  size: { w: 600, h: 200, d: 500 },
  triangles: 1200,
};
let rows: (typeof row)[] = [];
let listFails = false;
let deletion: () => Promise<{ deleted: boolean; usedBy: string[] }>;
const deleteModel = vi.fn(async (_id: string, _open: string[]) => deletion());
const forget = vi.fn();
let confirmed = true;

vi.mock('../src/store/libraryStore', async (original) => ({
  ...(await original()),
  listModels: async () => {
    if (listFails) throw new Error('blocked');
    return rows;
  },
  loadModel: async (id: string) => rows.find((r) => r.id === id),
  deleteModelIfUnused: (id: string, open: string[]) => deleteModel(id, open),
}));
vi.mock('../src/persist/models', () => ({
  forgetModelScene: (id: string) => forget(id),
  importModelFile: async (f: File) =>
    f.name.endsWith('.glb')
      ? { ok: true, model: { name: 'Oven' } }
      : { ok: false, problem: `${f.name} is not a model.` },
}));
vi.mock('../src/ui/Confirm', () => ({ askConfirm: async () => confirmed }));

const { useDesign } = await import('../src/store/designStore');
const { FrontModels, ModelFields, ModelList, MyModels, PlanModels } =
  await import('../src/ui/Models3D');

beforeAll(() => {
  window.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? 'mouse';
    }
  } as unknown as typeof PointerEvent;
  globalThis.DOMPoint ??= class {
    constructor(
      public x = 0,
      public y = 0,
    ) {}
    matrixTransform() {
      return this;
    }
  } as unknown as typeof DOMPoint;
  // The plan's screen matrix is the identity: client x, y are plan mm.
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({
    inverse: () => ({}),
  });
  Element.prototype.setPointerCapture = () => {};
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
  rows = [row];
  listFails = false;
  confirmed = true;
  deletion = async () => ({ deleted: true, usedBy: [] });
  deleteModel.mockClear();
  forget.mockClear();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const st = () => useDesign.getState();
const model = () => st().project!.models![0];

/** A project with a chest, and the Sink model standing apart from it. */
function open(withModel = true) {
  const p = newProject();
  const chest = makeItem(p, templates.find((t) => t.id === 'chest')!.create());
  st().openProject({
    ...p,
    items: [{ ...chest, position: { x: 0, y: 0, z: 0 } }],
    models: withModel
      ? [{ ...makeModelItem('i1', row, 3000), position: { x: 3000, y: 0, z: 100 } }]
      : [],
  });
}

function Fields() {
  const item = useDesign((s) => s.project?.models?.[0]);
  return item ? <ModelFields item={item} /> : <p>No model</p>;
}
const useModel = () => {
  const project = useDesign((s) => s.project)!;
  return useMemo(() => buildProjectModel(project), [project]);
};
const Plan = () => (
  <svg>
    <PlanModels pm={useModel()} fs={50} min={10} tapping={false} />
  </svg>
);
const Lists = () => {
  const pm = useModel();
  return (
    <>
      <ModelList pm={pm} />
      <svg>
        <FrontModels pm={pm} fs={50} min={10} />
      </svg>
    </>
  );
};

const type = async (label: string | RegExp, value: string) => {
  const user = userEvent.setup();
  const input = screen.getByRole('textbox', { name: label });
  await user.clear(input);
  await user.type(input, `${value}{Enter}`);
};

describe('the selected model’s fields', () => {
  it('changes size in proportion by default, one side alone when switched off, and resets', async () => {
    open();
    render(<Fields />);
    await screen.findByRole('heading', { name: 'Sink' });
    await type(/^Width/, '1200');
    expect(model().size).toEqual({ w: 1200, h: 400, d: 1000 });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reset size' }));
    expect(model().size).toEqual(row.size);
    expect(screen.queryByRole('button', { name: 'Reset size' })).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: 'Keep proportions' }));
    await type(/^Width/, '900');
    expect(model().size).toEqual({ w: 900, h: 200, d: 500 });
  });

  it('turns it, names its front, and moves it from the left wall', async () => {
    open();
    render(<Fields />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: '90°' }));
    expect(model().rotationY).toBe(90);
    await user.click(screen.getByRole('radio', { name: 'Left' }));
    expect(model().front).toBe('left');
    await user.click(screen.getByRole('radio', { name: 'Front' }));
    expect(model().front).toBeUndefined();
    await type(/^From left/, '2500');
    expect(model().position.x).toBe(2500);
  });

  it('hangs it on the wall at a height, or stands it on a piece', async () => {
    open();
    render(<Fields />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: /wall/i }));
    expect(model().placement).toMatchObject({ kind: 'wall' });
    expect(screen.queryByRole('textbox', { name: /^Height above floor/ })).toBeNull();
    await type(/^Underside above the floor/, '1400');
    expect(model().placement).toEqual({ kind: 'wall', height: 1400 });
    await user.click(screen.getByRole('radio', { name: /piece/i }));
    const chest = st().project!.items[0];
    expect(model().placement).toEqual({ kind: 'above', baseId: chest.id, gap: 0, offsetX: 0 });
    await type(/^Gap above it/, '20');
    expect(model().placement).toMatchObject({ gap: 20 });
  });

  it('says when the file is not on this device', async () => {
    open();
    rows = [];
    render(<Fields />);
    expect((await screen.findByRole('status')).textContent).toContain('not on this device');
  });

  it('is removed only when confirmed', async () => {
    open();
    render(<Fields />);
    const user = userEvent.setup();
    confirmed = false;
    await user.click(screen.getByRole('button', { name: 'Remove from project' }));
    expect(st().project!.models).toHaveLength(1);
    confirmed = true;
    await user.click(screen.getByRole('button', { name: 'Remove from project' }));
    expect(st().project!.models).toEqual([]);
  });
});

describe('My 3D models', () => {
  it('adds a model to the project, to the right of what is there, and selects it', async () => {
    open(false);
    const done = vi.fn();
    render(<MyModels onDone={done} />);
    await userEvent.setup().click(await screen.findByRole('button', { name: /^Sink/ }));
    expect(st().project!.models).toHaveLength(1);
    expect(st().selectedItemId).toBe(model().id);
    expect(done).toHaveBeenCalled();
  });

  it('reports each imported file, good or bad', async () => {
    open(false);
    const { container } = render(<MyModels onDone={() => {}} />);
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    await userEvent
      .setup({ applyAccept: false })
      .upload(input, [new File(['a'], 'oven.glb'), new File(['b'], 'notes.txt')]);
    expect((await screen.findByRole('status')).textContent).toBe('Imported Oven.');
    expect(screen.getByRole('alert').textContent).toBe('notes.txt is not a model.');
  });

  it('says the library could not be read instead of showing none', async () => {
    listFails = true;
    render(<MyModels onDone={() => {}} />);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The 3D models could not be read from this browser.',
    );
  });

  const del = async () =>
    userEvent.setup().click(await screen.findByRole('button', { name: 'Delete Sink' }));

  it('deletes an unused file, naming the open project’s models as in use', async () => {
    open();
    render(<MyModels onDone={() => {}} />);
    await del();
    expect((await screen.findByRole('status')).textContent).toBe('Deleted Sink.');
    expect(deleteModel.mock.calls[0]).toEqual(['m-sink', expect.arrayContaining(['m-sink'])]);
    expect(forget).toHaveBeenCalledWith('m-sink');
  });

  it('keeps a file that is used and says where', async () => {
    open(false);
    deletion = async () => ({ deleted: false, usedBy: ['Kitchen', 'Kitchen', 'Bath'] });
    render(<MyModels onDone={() => {}} />);
    await del();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Sink is used by Kitchen, Bath; remove it there first.',
    );
    expect(forget).not.toHaveBeenCalled();
  });

  it('says a failed delete failed, and deletes nothing when not confirmed', async () => {
    open(false);
    deletion = async () => {
      throw new Error('quota');
    };
    render(<MyModels onDone={() => {}} />);
    confirmed = false;
    await del();
    expect(deleteModel).not.toHaveBeenCalled();
    confirmed = true;
    await del();
    expect((await screen.findByRole('alert')).textContent).toBe('Sink could not be deleted.');
  });
});

describe('a model on the plan and the front view', () => {
  const at = (x: number, y: number) => ({ clientX: x, clientY: y, pointerId: 1, button: 0 });
  const onPlan = () => screen.getByRole('button', { name: /^Sink \(3D model\), 600 by 500 mm$/ });

  it('drags with Alt by the pointer’s distance; Esc cancels a drag', () => {
    open();
    render(<Plan />);
    const el = onPlan();
    fireEvent.pointerDown(el, at(3100, 200));
    fireEvent.pointerMove(el, at(3400, 500));
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }));
    fireEvent.pointerUp(el, at(3400, 500));
    expect(model().position).toMatchObject({ x: 3000, z: 100 });
    fireEvent.pointerDown(el, { ...at(3100, 200), altKey: true });
    fireEvent.pointerMove(el, { ...at(3400, 500), altKey: true });
    fireEvent.pointerUp(el, { ...at(3400, 500), altKey: true });
    expect(model().position).toMatchObject({ x: 3300, z: 400 });
  });

  it('a tap selects it, arrows move 10 mm (Shift 100)', () => {
    open();
    render(<Plan />);
    fireEvent.click(onPlan());
    expect(st().selectedItemId).toBe('i1');
    fireEvent.keyDown(onPlan(), { key: 'ArrowRight' });
    fireEvent.keyDown(onPlan(), { key: 'ArrowDown', shiftKey: true });
    expect(model().position).toMatchObject({ x: 3010, z: 200 });
  });

  it('is listed with its size and can be picked from the list or the front view', () => {
    open();
    render(<Lists />);
    const list = screen.getByRole('list');
    fireEvent.click(within(list).getByRole('button', { name: /Sink/ }));
    expect(st().selectedItemId).toBe('i1');
    act(() => st().selectItem(null));
    const front = screen.getByRole('button', { name: 'Sink (3D model), 600 wide, 200 high' });
    fireEvent.keyDown(front, { key: 'Enter' });
    expect(st().selectedItemId).toBe('i1');
  });
});
