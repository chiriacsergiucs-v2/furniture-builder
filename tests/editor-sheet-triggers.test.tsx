// @vitest-environment jsdom
// MU-04 (AUD-020, AUD-027; RC-03): characterization of `src/ui/shell/EditorWork.tsx`, pinned before the editor is
// split. `EditorWork` is rendered directly with a preset store, at phone width with the canvas editor on and off and at
// desktop width, and the phone sheet's stop (peek, half, full) is read from the page's classes: `sheet-open` is half or
// full, `sheet-full` is full. For each trigger the test pins the stop that results:
// selection change, placing a piece, drawing the room, a tapped problem, the sheet request counter, the keep-closed
// flag, and a lens request. It also pins the peek text and the breadcrumb (canvas editor) for the piece, project,
// multi-selection and drilled states, and the peek-row and edit-bar toggles.
// What jsdom cannot show (a card's height, where it points at the selection, the keyboard inset, pointer geometry)
// is not pinned here; it stays with the browser scripts (MU-06). Pins that look wrong are marked "(as built)".
import 'fake-indexeddb/auto';
import { act, cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Stop = 'peek' | 'half' | 'full';
/** Phone with the canvas editor on, phone with the sheet, desktop (the canvas editor needs a phone). */
const MODES = [
  { name: 'phone, canvas editor', width: 390, canvas: true },
  { name: 'phone, sheet', width: 390, canvas: false },
  { name: 'desktop', width: 1280, canvas: true },
] as const;
/** Whether a selection opens the sheet: only where the canvas editor is not running. */
const opensOnSelect = (m: (typeof MODES)[number]) => !(m.canvas && m.width === 390);

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function stubBrowser(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*(\d+)px/.exec(q);
    const min = /min-width:\s*(\d+)px/.exec(q);
    const ok =
      (!!max || !!min) && (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
    return {
      matches: ok,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    } as never;
  }) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= () => {};
  // No canvas in jsdom: the 3D view is not available, as in a browser without WebGL.
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  // jsdom has no modal dialog behaviour: opening and closing are the attribute, as in the find-it helper.
  const d = HTMLDialogElement.prototype;
  d.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.show ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

/**
 * `EditorWork` with a project of a sideboard and a base cabinet. The device flag is read when the modules load, so they
 * are loaded again for each mount, as the find-it helper does.
 */
async function mount(m: (typeof MODES)[number], opts: { firstRun?: boolean } = {}) {
  stubBrowser(m.width);
  localStorage.setItem('fb:canvasEditor', m.canvas ? 'on' : 'off');
  // The canvas editor opens its first-run hints as a dialog on a device that has not finished them (ADR-289).
  if (!opts.firstRun) localStorage.setItem('fb:canvas-coach', 'done');
  vi.resetModules();
  const { useDesign } = await import('../src/store/designStore');
  const { useUi, keepSheetClosedOnce } = await import('../src/store/uiStore');
  const { useProblem } = await import('../src/store/problemStore');
  const { newProject, makeItem } = await import('../src/core/project');
  const { templates } = await import('../src/core/design');
  const { EditorWork } = await import('../src/ui/shell/EditorWork');
  const { openLens, OVERVIEW } = await import('../src/ui/CanvasEditor');
  const tpl = (id: string) => templates.find((x) => x.id === id)!;
  const p = newProject('Trigger');
  const items = ['sideboard', 'base-door'].map((id) => makeItem(p, tpl(id).create()));
  act(() => useDesign.getState().openProject({ ...p, items }));
  const view = render(
    <EditorWork active onRender={() => {}} onCatalog={() => {}} onWizardToProject={() => {}} />,
  );
  const main = view.container.querySelector('main')!;
  const stop = (): Stop =>
    main.classList.contains('sheet-full')
      ? 'full'
      : main.classList.contains('sheet-open')
        ? 'half'
        : 'peek';
  const peek = () => view.container.querySelector('.sheet-peek span')!.textContent;
  const crumbs = () =>
    Array.from(
      view.container.querySelectorAll('nav[aria-label="Selection path"] .ladder-crumb'),
    ).map((b) => b.textContent);
  return {
    ...view,
    main,
    stop,
    peek,
    crumbs,
    st: useDesign.getState,
    useDesign,
    useUi,
    useProblem,
    keepSheetClosedOnce,
    openLens,
    OVERVIEW,
    items,
    tpl,
    user: userEvent.setup(),
  };
}

describe.each(MODES)('EditorWork sheet stop, $name', (m) => {
  it('starts at peek with nothing selected', async () => {
    const e = await mount(m);
    expect(e.stop()).toBe('peek');
  });

  it('selection change: choosing a piece opens the sheet to half, except in the canvas editor', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    expect(e.stop()).toBe(opensOnSelect(m) ? 'half' : 'peek');
  });

  it('selection change: a space inside the drilled piece does not close an open sheet', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    act(() => e.useUi.getState().askSheet('half'));
    const space = e.st().model.spaces.find((s) => s.nodeId !== undefined)!.nodeId;
    act(() => e.st().select(space));
    expect(e.stop()).toBe('half');
  });

  it('selection change: clearing the selection leaves the sheet where it is', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    act(() => e.useUi.getState().askSheet('full'));
    act(() => e.st().selectItem(null));
    expect(e.stop()).toBe('full');
  });

  it('selection change: after the sheet is closed a new selection opens it again (not in the canvas editor)', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    act(() => e.useUi.getState().askSheet('peek'));
    expect(e.stop()).toBe('peek');
    act(() => e.st().selectItem(e.items[1].id));
    expect(e.stop()).toBe(opensOnSelect(m) ? 'half' : 'peek');
  });

  it('placing: a piece waiting to be placed puts the sheet away, and keeps it away', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('full'));
    expect(e.stop()).toBe('full');
    act(() => e.st().addPiece(e.tpl('wall-cabinet').create()));
    expect(e.st().placingItemId).not.toBeNull();
    expect(e.stop()).toBe('peek');
  });

  it('placing: Compose is forced while a piece waits', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().setMode('build'));
    act(() => e.st().addPiece(e.tpl('wall-cabinet').create()));
    expect(e.useUi.getState().mode).toBe('compose');
  });

  it('drawing the room: puts an open sheet away', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('half'));
    expect(e.stop()).toBe('half');
    act(() => e.st().startDrawRoom());
    expect(e.stop()).toBe('peek');
  });

  it('a tapped problem: puts an open sheet away while a project is open', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('half'));
    act(() => e.useProblem.setState((s) => ({ tapped: s.tapped + 1 })));
    expect(e.stop()).toBe('peek');
  });

  it('the sheet request counter: asks for each stop, and a repeated ask of the same stop counts again', async () => {
    const e = await mount(m);
    for (const s of ['full', 'half', 'peek', 'half', 'half'] as const) {
      act(() => e.useUi.getState().askSheet(s));
      expect(e.stop()).toBe(s);
    }
  });

  it('the sheet request counter: an ask made before the editor mounted is not applied', async () => {
    stubBrowser(m.width);
    vi.resetModules();
    const { useUi } = await import('../src/store/uiStore');
    act(() => useUi.getState().askSheet('full'));
    const e = await mount(m);
    expect(e.stop()).toBe('peek');
  });

  it('the keep-closed flag: the next selection leaves the sheet closed, then the flag is spent', async () => {
    const e = await mount(m);
    act(() => {
      e.keepSheetClosedOnce();
      e.st().selectItem(e.items[0].id);
    });
    expect(e.stop()).toBe('peek');
    act(() => e.st().selectItem(e.items[1].id));
    expect(e.stop()).toBe(opensOnSelect(m) ? 'half' : 'peek');
  });
});

describe.each(MODES)('EditorWork peek text and breadcrumb, $name', (m) => {
  const canvasUp = m.canvas && m.width === 390;

  it('project, nothing selected: names the project and counts its pieces', async () => {
    const e = await mount(m);
    expect(e.peek()).toBe('Trigger: 2 pieces');
    if (canvasUp) expect(e.crumbs()).toEqual(['Trigger']);
  });

  it('one piece: "Selected: <piece>"; the breadcrumb is project › piece', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    expect(e.peek()).toBe('Selected: Sideboard');
    if (canvasUp) expect(e.crumbs()).toEqual(['Trigger', 'Sideboard']);
  });

  it('several pieces: "{n} pieces selected" and a breadcrumb that ends in it', async () => {
    const e = await mount(m);
    act(() => e.st().selectItems(e.items.map((i) => i.id)));
    expect(e.peek()).toBe('2 pieces selected');
    if (canvasUp) expect(e.crumbs()).toEqual(['Trigger', '2 pieces selected']);
  });

  it('drilled: a space inside the piece adds its level to the peek text and the breadcrumb', async () => {
    const e = await mount(m);
    act(() => e.st().selectItem(e.items[0].id));
    const root = e.st().design.product;
    if (root.kind !== 'cabinet') throw new Error('cabinet expected');
    act(() => e.st().select(root.params.interior.id));
    expect(e.peek()).toMatch(/^Selected: Sideboard › .+/);
    if (canvasUp) {
      const c = e.crumbs();
      expect(c.slice(0, 2)).toEqual(['Trigger', 'Sideboard']);
      expect(c.length).toBeGreaterThan(2);
    }
  });

  it('a piece open in the piece editor (not in the project view) reads like a single design', async () => {
    const e = await mount(m);
    act(() => e.st().load(e.tpl('chest').create()));
    expect(e.peek()).toBe('Tap a space to edit it');
    if (canvasUp) expect(e.crumbs()).toEqual(['Chest of drawers']);
    const root = e.st().design.product;
    if (root.kind !== 'cabinet') throw new Error('cabinet expected');
    act(() => e.st().select(root.params.interior.id));
    expect(e.peek()).toMatch(/^Selected: .+/);
    if (canvasUp) expect(e.crumbs().length).toBeGreaterThan(1);
  });

  it('the ladder and the edit bar are the canvas editor only', async () => {
    const e = await mount(m);
    expect(!!e.container.querySelector('.ladder')).toBe(canvasUp);
    expect(!!e.container.querySelector('.edit-bar')).toBe(canvasUp);
    expect(e.container.querySelector('.sheet-peek-row')!.hasAttribute('hidden')).toBe(canvasUp);
  });

  it('the Build mode drops the ladder and the edit bar (Compose only, as built)', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().setMode('build'));
    expect(!!e.container.querySelector('.ladder')).toBe(false);
    expect(!!e.container.querySelector('.edit-bar')).toBe(false);
  });
});

describe.each(MODES)('EditorWork toggles, $name', (m) => {
  const canvasUp = m.canvas && m.width === 390;

  it('the peek row toggles the sheet between peek and half', async () => {
    const e = await mount(m);
    const row = e.container.querySelector<HTMLButtonElement>('.sheet-peek')!;
    expect(row.getAttribute('aria-expanded')).toBe('false');
    await e.user.click(row);
    expect(e.stop()).toBe('half');
    expect(row.getAttribute('aria-expanded')).toBe('true');
    await e.user.click(row);
    expect(e.stop()).toBe('peek');
  });

  it('a lens request opens the card to half in the canvas editor, and does nothing elsewhere', async () => {
    const e = await mount(m);
    act(() => e.openLens({ tab: e.OVERVIEW }));
    expect(e.stop()).toBe(canvasUp ? 'half' : 'peek');
  });

  it('a lens request that shows the drawing lowers a full card to half; one that does not leaves it full', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('full'));
    act(() => e.openLens({ tab: e.OVERVIEW }));
    expect(e.stop()).toBe('full');
    act(() => e.openLens({ tab: e.OVERVIEW, showDrawing: true }));
    expect(e.stop()).toBe(canvasUp ? 'half' : 'full');
  });

  it('Edit on the edit bar opens the card and closes it again (canvas editor)', async () => {
    const e = await mount(m);
    const bar = e.container.querySelector<HTMLElement>('.edit-bar');
    if (!canvasUp) {
      expect(bar).toBeNull();
      return;
    }
    const edit = within(bar!).getByRole('button', { name: /^Edit/ });
    await e.user.click(edit);
    expect(e.stop()).toBe('half');
    await e.user.click(edit);
    expect(e.stop()).toBe('peek');
  });

  it('Esc closes the open card in the canvas editor and leaves the sheet alone elsewhere', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('half'));
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    });
    expect(e.stop()).toBe(canvasUp ? 'peek' : 'half');
  });

  it('the first-run hints are a dialog over the canvas editor only, and Esc is left to them (as built)', async () => {
    const e = await mount(m, { firstRun: true });
    const open = document.querySelector('dialog[open]');
    expect(!!open).toBe(canvasUp);
    act(() => e.useUi.getState().askSheet('half'));
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    });
    expect(e.stop()).toBe('half');
  });

  it('Esc is left to an open dialog: the card stays open (canvas editor)', async () => {
    const e = await mount(m);
    act(() => e.useUi.getState().askSheet('half'));
    const d = document.createElement('dialog');
    d.setAttribute('open', '');
    document.body.appendChild(d);
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
    });
    d.remove();
    expect(e.stop()).toBe('half');
  });
});
