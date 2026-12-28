// @vitest-environment jsdom
// ADR-322: the Android app's own layer, over a stand-in for the phone. The gestures and the layout are checked in a real
// browser by tools/android/find-it.mjs.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  on: {} as Record<string, (x?: unknown) => void>,
  save: true as boolean | Error,
  shared: true,
}));
vi.mock('@furniture-builder/android-bridge', async (original) => {
  const real = await original<typeof import('@furniture-builder/android-bridge')>();
  const note =
    (name: string) =>
    (...a: unknown[]) => {
      phone.calls.push([name, ...a]);
      return Promise.resolve();
    };
  return {
    ...real,
    createDevice: () => ({
      restored: () => Promise.resolve(false),
      save: () =>
        phone.save instanceof Error ? Promise.reject(phone.save) : Promise.resolve(phone.save),
      share: (...a: unknown[]) => note('share')(...a).then(() => phone.shared),
      open: (...a: unknown[]) => note('open')(...a).then(() => phone.shared),
      shareText: note('shareText'),
      openUrl: note('openUrl'),
      print: note('print'),
      haptic: note('haptic'),
      setFullScreen: note('setFullScreen'),
      setBackHandled: note('setBackHandled'),
      useFolder: note('useFolder'),
      folder: () => undefined,
      onBack: (f: () => void) => (phone.on.back = f),
      onPause: (f: () => void) => (phone.on.pause = f),
      onIncoming: (f: () => void) => (phone.on.incoming = f),
    }),
  };
});

type Mods = Awaited<ReturnType<typeof load>>;
async function load() {
  const first = await import('../src/android/first');
  return {
    first,
    ...(await import('../src/android/back')),
    ...(await import('../src/android/session')),
    ...(await import('../src/android/drawing')),
    ...(await import('../src/android/parts')),
    ...(await import('../src/android/away')),
    ...(await import('../src/android/AdjustBar')),
    ...(await import('../src/android/AndroidLayer')),
    ...(await import('../src/store/designStore')),
    ...(await import('../src/store/uiStore')),
    ...(await import('../src/store/touchShell')),
    ...(await import('../src/shared/platform')),
    ...(await import('@furniture-builder/core/design')),
    ...(await import('@furniture-builder/core/project')),
    ...(await import('@furniture-builder/i18n')),
  };
}
let m: Mods;
beforeAll(async () => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  m = await load();
});
afterAll(() => m.setPhoneWording(false));
beforeEach(() => {
  phone.calls.length = 0;
  phone.save = true;
  phone.shared = true;
  location.hash = '#editor';
  act(() => {
    m.useDesign.getState().load(m.templates.find((d) => d.id === 'wardrobe')!.create());
    m.useUi.getState().setMode('compose');
    m.useUi.getState().setNotice(null);
    m.useTouchShell.setState({ full: false, zoom: {}, viewAsk: null });
    m.useAway.setState({ outgoing: null, measure: null, under: null });
  });
});
afterEach(cleanup);

const design = () => m.useDesign.getState().design;
/** The wardrobe's left column: a fixed part over one that stretches. */
function column() {
  const root = m.productRoots(design().product)[0].root;
  if (root.kind !== 'split') throw new Error('no split');
  const left = root.children[0];
  if (left.kind !== 'split') throw new Error('no column');
  return left;
}
const height = (id: string) => m.boxOfSpace(m.useDesign.getState().model, id)!.h;
const errors = () =>
  m.useDesign.getState().model.diagnostics.filter((d) => d.severity === 'error').length;

describe('the row that adjusts the selection', () => {
  it('steps a part exactly, and the part beside it gives the difference', () => {
    const [top, bottom] = column().children;
    act(() => m.useDesign.getState().select(bottom.id));
    render(<m.AdjustBar />);
    const [h, t] = [height(bottom.id), height(top.id)];
    // A click with no finger before it: a keyboard or a screen reader.
    fireEvent.click(screen.getByRole('button', { name: 'Height: larger by 10 mm' }));
    expect(height(bottom.id)).toBe(h + 10);
    expect(height(top.id)).toBe(t - 10);
    expect(errors()).toBe(0);
    act(() => m.useDesign.getState().undo());
    expect(height(bottom.id)).toBe(h);
  });
  it('refuses a size out of range with the range, and changes nothing', () => {
    const [, bottom] = column().children;
    act(() => m.useDesign.getState().select(bottom.id));
    render(<m.AdjustBar />);
    const h = height(bottom.id);
    const field = screen.getByRole('textbox', { name: 'Height' });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: '99999' } });
    fireEvent.blur(field);
    expect(height(bottom.id)).toBe(h);
    expect(m.useUi.getState().notice).toMatchObject({ ok: false });
    expect(m.useUi.getState().notice!.text).toMatch(/^Height: enter 1 to \d+ mm\.$/);
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: String(h - 100) } });
    fireEvent.blur(field);
    expect(height(bottom.id)).toBe(h - 100);
  });
  it('sizes the whole piece, one size at a time', () => {
    act(() => m.useDesign.getState().select(null));
    render(<m.AdjustBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Width: smaller by 10 mm' }));
    expect(m.useDesign.getState().model.bounds.w).toBe(1190);
    fireEvent.click(screen.getByRole('button', { name: /size changed: Width/ }));
    expect(screen.getByRole('textbox', { name: 'Height' })).toBeTruthy();
  });
  it('is not there with nothing selected', () => {
    act(() => m.useDesign.getState().select(undefined));
    const { container } = render(<m.AdjustBar />);
    expect(container.innerHTML).toBe('');
  });
});

describe('corner wing sizes and heights (audit N1, N6)', () => {
  it('a corner’s side-wall wing takes its width from the depth', () => {
    act(() => m.useDesign.getState().load(m.templates.find((d) => d.id === 'corner-l')!.create()));
    const { model } = m.useDesign.getState();
    const wing = model.spaces.find((s) => s.view === 'side')!;
    expect(wing.box.d).not.toBe(wing.box.w);
    expect(m.sizeOfSpace(model, wing.nodeId, 'x')).toBe(wing.box.d);
    expect(m.sizeOfSpace(model, wing.nodeId, 'y')).toBe(wing.box.h);
  });
  it('lowering a hung piece past the floor changes nothing and says why', () => {
    let p = m.newProject('Kitchen');
    const item = m.makeItem(p, m.templates.find((d) => d.id === 'wall-cabinet')!.create());
    p = { ...p, items: [{ ...item, placement: { kind: 'wall', height: 5 } }] };
    act(() => {
      m.useDesign.getState().openProject(p);
      m.useDesign.setState({ selectedItemIds: [item.id], notice: null });
    });
    render(<m.AdjustBar />);
    fireEvent.click(screen.getByRole('button', { name: /up and down change the height/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Lower by/ }));
    expect(m.useDesign.getState().project!.items[0].placement).toEqual({
      kind: 'wall',
      height: 5,
    });
    expect(m.useDesign.getState().notice).toBeTruthy();
  });
});

describe('Back', () => {
  it('closes the nearest thing first, and leaves the app to Android on Projects', () => {
    const step = () => act(() => m.backStep()?.());
    act(() => {
      m.useUi.getState().setMode('build');
      m.useTouchShell.getState().setFull(true);
      m.useAway.setState({ measure: { key: '', points: [] } });
    });
    step();
    expect(m.useAway.getState().measure).toBeNull();
    expect(m.useTouchShell.getState().full).toBe(true);
    step();
    expect(m.useTouchShell.getState().full).toBe(false);
    step();
    expect(m.useUi.getState().mode).toBe('compose');
    step();
    expect(location.hash).toBe('');
    expect(m.backStep()).toBeNull();
  });
  it('a dialog that guards its content is asked, not closed', () => {
    const d = document.createElement('dialog');
    d.setAttribute('open', '');
    d.matches = ((q: string) => q === ':modal') as typeof d.matches;
    d.addEventListener('cancel', (e) => e.preventDefault());
    document.body.append(d);
    m.backStep()?.();
    expect(d.open).toBe(true);
    d.remove();
  });
});

describe('after Android ended the app', () => {
  it('goes back to the place, the selection and the zoom of the same document only', async () => {
    const id = column().children[1].id;
    act(() => {
      m.useDesign.getState().select(id);
      m.useTouchShell.setState({ view: 'front', zoom: { x: { k: 2, cx: 1, cy: 1 } } });
    });
    m.notePlace();
    const same = design();
    act(() => {
      m.useDesign.getState().select(undefined);
      m.useTouchShell.setState({ zoom: {} });
    });
    location.hash = '';
    m.returnToPlace();
    expect(location.hash).toBe('#editor');
    act(() => m.useDesign.getState().load(structuredClone(same)));
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(m.useDesign.getState().selectedId).toBe(id);
    expect(m.useTouchShell.getState().zoom).toEqual({ x: { k: 2, cx: 1, cy: 1 } });
    expect(m.useTouchShell.getState().viewAsk?.view).toBe('front');
  });
  it('selects the space inside a project piece again (G-746)', async () => {
    const piece = m.templates.find((d) => d.id === 'wardrobe')!.create();
    const empty = m.newProject('Room');
    const room = { ...empty, items: [m.makeItem(empty, piece)] };
    const item = room.items[0].id;
    act(() => {
      m.useDesign.getState().openProject(room);
      m.useDesign.getState().selectItem(item);
    });
    const space = m.useDesign.getState().model.spaces.at(-1)!.nodeId;
    act(() => m.useDesign.getState().select(space));
    m.notePlace();
    act(() => m.useDesign.getState().load(piece));
    m.returnToPlace();
    act(() => m.useDesign.getState().openProject(structuredClone(room)));
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(m.useDesign.getState().drillItemId).toBe(item);
    expect(m.useDesign.getState().selectedId).toBe(space);
  });
  it('a note it cannot read is no note', () => {
    for (const text of [null, '', '{', 'null', '{"hash":1}', '{"hash":"","doc":"d"}'])
      expect(m.readPlace(text)).toBeNull();
  });
});

describe('files out', () => {
  it('ask where they go; backing out of Android’s screen keeps the question', async () => {
    render(<m.AndroidLayer />);
    phone.save = false;
    let saved: boolean | undefined;
    act(() => {
      void m.saveFile('a.csv', 'x', 'text/csv').then((ok) => (saved = ok));
    });
    const button = () => screen.getByRole('button', { name: 'Save to this phone', hidden: true });
    await act(async () => fireEvent.click(button()));
    expect(saved).toBeUndefined();
    phone.save = true;
    await act(async () => fireEvent.click(button()));
    expect(saved).toBe(true);
    expect(m.useAway.getState().outgoing).toBeNull();
  });
  it('a chooser closed without a choice is not a save (G-753)', async () => {
    render(<m.AndroidLayer />);
    phone.shared = false;
    let saved: boolean | undefined;
    act(() => {
      void m.saveFile('a.csv', 'x', 'text/csv').then((ok) => (saved = ok));
    });
    const button = () => screen.getByRole('button', { name: 'Send to another app', hidden: true });
    await act(async () => fireEvent.click(button()));
    expect(saved).toBeUndefined();
    phone.shared = true;
    await act(async () => fireEvent.click(button()));
    expect(saved).toBe(true);
  });
  it('a failure is said, and is not a save', async () => {
    render(<m.AndroidLayer />);
    phone.save = new Error('no room');
    let saved: boolean | undefined;
    act(() => {
      void m.saveFile('a.csv', 'x', 'text/csv').then((ok) => (saved = ok));
    });
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Save to this phone', hidden: true })),
    );
    expect(saved).toBe(false);
    expect(m.useUi.getState().notice?.text).toBe('a.csv could not be handed over.');
  });
});

it('a measured point lands on the nearest edge, else on whole millimetres', () => {
  expect(m.snapTo(-16.4, [0, 18, 1200], 70)).toBe(0);
  expect(m.snapTo(12, [0, 18, 1200], 70)).toBe(18);
  expect(m.snapTo(600.4, [0, 18, 1200], 70)).toBe(600);
});

it('texts name the phone, not a browser', () => {
  expect(m.t('The browser said no. Back up to a folder instead.')).not.toMatch(/browser/);
});

describe('the quick counts (G-749)', () => {
  it('have a dock under the drawing, which 3D leaves to its own card', async () => {
    const { useCountsDock } = await import('../src/ui/CountStepper');
    const dock = document.createElement('div');
    act(() => m.useTouchShell.getState().setCountsDock(dock));
    act(() => m.useTouchShell.getState().setView('front'));
    const at = renderHook(() => useCountsDock());
    expect(at.result.current).toBe(dock);
    act(() => m.useTouchShell.getState().setView('3d'));
    expect(at.result.current).toBeNull();
    act(() => m.useTouchShell.getState().setCountsDock(null));
  });
});
