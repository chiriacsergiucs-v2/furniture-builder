// @vitest-environment jsdom
// MU-04 part B (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; finding AUD-011;
// architecture-target.md section 5): contract tests for two channels the editor coordinates through the DOM, pinned as
// they are TODAY (documented and pinned, not replaced):
// 1. the `#sheet-slot` lookup: `Dialog` with `inSheet` (src/ui/Dialog.tsx) renders into the editor's `#sheet-slot`
//    (src/ui/shell/EditorWork.tsx) when the slot is there, the mode is Compose and the editor's <main> is shown, and asks
//    the sheet for full (and for half when it closes); otherwise it is the usual modal outside the slot;
// 2. the `dialog[open]` check: editor shortcuts (src/ui/editorShortcuts.ts, src/ui/shell/useEditorShortcuts.ts) and the
//    output card's Esc (EditorWork, ADR-288) do nothing while any <dialog open> is in the document, the sheet's own
//    dialog included. Since ADR-312 the phone has one editor, the sheet; the canvas editor's flag is gone.
//
// Browser only (not pinned here): how the sheet dialog looks and its height at full (CSS), and the real top layer and
// focus trap of `showModal` (jsdom has no showModal; it is stubbed below to set `open`).
import 'fake-indexeddb/auto';
// The full drawer (the old side of drawer groups, ADR-313): these checks find its blocks. Set before the app's modules
// load, since the flag is read once.
vi.hoisted(() => localStorage.setItem('fb:drawerGroups', 'off'));
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { useDesign } from '../src/store/designStore';
import { takeKeepSheetClosed, useUi } from '../src/store/uiStore';
import { Dialog } from '../src/ui/Dialog';
import { SettingsDialog } from '../src/ui/Settings';
import { EditorWork } from '../src/ui/shell/EditorWork';
import { useEditorShortcuts } from '../src/ui/shell/useEditorShortcuts';

vi.mock('../src/viewer/Viewer3D', () => ({ default: () => <div data-testid="viewer3d" /> }));

const PHONE = 390;
const DESKTOP = 1280;

function stubWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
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
  const d = HTMLDialogElement.prototype;
  d.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

const slot = () => document.getElementById('sheet-slot');
const stop = () => {
  const main = screen.getByRole('main', { hidden: true });
  if (main.classList.contains('sheet-full')) return 'full';
  return main.classList.contains('sheet-open') ? 'half' : 'peek';
};
const renderEditor = (active = true) =>
  render(
    <EditorWork
      active={active}
      onRender={() => {}}
      onCatalog={() => {}}
      onWizardToProject={() => {}}
    />,
  );

/** A Dialog opened after the editor mounted (the slot is looked up while the dialog renders). */
function Opener({ inSheet = true }: { inSheet?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open it
      </button>
      <Dialog inSheet={inSheet} open={open} onClose={() => setOpen(false)} title="Probe dialog">
        <p>Probe body</p>
      </Dialog>
    </>
  );
}
const openProbe = () => act(() => screen.getByRole('button', { name: 'Open it' }).click());
const probe = () => screen.getByRole('dialog', { name: 'Probe dialog', hidden: true });

beforeEach(() => {
  stubWidth(PHONE);
  takeKeepSheetClosed();
  localStorage.setItem('fb:canvas-coach', 'done');
  useUi.setState({ mode: 'compose', sheetAsk: null, settingsOpen: false });
  act(() => useDesign.getState().load(templates.find((x) => x.id === 'sideboard')!.create()));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});
// The dialogs' storage reads (fake-indexeddb answers on a later task) can still be pending when the last test ends. Let
// them settle before jsdom is torn down, or their setState throws "window is not defined" as an unhandled rejection
// (CI run 47640527776, test (2), from src/ui/Dialogs.tsx).
afterAll(() => new Promise<void>((r) => setTimeout(r, 100)));

describe('the #sheet-slot contract (MU-04, AUD-011)', () => {
  it.each([['the phone sheet']])(
    '%s: a dialog opened while it is mounted lands in #sheet-slot and asks for full, then half',
    () => {
      renderEditor();
      render(<Opener />);
      expect(slot()).not.toBeNull();
      expect(stop()).toBe('peek');
      openProbe();
      const dlg = probe();
      expect(slot()!.contains(dlg)).toBe(true);
      // The sheet form is a non-modal <dialog open>.
      expect(dlg.hasAttribute('open')).toBe(true);
      expect(stop()).toBe('full');
      act(() => within(dlg).getByRole('button', { name: 'Close' }).click());
      expect(screen.queryByRole('dialog', { name: 'Probe dialog', hidden: true })).toBeNull();
      expect(stop()).toBe('half');
    },
  );

  it('with no editor mounted there is no slot: the dialog is a modal outside it', () => {
    render(<Opener />);
    expect(slot()).toBeNull();
    openProbe();
    const dlg = probe();
    expect(dlg.closest('#sheet-slot')).toBeNull();
    expect(dlg.hasAttribute('open')).toBe(true);
    expect(useUi.getState().sheetAsk).toBeNull();
  });

  it('the slot is not used in the Cut list place (mode build)', () => {
    useUi.setState({ mode: 'build' });
    renderEditor();
    render(<Opener />);
    openProbe();
    expect(probe().closest('#sheet-slot')).toBeNull();
    expect(useUi.getState().sheetAsk).toBeNull();
  });

  it('the slot is not used while the editor page is hidden', () => {
    renderEditor(false);
    render(<Opener />);
    expect(slot()).not.toBeNull();
    openProbe();
    expect(probe().closest('#sheet-slot')).toBeNull();
  });

  it('a dialog without inSheet never uses the slot', () => {
    renderEditor();
    render(<Opener inSheet={false} />);
    openProbe();
    expect(probe().closest('#sheet-slot')).toBeNull();
    expect(stop()).toBe('peek');
  });

  it.each([
    [PHONE, true],
    [DESKTOP, false],
  ])(
    'Settings at %i px: in the sheet slot is %s (it passes inSheet only on a phone)',
    (width, inSlot) => {
      stubWidth(width);
      renderEditor();
      render(<SettingsDialog onWizard={() => {}} />);
      act(() => useUi.getState().setSettingsOpen(true));
      const dlg = screen.getByRole('dialog', { name: 'Settings: Sideboard', hidden: true });
      expect(slot()!.contains(dlg)).toBe(inSlot);
      expect(dlg.hasAttribute('open')).toBe(true);
    },
  );
});

describe('shortcuts are ignored while a dialog is open (dialog[open], MU-04)', () => {
  function Shortcuts() {
    useEditorShortcuts('editor');
    return null;
  }
  const press = (init: KeyboardEventInit) =>
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
      );
    });
  const renamed = () => {
    act(() => useDesign.getState().rename('Renamed'));
    expect(useDesign.getState().design.name).toBe('Renamed');
  };

  it('Ctrl+Z undoes with no dialog open', () => {
    render(<Shortcuts />);
    renamed();
    press({ key: 'z', ctrlKey: true });
    expect(useDesign.getState().design.name).toBe('Sideboard');
  });

  it('Ctrl+Z does nothing while a modal <dialog open> is in the document', () => {
    render(<Shortcuts />);
    render(<Opener inSheet={false} />);
    openProbe();
    renamed();
    press({ key: 'z', ctrlKey: true });
    expect(useDesign.getState().design.name).toBe('Renamed');
  });

  it('Ctrl+Z does nothing while a dialog is open in the phone sheet', () => {
    renderEditor();
    render(<Shortcuts />);
    render(<Opener />);
    openProbe();
    expect(slot()!.contains(probe())).toBe(true);
    renamed();
    press({ key: 'z', ctrlKey: true });
    expect(useDesign.getState().design.name).toBe('Renamed');
  });

  it('Esc goes up one level with no dialog open, and not while one is open', () => {
    render(<Shortcuts />);
    const prod = useDesign.getState().design.product;
    if (prod.kind !== 'cabinet') throw new Error('cabinet expected');
    const root = prod.params.interior;
    if (root.kind !== 'split') throw new Error('split expected');
    const bay = root.children[1].id;
    act(() => useDesign.getState().select(bay));
    press({ key: 'Escape' });
    // Up one level from a bay is the whole piece today (upOneLevel, parentOf on the model).
    expect(useDesign.getState().selectedId).toBeNull();
    act(() => useDesign.getState().select(bay));
    render(<Opener inSheet={false} />);
    openProbe();
    press({ key: 'Escape' });
    expect(useDesign.getState().selectedId).toBe(bay);
  });

  it('phone editor: Esc closes the output card, but not while a dialog is open (ADR-288, ADR-312)', () => {
    renderEditor();
    render(<Opener inSheet={false} />);
    const side = screen.getByRole('complementary', { name: 'Compose' });
    act(() => within(side).getByRole('button', { name: 'Parts' }).click());
    const card = () => screen.getByRole('main').classList.contains('out-lens');
    expect(card()).toBe(true);
    openProbe();
    press({ key: 'Escape' });
    expect(card()).toBe(true);
    act(() => within(probe()).getByRole('button', { name: 'Close' }).click());
    press({ key: 'Escape' });
    expect(card()).toBe(false);
  });
});
