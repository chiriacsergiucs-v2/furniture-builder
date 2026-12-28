// @vitest-environment jsdom
// Regression tests for the 2026-12-24 audit, batch T4: UI findings.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { listBands, listDecors } from '../src/persist/db';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { askConfirm, ConfirmHost } from '../src/ui/Confirm';
import { Elevation } from '../src/ui/Elevation';
import { PrintSheet } from '../src/ui/PrintSheet';
import { SettingsDialog } from '../src/ui/Settings';
import { StandsOn } from '../src/ui/StandsOn';
import { sayWithUndo } from '../src/ui/undoNotice';
import { useNesting } from '../src/ui/useNesting';

let calls = 0;
vi.mock('@furniture-builder/core/nesting', async (real) => {
  const m = await real<typeof import('@furniture-builder/core/nesting')>();
  return {
    ...m,
    nest: (job: Parameters<typeof m.nest>[0]) =>
      calls++ === 0 ? { ...m.nest(job), valid: false } : m.nest(job),
  };
});

const d = HTMLDialogElement.prototype;
d.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
d.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};
window.matchMedia ??= ((q: string) => ({
  matches: false,
  media: q,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as never;

const open = () => act(() => useDesign.getState().load(templates[0].create()));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useUi.setState({ notice: null, settingsOpen: false });
});

describe('A24-023: an invalid board does not shift the names of the later ones', () => {
  it('prints each cut page under its own board', async () => {
    open();
    // A thin back is a second board.
    act(() => useDesign.getState().updateCabinet({ backMaterialId: 'hdf3' }));
    const used = new Set(useDesign.getState().model.panels.map((p) => p.materialId));
    expect(used.size).toBeGreaterThan(1);
    calls = 0; // the first board's layout comes out invalid
    const { container } = render(<PrintSheet />);
    const names = [...container.querySelectorAll('.pr-sheet h3')].map(
      (h) => h.textContent!.split(' — ')[0],
    );
    const rows = [...container.querySelectorAll('tbody tr')].filter((tr) =>
      /invalid|nevalid/i.test(tr.textContent!),
    );
    expect(rows).toHaveLength(1);
    expect(names.length).toBeGreaterThan(0);
    const invalid = rows[0].querySelectorAll('td')[1].textContent!;
    expect(names).not.toContain(invalid);
  });
});

describe('A24-024: a notice with Undo goes away with the next edit', () => {
  const rename = (name: string) => act(() => useDesign.getState().rename(name));
  it('undoes the edit it speaks of, and only while that is the last one', () => {
    open();
    rename('First');
    let undo!: () => void;
    act(() => {
      undo = sayWithUndo({ ok: true, text: 'done' });
    });
    expect(useUi.getState().notice?.text).toBe('done');
    rename('Second');
    expect(useUi.getState().notice).toBeNull();
    act(() => undo());
    expect(useDesign.getState().design.name).toBe('Second');
    act(() => {
      undo = sayWithUndo({ ok: true, text: 'again' });
    });
    act(() => undo());
    expect(useDesign.getState().design.name).toBe('First');
  });
});

describe('A24-025: the confirm dialog is described by its question', () => {
  it('points aria-describedby at the message', () => {
    render(<ConfirmHost />);
    act(() => void askConfirm('Delete this piece?', { danger: true }));
    const id = screen.getByRole('dialog').getAttribute('aria-describedby')!;
    expect(document.getElementById(id)?.textContent).toContain('Delete this piece?');
  });
});

describe('A24-041: a notice is reachable while Settings is open', () => {
  it('shows it, with its Undo, inside the dialog', async () => {
    open();
    useUi.setState({ settingsOpen: true, notice: { ok: true, text: 'removed', undo: () => {} } });
    render(<SettingsDialog onWizard={() => {}} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('removed');
    expect(screen.getByRole('button', { name: 'Undo' }).closest('dialog')).toBe(dialog);
    // The dialog reads decors and bands on mount; finish that before the environment goes away.
    await act(async () => void (await Promise.all([listDecors(), listBands()])));
  });
});

describe('A24-056: the layout state is the same object between changes', () => {
  it('does not change identity on a rerender', () => {
    open();
    const { result, rerender } = renderHook(() => useNesting(false));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});

describe('A24-014: front view labels that cannot fit are not drawn', () => {
  it('drops a raised label wider than its space on a very small drawing', () => {
    open();
    const wide = render(<Elevation />);
    const all = wide.container.querySelectorAll('.el-label').length;
    expect(all).toBeGreaterThan(0);
    cleanup();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 40,
      height: 40,
      left: 0,
      top: 0,
      right: 40,
      bottom: 40,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const small = render(<Elevation />);
    expect(small.container.querySelectorAll('.el-label')).toHaveLength(0);
  });
});

describe('A24-076: Stands on, shared by the cabinet and corner editors', () => {
  it('hangs on brackets with the back set in by the rail gap', () => {
    const onChange = vi.fn();
    render(
      <StandsOn mount="floor" mountHeight={undefined} railGap={18} hint="" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Wall brackets' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ mount: 'wall', back: 'inset', backInset: 18 }),
    );
  });
});
