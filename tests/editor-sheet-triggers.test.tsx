// @vitest-environment jsdom
// MU-04 part B (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; testing-audit.md section 6;
// findings AUD-011, AUD-020): characterization tests that pin what `src/ui/shell/EditorWork.tsx` does TODAY with the
// phone Compose sheet, before any extraction (RC-03 would move this behaviour). Nothing here says the behaviour is
// right; a change to it must change these tests on purpose.
//
// Rendered directly (not through tests/find-it/setup.tsx `renderApp`) with preset stores. The sheet stop is read from
// what EditorWork writes on its <main>: no `sheet-open` = peek, `sheet-open` = half, `sheet-open sheet-full` = full
// (src/ui/shell/EditorWork.tsx, the <main> className); with the canvas flag off the sheet handle's slider says the same
// in its aria-valuetext (src/ui/SheetHandle.tsx: Collapsed, Half, Full screen).
//
// Browser only (jsdom has no layout; these stay with the browser record of MU-06 and are not pinned here):
// - the sheet's pixel heights per stop and the handle drag that snaps to the nearest stop (SheetHandle stopHeights,
//   nearestStop; getBoundingClientRect is 0 in jsdom);
// - the card height `--lens-h` (useLensHeight, a ResizeObserver: stubbed to do nothing here), the card pointer
//   `--lens-anchor` (useLensAnchor reads getBoundingClientRect) and the keyboard inset `--kb` (no visualViewport);
// - the tap on empty drawing that closes the canvas card (needs the drawn SVG under the finger) and the scroll position
//   a lens jump lands on (scrollToBlock reads getBoundingClientRect);
// - Back closing the open card (useCardHistory: history entries and popstate across a real navigation).
import 'fake-indexeddb/auto';
import { act, cleanup, render, renderHook, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { newProject } from '../src/core/projectDoc';
import type { Design, Space } from '../src/core/types';
import { useDesign } from '../src/store/designStore';
import { useProblem } from '../src/store/problemStore';
import { useCanvasEditor } from '../src/store/useCanvasEditor';
import { keepSheetClosedOnce, takeKeepSheetClosed, useUi } from '../src/store/uiStore';
import { EditorWork } from '../src/ui/shell/EditorWork';

// The 3D viewer is lazy and needs WebGL; jsdom has neither (ADR-014).
vi.mock('../src/viewer/Viewer3D', () => ({ default: () => <div data-testid="viewer3d" /> }));

const PHONE = 390;
const DESKTOP = 1280;

/** `(max-width)` / `(min-width)` queries against `width`, as tests/find-it/setup.tsx answers them. */
function stubWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: width < 500 ? 844 : 900,
  });
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*(\d+)px/.exec(q);
    const min = /min-width:\s*(\d+)px/.exec(q);
    const matches =
      (!!max || !!min) && (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
    return { matches, media: q, addEventListener() {}, removeEventListener() {} };
  }) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= () => {};
}

/** The device flag (src/store/useCanvasEditor.ts), set as More › switch does. */
function setCanvasFlag(on: boolean) {
  const { result, unmount } = renderHook(() => useCanvasEditor());
  act(() => result.current[1](on));
  unmount();
}

const st = () => useDesign.getState();
const sideboard = (): Design => templates.find((x) => x.id === 'sideboard')!.create();
/** The sideboard's interior split and its three bays (left, middle, right). */
function bays(d: Design) {
  if (d.product.kind !== 'cabinet') throw new Error('cabinet expected');
  const root = d.product.params.interior as Extract<Space, { kind: 'split' }>;
  return { root: root.id, bays: root.children.map((c) => c.id) };
}

/** A project with two sideboards, nothing selected. */
function projectWithTwo() {
  act(() => st().openProject(newProject('Kitchen')));
  act(() => {
    st().addPiece(sideboard());
    st().addPiece(sideboard());
    useDesign.setState({ placingItemId: null });
    st().selectItem(null);
  });
  return st().project!.items.map((i) => i.id);
}

function renderEditor() {
  return render(
    <EditorWork active onRender={() => {}} onCatalog={() => {}} onWizardToProject={() => {}} />,
  );
}

/** The sheet stop as EditorWork writes it on its <main>. */
function stop(): 'peek' | 'half' | 'full' {
  const main = screen.getByRole('main', { hidden: true });
  if (main.classList.contains('sheet-full')) return 'full';
  return main.classList.contains('sheet-open') ? 'half' : 'peek';
}

/** The peek row's button (it reads the selection, so it has no fixed name); hidden under the canvas editor. */
function peekButton() {
  const side = screen.getByRole('complementary', { name: 'Compose', hidden: true });
  return within(side)
    .getAllByRole('button', { hidden: true })
    .find((b) => b.classList.contains('sheet-peek'))!;
}
const peekText = () => peekButton().textContent;

/** The canvas editor's selection ladder (LadderPill): the crumbs' text, top level first. */
function crumbs() {
  const nav = screen.getByRole('navigation', { name: 'Selection path' });
  return within(nav)
    .getAllByRole('button')
    .map((b) => b.textContent);
}

/** The edit bar's Edit chip (EditBar): the toolbar's one button that expands the card. */
function editButton() {
  return within(screen.getByRole('toolbar', { name: 'Editor bar' }))
    .getAllByRole('button')
    .find((b) => b.hasAttribute('aria-expanded'))!;
}

beforeEach(() => {
  stubWidth(PHONE);
  takeKeepSheetClosed();
  useUi.setState({ mode: 'compose', sheetAsk: null, enteredId: null, enteredDesignId: null });
  useProblem.setState({ tapped: 0, focus: null, projectId: null });
  act(() => st().load(sideboard()));
  useDesign.setState({ placingItemId: null, drawingRoom: null });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  setCanvasFlag(true);
  cleanup();
});

describe.each([
  ['canvas flag off', false],
  ['canvas flag on', true],
] as const)('EditorWork sheet triggers at 390 px, %s (MU-04)', (_name, canvas) => {
  beforeEach(() => setCanvasFlag(canvas));

  it('starts at peek; the canvas editor shows its ladder and edit bar, the sheet editor its handle', () => {
    renderEditor();
    expect(stop()).toBe('peek');
    const main = screen.getByRole('main');
    expect(main.classList.contains('canvas')).toBe(canvas);
    expect(!!screen.queryByRole('navigation', { name: 'Selection path' })).toBe(canvas);
    expect(!!screen.queryByRole('toolbar', { name: 'Editor bar' })).toBe(canvas);
    // The sheet handle is in the peek row, which the canvas editor hides.
    expect(!!screen.queryByRole('slider', { name: 'Resize the sheet' })).toBe(!canvas);
    expect(peekButton().closest('.sheet-peek-row')!.hasAttribute('hidden')).toBe(canvas);
    if (!canvas)
      expect(
        screen.getByRole('slider', { name: 'Resize the sheet' }).getAttribute('aria-valuetext'),
      ).toBe('Collapsed');
  });

  it('selection change: a space opens the sheet to half with the flag off; the canvas editor stays at peek', () => {
    renderEditor();
    const { bays: b } = bays(st().design);
    act(() => st().select(b[1]));
    expect(stop()).toBe(canvas ? 'peek' : 'half');
    if (!canvas)
      expect(
        screen.getByRole('slider', { name: 'Resize the sheet' }).getAttribute('aria-valuetext'),
      ).toBe('Half');
  });

  it('selection change to the whole piece (null) leaves the sheet at peek', () => {
    renderEditor();
    act(() => st().select(null));
    expect(stop()).toBe('peek');
  });

  it('selection change keeps a full sheet full', () => {
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    expect(stop()).toBe('full');
    act(() => st().select(bays(st().design).bays[0]));
    expect(stop()).toBe('full');
  });

  it('the keep-closed flag keeps the sheet at peek for one selection change, then is used up', () => {
    renderEditor();
    const { bays: b } = bays(st().design);
    keepSheetClosedOnce();
    act(() => st().select(b[0]));
    expect(stop()).toBe('peek');
    // Taken by that change: the next one opens as usual.
    expect(takeKeepSheetClosed()).toBe(false);
    act(() => st().select(b[2]));
    expect(stop()).toBe(canvas ? 'peek' : 'half');
  });

  it('a project piece selected from the store opens the sheet as a space does', () => {
    const [a] = projectWithTwo();
    renderEditor();
    expect(stop()).toBe('peek');
    act(() => st().selectItem(a));
    expect(stop()).toBe(canvas ? 'peek' : 'half');
  });

  it('placing: a piece waiting to be placed closes the sheet to peek, and its selection does not open it', () => {
    projectWithTwo();
    renderEditor();
    act(() => useUi.getState().askSheet('half'));
    expect(stop()).toBe('half');
    // addPiece selects the new piece and starts placing it in one step (ADR-056).
    act(() => st().addPiece(sideboard()));
    expect(st().placingItemId).not.toBeNull();
    expect(stop()).toBe('peek');
    // Placing puts the editor in Compose.
    expect(useUi.getState().mode).toBe('compose');
  });

  it('placing from the Cut list place switches the mode back to Compose', () => {
    projectWithTwo();
    act(() => useUi.getState().setMode('build'));
    renderEditor();
    act(() => st().addPiece(sideboard()));
    expect(useUi.getState().mode).toBe('compose');
  });

  it('drawing the room closes the sheet to peek', () => {
    projectWithTwo();
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    expect(stop()).toBe('full');
    act(() => useDesign.setState({ drawingRoom: [] }));
    expect(stop()).toBe('peek');
  });

  it('a tapped problem closes the sheet in a project and is ignored outside one', () => {
    renderEditor();
    act(() => useUi.getState().askSheet('half'));
    act(() => useProblem.setState((s) => ({ tapped: s.tapped + 1 })));
    expect(stop()).toBe('half');
    cleanup();
    projectWithTwo();
    renderEditor();
    act(() => useUi.getState().askSheet('half'));
    expect(stop()).toBe('half');
    act(() => useProblem.setState((s) => ({ tapped: s.tapped + 1 })));
    expect(stop()).toBe('peek');
  });

  it('the sheet request counter sets the asked stop every time, the same stop included', () => {
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    expect(stop()).toBe('full');
    act(() => useUi.getState().askSheet('half'));
    expect(stop()).toBe('half');
    act(() => useUi.getState().askSheet('peek'));
    expect(stop()).toBe('peek');
    act(() => useUi.getState().askSheet('peek'));
    expect(stop()).toBe('peek');
    // A request made before the editor mounted is not replayed.
    act(() => useUi.getState().askSheet('full'));
    cleanup();
    renderEditor();
    expect(stop()).toBe('peek');
    act(() => useUi.getState().askSheet('full'));
    expect(stop()).toBe('full');
  });

  it('the peek row (flag off) or the edit bar (flag on) toggles peek and half', () => {
    renderEditor();
    const toggle = canvas ? editButton() : peekButton();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    act(() => toggle.click());
    expect(stop()).toBe('half');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    act(() => toggle.click());
    expect(stop()).toBe('peek');
  });

  it('Esc closes the open card only under the canvas editor', () => {
    localStorage.setItem('fb:canvas-coach', 'done');
    renderEditor();
    act(() => useUi.getState().askSheet('half'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(stop()).toBe(canvas ? 'peek' : 'half');
  });

  it('Esc leaves the card open while the first-run hints dialog is open (the dialog[open] guard)', () => {
    // First visit: the canvas editor's "Getting started" hints are an open <dialog> (CanvasHints, ADR-289).
    renderEditor();
    expect(
      !!screen
        .queryByRole('dialog', { name: 'Getting started', hidden: true })
        ?.hasAttribute('open'),
    ).toBe(canvas);
    act(() => useUi.getState().askSheet('half'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(stop()).toBe('half');
  });

  if (canvas)
    it('the card head steps half and full and closes to peek', () => {
      renderEditor();
      act(() => useUi.getState().askSheet('half'));
      const side = screen.getByRole('complementary', { name: 'Compose' });
      act(() => within(side).getByRole('button', { name: 'Taller card' }).click());
      expect(stop()).toBe('full');
      act(() => within(side).getByRole('button', { name: 'Shorter card' }).click());
      expect(stop()).toBe('half');
      act(() => within(side).getByRole('button', { name: 'Close the card' }).click());
      expect(stop()).toBe('peek');
    });
  else
    it('the sheet handle steps the stops with the arrow keys', () => {
      renderEditor();
      const handle = screen.getByRole('slider', { name: 'Resize the sheet' });
      const key = (k: string) =>
        act(() => {
          handle.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
        });
      key('ArrowUp');
      expect(stop()).toBe('half');
      key('End');
      expect(stop()).toBe('full');
      expect(handle.getAttribute('aria-valuetext')).toBe('Full screen');
      key('ArrowDown');
      expect(stop()).toBe('half');
      key('Home');
      expect(stop()).toBe('peek');
    });
});

describe.each([
  ['canvas flag off', false],
  ['canvas flag on', true],
] as const)('EditorWork peek text and breadcrumb at 390 px, %s (MU-04)', (_name, canvas) => {
  beforeEach(() => setCanvasFlag(canvas));
  // The ladder is the canvas editor's; with the flag off only the peek text is shown.
  const ladder = (want: string[]) => {
    if (!canvas) {
      expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
      return;
    }
    expect(crumbs()).toEqual(want);
    // The edit bar names the last crumb.
    const edit = editButton();
    expect(edit.getAttribute('title')).toBe(want[want.length - 1]);
    // The ladder's own ↑ (the Inspector has another "Up one level" in its head).
    const ladderBox = screen.getByRole('navigation', { name: 'Selection path' }).parentElement!;
    expect(
      (within(ladderBox).getByRole('button', { name: 'Up one level' }) as HTMLButtonElement)
        .disabled,
    ).toBe(want.length < 2);
  };

  it('piece, nothing selected', () => {
    renderEditor();
    expect(peekText()).toBe('Tap a space to edit it');
    ladder(['Sideboard']);
  });

  it('piece, a space selected', () => {
    renderEditor();
    act(() => st().select(bays(st().design).bays[1]));
    expect(peekText()).toBe('Selected: Middle: Drawers');
    ladder(['Sideboard', 'Interior', 'Middle: Drawers']);
  });

  it('project, nothing selected', () => {
    projectWithTwo();
    renderEditor();
    expect(peekText()).toBe('Kitchen: 2 pieces');
    ladder(['Kitchen']);
  });

  it('project, one piece selected', () => {
    const [a] = projectWithTwo();
    renderEditor();
    act(() => st().selectItem(a));
    expect(peekText()).toBe('Selected: Sideboard');
    ladder(['Kitchen', 'Sideboard']);
  });

  it('project, several pieces selected', () => {
    const ids = projectWithTwo();
    renderEditor();
    act(() => st().selectItems(ids));
    expect(peekText()).toBe('2 pieces selected');
    ladder(['Kitchen', '2 pieces selected']);
  });

  it('project, drilled into a piece', () => {
    const [a] = projectWithTwo();
    renderEditor();
    act(() => st().selectItem(a));
    expect(st().drillItemId).toBe(a);
    act(() => st().select(bays(st().design).bays[1]));
    expect(peekText()).toBe('Selected: Sideboard › Middle: Drawers');
    ladder(['Kitchen', 'Sideboard', 'Interior', 'Middle: Drawers']);
  });
});

describe('EditorWork at 1280 px (MU-04)', () => {
  beforeEach(() => stubWidth(DESKTOP));

  it.each([false, true])(
    'with the canvas flag %s the desktop has no canvas editor and no sheet handle, and a selection still sets the open state',
    (flag) => {
      setCanvasFlag(flag);
      renderEditor();
      expect(screen.getByRole('main').classList.contains('canvas')).toBe(false);
      expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
      expect(screen.queryByRole('slider', { name: 'Resize the sheet' })).toBeNull();
      act(() => st().select(bays(st().design).bays[0]));
      expect(stop()).toBe('half');
    },
  );
});
