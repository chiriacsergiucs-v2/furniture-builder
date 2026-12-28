// @vitest-environment jsdom
// MU-01 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, RC-10): characterization of the autosave and
// start-up reopen in SaveStatus, against the unchanged code. The library store is mocked, so the cases pin the calls
// the component makes, not what reaches IndexedDB. The case for a failed reopen pinned the old behaviour (AUD-001);
// MU-13 replaced it on the user's decision D1. The assistant-preview cases pin that `previewPlan`
// (src/store/assistantRun.ts), which commits on the live store and then restores it, leaves nothing to autosave.
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStatus } from '../src/ui/shell/SaveStatus';
import { flushAutosave, startAutosave } from '../src/store/autosave';
import { useDesign } from '../src/store/designStore';
import { previewPlan } from '../src/store/assistantRun';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import type { CabinetParams, Design } from '@furniture-builder/core/types';

const lib = vi.hoisted(() => ({
  lastDesignId: vi.fn<() => string | null>(() => null),
  lastProjectId: vi.fn<() => string | null>(() => null),
  loadDesign: vi.fn<(id: string) => Promise<Design | null>>(),
  loadProject: vi.fn<(id: string) => Promise<unknown>>(),
  rememberLast: vi.fn(),
  rememberLastProject: vi.fn(),
  saveDesign: vi.fn<(d: Design) => Promise<void>>(),
  saveProject: vi.fn<(p: unknown) => Promise<void>>(),
}));
vi.mock('../src/store/libraryStore', async (orig) => ({
  ...(await orig<typeof import('../src/store/libraryStore')>()),
  ...lib,
}));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const initial = useDesign.getState();
const placeholder = initial.design;
const piece = (id: string, name: string): Design => ({ ...placeholder, id, name });

/** One edit of the open piece, as the store records it. */
function edit(name: string) {
  const d = useDesign.getState().design;
  act(() => useDesign.setState({ design: { ...d, name }, dirtyAt: Date.now(), pristine: false }));
}

beforeEach(() => {
  vi.clearAllMocks();
  lib.lastDesignId.mockReturnValue(null);
  lib.lastProjectId.mockReturnValue(null);
  lib.loadDesign.mockResolvedValue(null);
  lib.loadProject.mockResolvedValue(null);
  lib.saveDesign.mockResolvedValue(undefined);
  lib.saveProject.mockResolvedValue(undefined);
  useDesign.setState({
    design: placeholder,
    dirtyAt: 0,
    pristine: false,
    project: null,
    projectDirtyAt: 0,
    templateEdit: null,
  });
});
/** The saver as the entry starts it (MU-12), and the badge that shows how it went. */
let stop: (() => void) | undefined;
function start() {
  act(() => {
    stop = startAutosave();
  });
  render(<SaveStatus shown />);
}
afterEach(() => {
  stop?.();
  cleanup();
});

describe('MU-01 SaveStatus: autosave and reopen (RC-10)', () => {
  it('writes nothing before the reopen of the last piece has settled', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockReturnValue(new Promise(() => {})); // never settles
    start();
    edit('Early edit');
    await wait(500);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.rememberLast).not.toHaveBeenCalled();
  });

  it('a fresh device saves nothing for the start-up placeholder, nor remembers its id', async () => {
    start();
    await wait(500);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    // The id of a piece that is never stored could not be reopened next start.
    expect(lib.rememberLast).not.toHaveBeenCalled();
    // The first edit saves it and remembers it.
    edit('A');
    await wait(500);
    expect(lib.saveDesign).toHaveBeenCalledTimes(1);
    expect(lib.rememberLast).toHaveBeenCalledWith(placeholder.id);
  });

  it('one write per burst of edits, after the last edit', async () => {
    const stored = piece('d1', 'Stored');
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(stored);
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('A');
    await wait(100);
    edit('B');
    await wait(100);
    edit('C');
    await wait(200);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    await waitFor(() => expect(lib.saveDesign).toHaveBeenCalledTimes(1));
    expect(lib.saveDesign.mock.calls[0][0].name).toBe('C');
    await wait(500);
    expect(lib.saveDesign).toHaveBeenCalledTimes(1);
  });

  it('an edit still waiting is written when another piece or project is opened, once', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(piece('d1', 'Stored'));
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('Last edit');
    await wait(50);
    act(() => useDesign.setState({ design: piece('d2', 'Other'), dirtyAt: 0, pristine: true }));
    await wait(10);
    expect(lib.saveDesign.mock.calls.map(([d]) => [d.id, d.name])).toEqual([['d1', 'Last edit']]);

    const open = (id: string, projectDirtyAt = 0) =>
      act(() =>
        useDesign.setState({ project: { id, name: id, items: [] } as never, projectDirtyAt }),
      );
    open('p1', 1);
    await wait(50);
    open('p2');
    await wait(600);
    expect(lib.saveProject.mock.calls.map(([p]) => (p as { id: string }).id)).toEqual(['p1']);
    expect(lib.saveDesign).toHaveBeenCalledTimes(1);
  });

  it('flushAutosave stores the waiting edit before it settles', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(piece('d1', 'Stored'));
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('Now');
    await act(() => flushAutosave());
    expect(lib.saveDesign.mock.calls.map(([d]) => d.name)).toEqual(['Now']);
    await wait(500);
    expect(lib.saveDesign).toHaveBeenCalledTimes(1);
  });

  it('a piece inside a project is not written to the library', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(piece('d1', 'Stored'));
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    act(() => useDesign.setState({ project: { id: 'p1', name: 'Project', items: [] } as never }));
    edit('In project');
    await wait(600);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.rememberLastProject).toHaveBeenLastCalledWith('p1');
  });

  it('a refused write shows the failed state and says why', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(piece('d1', 'Stored'));
    lib.saveDesign.mockRejectedValue(new Error('QuotaExceededError'));
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('Too big');
    expect(await screen.findByText('Not saved — browser storage unavailable')).toBeTruthy();
    expect(screen.getByRole('status').className).toContain('failed');
  });

  it.each([
    ['piece', 'lastDesignId', 'loadDesign'],
    ['project', 'lastProjectId', 'loadProject'],
  ] as const)(
    'a failed %s reopen writes nothing and keeps both pointers (MU-13, AUD-001)',
    async (_, pointer, loader) => {
      lib[pointer].mockReturnValue('x1');
      lib[loader].mockRejectedValue(new Error('UnknownError'));
      start();
      await waitFor(() => expect(lib[loader]).toHaveBeenCalledWith('x1'));
      await wait(600);
      expect(lib.saveDesign).not.toHaveBeenCalled();
      expect(lib.saveProject).not.toHaveBeenCalled();
      expect(lib.rememberLast).not.toHaveBeenCalled();
      expect(lib.rememberLastProject).not.toHaveBeenCalled();
      expect(useDesign.getState().pristine).toBe(true);
    },
  );
});

describe('MU-01 SaveStatus: the assistant preview writes nothing (RC-10 case 8)', () => {
  /** Run a preview inside `act` (it notifies the rendered component); whether the plan was valid. */
  const preview = (calls: Parameters<typeof previewPlan>[0]): boolean => {
    let ok = false;
    act(() => {
      ok = previewPlan(calls).ok;
    });
    return ok;
  };
  const resize = [{ action: 'resizePiece', args: { key: 'width', value: 1000 } }];
  const chest = (): Design => ({
    ...templates.find((x) => x.id === 'chest')!.create(),
    id: 'd1',
    name: 'Stored',
  });

  it('on an open piece: a preview followed by the 400 ms delay writes nothing and moves no pointer', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(chest());
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    await wait(50);
    const before = useDesign.getState();
    expect(before.pristine).toBe(true);
    expect(preview(resize)).toBe(true);
    // The store is back to the state before the preview, the same objects.
    expect(useDesign.getState().design).toBe(before.design);
    expect(useDesign.getState().dirtyAt).toBe(before.dirtyAt);
    expect(useDesign.getState().pristine).toBe(true);
    await wait(600);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.saveProject).not.toHaveBeenCalled();
    expect(lib.rememberLast.mock.calls.every(([id]) => id === 'd1')).toBe(true);
    // The only project pointer call is the start-up one (no project open), before the preview.
    expect(lib.rememberLastProject.mock.calls).toEqual([[null]]);
  });

  it('on an open piece with an unsaved edit: only the pre-preview document is written, once', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(chest());
    start();
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('Edited by hand');
    expect(preview(resize)).toBe(true);
    await wait(600);
    expect(lib.saveDesign).toHaveBeenCalledTimes(1);
    const saved = lib.saveDesign.mock.calls[0][0];
    expect(saved.name).toBe('Edited by hand');
    expect((saved.product.params as CabinetParams).width).toBe(
      (chest().product.params as CabinetParams).width,
    );
    expect(lib.rememberLast.mock.calls.every(([id]) => id === 'd1')).toBe(true);
  });

  it('on an open project: a preview followed by the 400 ms delay writes nothing and moves no pointer', async () => {
    const base: Project = { ...newProject('Stored project'), id: 'p1' };
    const a = makeItem(base, templates.find((x) => x.id === 'chest')!.create());
    const stored: Project = { ...base, items: [a] };
    lib.lastProjectId.mockReturnValue('p1');
    lib.loadProject.mockResolvedValue(stored);
    start();
    await waitFor(() => expect(useDesign.getState().project?.id).toBe('p1'));
    await wait(50);
    const before = useDesign.getState();
    expect(before.projectDirtyAt).toBe(0);
    expect(preview([{ action: 'resizeItem', args: { id: a.id, key: 'width', value: 900 } }])).toBe(
      true,
    );
    expect(useDesign.getState().project).toBe(before.project);
    expect(useDesign.getState().projectDirtyAt).toBe(0);
    await wait(600);
    expect(lib.saveProject).not.toHaveBeenCalled();
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.rememberLastProject.mock.calls.every(([id]) => id === 'p1')).toBe(true);
    expect(lib.rememberLast).not.toHaveBeenCalled();
  });
});
