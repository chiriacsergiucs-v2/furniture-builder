// @vitest-environment jsdom
// MU-04 (AUD-011): two channels of the editor that no import shows, pinned before the editor is split.
// 1. The sheet slot: `Dialog` with `inSheet` looks up `#sheet-slot` in the document at render time. Inside a visible
//    `<main>` in Compose it renders a non-modal `<dialog open>` in that slot (and asks the sheet for its full stop);
//    in every other case it is the usual modal dialog, outside the slot (ADR-247).
// 2. The dialog guard: an editor shortcut is ignored while a `dialog[open]` (or an open More menu) is in the document
//    (`editorShortcutAllowed`, `useEditorShortcuts`, ADR-198).
// Rendered directly, with the store preset; the slot is a plain element, as `EditorWork` renders it.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { makeItem, newProject } from '../src/core/project';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { Dialog } from '../src/ui/Dialog';
import { editorShortcutAllowed } from '../src/ui/editorShortcuts';
import { useEditorShortcuts } from '../src/ui/shell/useEditorShortcuts';

// jsdom has no modal dialog behaviour of its own: showModal opens it, as the browser does.
const dlg = HTMLDialogElement.prototype;
dlg.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
dlg.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

beforeEach(() => {
  act(() => useUi.setState({ mode: 'compose', sheetAsk: null }));
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

/** The editor's markup around the slot: `<main><aside><div id="sheet-slot"/></aside></main>`. */
function Editor({
  hidden = false,
  withSlot = true,
  inSheet = true,
  open = true,
}: {
  hidden?: boolean;
  withSlot?: boolean;
  inSheet?: boolean;
  open?: boolean;
}) {
  return (
    <>
      <main hidden={hidden}>
        <aside>{withSlot && <div id="sheet-slot" />}</aside>
      </main>
      <Dialog open={open} onClose={() => {}} title="Material" inSheet={inSheet}>
        <p>body</p>
      </Dialog>
    </>
  );
}

const slotOf = () => document.getElementById('sheet-slot');

/**
 * The editor first, with the dialog closed, then the dialog opened: as in the app, where `EditorWork` is mounted before
 * any dialog opens. `Dialog` reads the slot while it renders, so the slot has to exist by then.
 */
function mounted(props: Parameters<typeof Editor>[0] = {}) {
  const view = render(<Editor {...props} open={false} />);
  view.rerender(<Editor {...props} open />);
  return view;
}

describe('a dialog and the sheet slot', () => {
  it('lands in the slot, as a non-modal dialog, while the slot is in a shown <main> in Compose', () => {
    mounted();
    const d = screen.getByRole('dialog', { name: 'Material' });
    expect(slotOf()!.contains(d)).toBe(true);
    expect(d.className).toContain('sheet-dialog');
    expect(d.hasAttribute('open')).toBe(true);
  });

  it('asks the sheet for its full stop while open, and its half stop when it closes', () => {
    const view = mounted();
    expect(useUi.getState().sheetAsk?.stop).toBe('full');
    const n = useUi.getState().sheetAsk!.n;
    view.rerender(<Editor open={false} />);
    expect(useUi.getState().sheetAsk).toMatchObject({ stop: 'half', n: n + 1 });
  });

  it('renders nothing for a closed dialog while the slot is there', () => {
    const view = render(<Editor open={false} />);
    view.rerender(<Editor open={false} />);
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(useUi.getState().sheetAsk).toBeNull();
  });

  it('reads the slot while it renders: in the render that creates the slot it is still the modal dialog', () => {
    render(<Editor />);
    const d = screen.getByRole('dialog', { name: 'Material' });
    expect(slotOf()!.contains(d)).toBe(false);
    expect(d.className).not.toContain('sheet-dialog');
  });

  it('is the modal dialog, outside any slot, when there is no #sheet-slot', () => {
    const { container } = mounted({ withSlot: false });
    const d = screen.getByRole('dialog', { name: 'Material' });
    expect(slotOf()).toBeNull();
    expect(container.contains(d)).toBe(true);
    expect(d.className).not.toContain('sheet-dialog');
    expect(useUi.getState().sheetAsk).toBeNull();
  });

  it('is the modal dialog when inSheet is not asked, even with the slot there', () => {
    mounted({ inSheet: false });
    const d = screen.getByRole('dialog', { name: 'Material' });
    expect(slotOf()!.contains(d)).toBe(false);
    expect(d.className).not.toContain('sheet-dialog');
  });

  it('is the modal dialog outside Compose (the sheet is hidden there, ADR-241)', () => {
    act(() => useUi.setState({ mode: 'build' }));
    mounted();
    const d = screen.getByRole('dialog', { name: 'Material', hidden: true });
    expect(slotOf()!.contains(d)).toBe(false);
  });

  it('is the modal dialog when the editor page is hidden (the slot is in a hidden <main>)', () => {
    mounted({ hidden: true });
    const d = screen.getByRole('dialog', { name: 'Material' });
    expect(slotOf()!.contains(d)).toBe(false);
  });
});

describe('a shortcut while a dialog is open', () => {
  const key = (init: KeyboardEventInit) =>
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });

  it('editorShortcutAllowed: true on the editor page with no dialog open', () => {
    expect(editorShortcutAllowed(key({ key: 'a', ctrlKey: true }), 'editor')).toBe(true);
  });

  it('editorShortcutAllowed: false on any other page', () => {
    expect(editorShortcutAllowed(key({ key: 'a', ctrlKey: true }), 'projects')).toBe(false);
  });

  it('editorShortcutAllowed: false while a dialog[open] is in the document', () => {
    document.body.innerHTML = '<dialog open></dialog>';
    expect(editorShortcutAllowed(key({ key: 'a', ctrlKey: true }), 'editor')).toBe(false);
  });

  it('editorShortcutAllowed: a dialog that is not open does not stop it', () => {
    document.body.innerHTML = '<dialog></dialog>';
    expect(editorShortcutAllowed(key({ key: 'a', ctrlKey: true }), 'editor')).toBe(true);
  });

  it('editorShortcutAllowed: false while the More menu (details.more) is open', () => {
    document.body.innerHTML = '<details class="more" open></details>';
    expect(editorShortcutAllowed(key({ key: 'a', ctrlKey: true }), 'editor')).toBe(false);
  });

  it('editorShortcutAllowed: undo keys are cancelled, not run, while a dialog is open', () => {
    document.body.innerHTML = '<dialog open></dialog>';
    const e = key({ key: 'z', ctrlKey: true });
    expect(editorShortcutAllowed(e, 'editor')).toBe(false);
    expect(e.defaultPrevented).toBe(true);
  });

  it('editorShortcutAllowed: typing in a field is left alone', () => {
    document.body.innerHTML = '<input id="f" />';
    const f = document.getElementById('f')!;
    const e = key({ key: 'a', ctrlKey: true });
    f.dispatchEvent(e);
    expect(editorShortcutAllowed(e, 'editor')).toBe(false);
    expect(e.defaultPrevented).toBe(false);
  });

  function Shortcuts() {
    useEditorShortcuts('editor');
    return null;
  }
  function project() {
    const p = newProject('Keys');
    const items = ['sideboard', 'base-door'].map((id) =>
      makeItem(p, templates.find((x) => x.id === id)!.create()),
    );
    act(() => {
      useDesign.getState().openProject({ ...p, items });
      useDesign.getState().selectItem(null);
    });
    return items;
  }

  it('useEditorShortcuts: Ctrl+A selects every piece when no dialog is open', () => {
    const items = project();
    render(<Shortcuts />);
    act(() => {
      window.dispatchEvent(key({ key: 'a', ctrlKey: true }));
    });
    expect(useDesign.getState().selectedItemIds).toEqual(items.map((i) => i.id));
  });

  it('useEditorShortcuts: Ctrl+A is ignored while a dialog is open (in the sheet slot too)', () => {
    project();
    const view = render(
      <>
        <Shortcuts />
        <Editor open={false} />
      </>,
    );
    view.rerender(
      <>
        <Shortcuts />
        <Editor />
      </>,
    );
    expect(slotOf()!.querySelector('dialog[open]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(key({ key: 'a', ctrlKey: true }));
    });
    expect(useDesign.getState().selectedItemIds).toEqual([]);
  });

  it('useEditorShortcuts: Ctrl+A works again once the dialog has closed', () => {
    const items = project();
    const view = render(
      <>
        <Shortcuts />
        <Editor open={false} />
      </>,
    );
    view.rerender(
      <>
        <Shortcuts />
        <Editor />
      </>,
    );
    view.rerender(
      <>
        <Shortcuts />
        <Editor open={false} />
      </>,
    );
    act(() => {
      window.dispatchEvent(key({ key: 'a', ctrlKey: true }));
    });
    expect(useDesign.getState().selectedItemIds).toEqual(items.map((i) => i.id));
  });

  it('useEditorShortcuts: Esc does not go up a level while a dialog is open', () => {
    const items = project();
    act(() => useDesign.getState().selectItem(items[0].id));
    const view = render(
      <>
        <Shortcuts />
        <Editor />
      </>,
    );
    const up = vi.spyOn(useDesign.getState(), 'selectItem');
    act(() => {
      window.dispatchEvent(key({ key: 'Escape' }));
    });
    expect(up).not.toHaveBeenCalled();
    expect(useDesign.getState().selectedItemId).toBe(items[0].id);
    view.unmount();
  });
});
