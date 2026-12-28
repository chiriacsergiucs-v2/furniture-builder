import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import * as dbm from '../src/persist/db';
import { flushAutosave, hasUnsaved, startAutosave, useSaveState } from '../src/store/autosave';
import { useDesign } from '../src/store/designStore';

// Audit 2026-12-24, batch B003, P1-05: a failed autosave is kept and written again.
const settle = () => new Promise((r) => setTimeout(r, 20));
let stop = () => {};
afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

describe('failed autosave (P1-05)', () => {
  it('keeps the edit, survives opening other work, and stores it on retry', async () => {
    const d = templates[0].create();
    await dbm.saveDesign(d);
    stop = startAutosave();
    await settle();
    useDesign.getState().load(d, { fromStorage: true });
    await settle();

    const broken = vi.spyOn(dbm, 'saveDesign').mockRejectedValue(new Error('quota'));
    const { design } = useDesign.getState();
    useDesign.setState({
      design: { ...design, name: 'Edited' },
      dirtyAt: Date.now(),
      pristine: false,
    });
    await settle();
    await flushAutosave();
    expect(useSaveState.getState().save).toBe('failed');
    expect(hasUnsaved(d.id)).toBe(true);

    useDesign.getState().load(templates[1].create(), { fromStorage: true });
    await settle();
    // Opened again from the old row: the kept edit comes back on screen.
    useDesign.getState().load(d, { fromStorage: true });
    await settle();
    expect(useDesign.getState().design.name).toBe('Edited');

    broken.mockRestore();
    await flushAutosave();
    expect((await dbm.loadDesign(d.id))?.name).toBe('Edited');
    expect(hasUnsaved(d.id)).toBe(false);
    expect(useSaveState.getState().save).toBe('saved');
  });
});
