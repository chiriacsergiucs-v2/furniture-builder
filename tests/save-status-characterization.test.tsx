// @vitest-environment jsdom
// MU-01 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, RC-10): characterization of the autosave and
// start-up reopen in SaveStatus, against the unchanged code. The library store is mocked, so the cases pin the calls
// the component makes, not what reaches IndexedDB. The case for a failed reopen pins today's behaviour (AUD-001);
// MU-13 changes it on the user's decision.
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SaveStatus } from '../src/ui/shell/SaveStatus';
import { useDesign } from '../src/store/designStore';
import type { Design } from '../src/core/types';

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
vi.mock('../src/store/versions', () => ({ keepSessionVersion: vi.fn(async () => null) }));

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
afterEach(cleanup);

describe('MU-01 SaveStatus: autosave and reopen (RC-10)', () => {
  it('writes nothing before the reopen of the last piece has settled', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockReturnValue(new Promise(() => {})); // never settles
    render(<SaveStatus shown />);
    edit('Early edit');
    await wait(500);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.rememberLast).not.toHaveBeenCalled();
  });

  it('a fresh device saves nothing for the start-up placeholder, but remembers its id', async () => {
    render(<SaveStatus shown />);
    await wait(500);
    expect(lib.saveDesign).not.toHaveBeenCalled();
    expect(lib.rememberLast).toHaveBeenCalledWith(placeholder.id);
  });

  it('one write per burst of edits, after the last edit', async () => {
    const stored = piece('d1', 'Stored');
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(stored);
    render(<SaveStatus shown />);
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

  it('a piece inside a project is not written to the library', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockResolvedValue(piece('d1', 'Stored'));
    render(<SaveStatus shown />);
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
    render(<SaveStatus shown />);
    await waitFor(() => expect(useDesign.getState().design.id).toBe('d1'));
    edit('Too big');
    expect(await screen.findByText('Not saved — browser storage unavailable')).toBeTruthy();
    expect(screen.getByRole('status').className).toContain('failed');
  });

  it('a failed reopen remembers and saves the start-up placeholder (pins AUD-001)', async () => {
    lib.lastDesignId.mockReturnValue('d1');
    lib.loadDesign.mockRejectedValue(new Error('UnknownError'));
    render(<SaveStatus shown />);
    await waitFor(() => expect(lib.saveDesign).toHaveBeenCalled());
    expect(lib.rememberLast).toHaveBeenCalledWith(placeholder.id);
    expect(lib.saveDesign.mock.calls[0][0].id).toBe(placeholder.id);
  });
});
