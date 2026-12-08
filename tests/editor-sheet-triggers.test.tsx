// @vitest-environment jsdom
// MU-04 part B (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; testing-audit.md section 6;
// findings AUD-011, AUD-020): characterization tests that pin what `src/ui/shell/EditorWork.tsx` does TODAY with the
// phone Compose sheet, before any extraction (RC-03 would move this behaviour). Nothing here says the behaviour is
// right; a change to it must change these tests on purpose.
//
// Rendered directly (not through tests/find-it/setup.tsx `renderApp`) with preset stores. The sheet stop is read from
// what EditorWork writes on its <main>: no `sheet-open` = peek, `sheet-open` = half, `sheet-open sheet-full` = full
// (src/ui/shell/EditorWork.tsx, the <main> className); the sheet handle's slider says the same in its aria-valuetext
// (src/ui/SheetHandle.tsx: Collapsed, Half, Full screen). Since ADR-312 there is one phone editor, the sheet: the
// canvas editor's flag, ladder, edit bar and card head are gone, and these tests pin the merged editor.
//
// Browser only (jsdom has no layout; these stay with the browser record of MU-06 and are not pinned here):
// - the sheet's pixel heights per stop and the handle drag that snaps to the nearest stop (SheetHandle stopHeights,
//   nearestStop; getBoundingClientRect is 0 in jsdom);
// - the half sheet's height `--lens-h` that re-frames the drawing (useLensHeight, a ResizeObserver: stubbed to do
//   nothing here) and the keyboard inset `--kb` (no visualViewport);
// - the scroll position a size tag's request lands on (scrollToBlock reads getBoundingClientRect);
// - Back closing the open sheet (useCardHistory: history entries and popstate across a real navigation).
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { newProject } from '../src/core/projectDoc';
import type { Design, Space } from '../src/core/types';
import { useDesign } from '../src/store/designStore';
import { useProblem } from '../src/store/problemStore';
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
  return render(<EditorWork active onCatalog={() => {}} onWizardToProject={() => {}} />);
}

/** The sheet stop as EditorWork writes it on its <main>. */
function stop(): 'peek' | 'half' | 'full' {
  const main = screen.getByRole('main', { hidden: true });
  if (main.classList.contains('sheet-full')) return 'full';
  return main.classList.contains('sheet-open') ? 'half' : 'peek';
}

/** The peek row's button (it reads the selection, so it has no fixed name). */
function peekButton() {
  const side = screen.getByRole('complementary', { name: 'Compose', hidden: true });
  return within(side)
    .getAllByRole('button', { hidden: true })
    .find((b) => b.classList.contains('sheet-peek'))!;
}
const peekText = () => peekButton().textContent;

/** The drawer title: the selected space's name (its path nav was removed, user 2026-12-07). */
const drawerTitle = () => document.querySelector('.space-editor .insp-head h2')?.textContent;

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
});

describe('EditorWork sheet triggers at 390 px (MU-04, ADR-312)', () => {
  it('starts at peek with the sheet handle; no ladder, edit bar, card head or Find (ADR-312)', () => {
    renderEditor();
    expect(stop()).toBe('peek');
    expect(screen.queryByRole('navigation', { name: 'Selection path' })).toBeNull();
    expect(screen.queryByRole('toolbar', { name: 'Editor bar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Find an action' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Taller card' })).toBeNull();
    expect(peekButton().closest('.sheet-peek-row')!.hasAttribute('hidden')).toBe(false);
    expect(
      screen.getByRole('slider', { name: 'Resize the sheet' }).getAttribute('aria-valuetext'),
    ).toBe('Collapsed');
  });

  it('selection change: a space opens the sheet to half', () => {
    renderEditor();
    const { bays: b } = bays(st().design);
    act(() => st().select(b[1]));
    expect(stop()).toBe('half');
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
    expect(stop()).toBe('half');
  });

  it('a project piece selected from the store opens the sheet as a space does', () => {
    const [a] = projectWithTwo();
    renderEditor();
    expect(stop()).toBe('peek');
    act(() => st().selectItem(a));
    expect(stop()).toBe('half');
  });
  it('adding a piece places it right away and keeps the sheet where it was (flow cost audit P1, P4)', () => {
    projectWithTwo();
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    act(() => st().addPiece(sideboard()));
    expect(st().placingItemId).toBeNull();
    expect(stop()).toBe('full');
  });

  it('placing: the sheet steps aside to peek, then goes back to the stop it left (P1)', () => {
    const [a] = projectWithTwo();
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    act(() => useDesign.setState({ placingItemId: a }));
    expect(stop()).toBe('peek');
    act(() => st().stopPlacing());
    expect(stop()).toBe('full');
  });

  it('placing from the Cut list place switches the mode back to Compose', () => {
    const [a] = projectWithTwo();
    act(() => useUi.getState().setMode('build'));
    renderEditor();
    act(() => useDesign.setState({ placingItemId: a }));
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

  it('the peek row toggles peek and half', () => {
    renderEditor();
    const toggle = peekButton();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    act(() => toggle.click());
    expect(stop()).toBe('half');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    act(() => toggle.click());
    expect(stop()).toBe('peek');
  });

  it('Esc leaves the sheet open (it closes only the output card, ADR-288)', () => {
    localStorage.setItem('fb:canvas-coach', 'done');
    renderEditor();
    act(() => useUi.getState().askSheet('half'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(stop()).toBe('half');
  });

  it('the first-run hints are an open dialog on a first visit (EditorHints, ADR-289)', () => {
    renderEditor();
    expect(
      screen.getByRole('dialog', { name: 'Getting started', hidden: true }).hasAttribute('open'),
    ).toBe(true);
  });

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

describe('EditorWork peek text at 390 px (MU-04, ADR-312)', () => {
  it('piece, nothing selected', () => {
    renderEditor();
    expect(peekText()).toBe('Tap a space to edit it');
  });

  // The path and its Up one level were removed (user 2026-12-07); the peek text and the drawer title remain.
  it('piece, a space selected: the peek text and the drawer title name the space', () => {
    renderEditor();
    act(() => st().select(bays(st().design).bays[1]));
    expect(peekText()).toBe('Selected: Middle: Drawers');
    expect(drawerTitle()).toBe('Middle: Drawers');
  });

  it('project, nothing selected', () => {
    projectWithTwo();
    renderEditor();
    expect(peekText()).toBe('Kitchen: 2 pieces');
  });

  it('project, one piece selected', () => {
    const [a] = projectWithTwo();
    renderEditor();
    act(() => st().selectItem(a));
    expect(peekText()).toBe('Selected: Sideboard');
  });

  it('project, several pieces selected', () => {
    const ids = projectWithTwo();
    renderEditor();
    act(() => st().selectItems(ids));
    expect(peekText()).toBe('2 pieces selected');
  });

  it('project, drilled into a piece', () => {
    const [a] = projectWithTwo();
    renderEditor();
    act(() => st().selectItem(a));
    expect(st().drillItemId).toBe(a);
    act(() => st().select(bays(st().design).bays[1]));
    expect(peekText()).toBe('Selected: Sideboard › Middle: Drawers');
  });
});

describe('EditorWork at 1280 px (MU-04)', () => {
  beforeEach(() => stubWidth(DESKTOP));

  it('the desktop has no sheet handle and shows the selected space; a selection still sets the open state', () => {
    renderEditor();
    expect(screen.queryByRole('slider', { name: 'Resize the sheet' })).toBeNull();
    act(() => st().select(bays(st().design).bays[0]));
    expect(stop()).toBe('half');
    // The whole path was removed (user 2026-12-07); the drawer title names the space.
    expect(drawerTitle()).toBe('Left: Shelves');
  });
});
