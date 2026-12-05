import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { db, saveDesign } from '../src/persist/db';
import { fakeBackend, fakeServer } from '../src/online/fake';
import * as client from '../src/online/client';
import { useDesign } from '../src/store/designStore';
import { importDocument } from '../src/ui/shell/importFile';

// MU-08 (architecture audit 2026-12-04, AUD-019): what two catch-all handlers answer, recorded on the code before it
// changed (the sync status was decided by matching the error's text; the import had one `try` around every step) and
// passing unchanged after.

describe('sync status after a failed sync (src/online/client.ts)', () => {
  beforeEach(async () => {
    client.stopAutoSync();
    await db.designs.clear();
    await db.templates.clear();
    await db.accountLinks.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    client.setBackend(null);
  });

  const signedIn = async () => {
    const server = fakeServer();
    const b = fakeBackend(server);
    client.setBackend(b);
    const r = await b.signUp('me@example.com', 'secret-123');
    if (!r.ok) throw new Error(r.error);
    await saveDesign(templates[0].create());
    return { b, server };
  };
  const statusAfterSync = async () => {
    let st: client.SyncStatus | undefined;
    const off = client.onSyncStatus((s) => (st = s));
    await client.sync();
    off();
    return { state: st!.state, error: st!.error };
  };

  it('is `offline` when the backend fails like a lost connection', async () => {
    const { server } = await signedIn();
    server.offline = true;
    expect(await statusAfterSync()).toEqual({
      state: 'offline',
      error: 'Check your connection and try again.',
    });
  });

  it('is `error` for any other failure, with its message', async () => {
    const { b } = await signedIn();
    b.listRecords = async () => {
      throw new Error('Something went wrong. Try again.');
    };
    expect(await statusAfterSync()).toEqual({
      state: 'error',
      error: 'Something went wrong. Try again.',
    });
  });

  it('is `offline` for any failure while the browser reports no network', async () => {
    const { b } = await signedIn();
    b.listRecords = async () => {
      throw new Error('Something went wrong. Try again.');
    };
    vi.stubGlobal('navigator', { onLine: false });
    expect(await statusAfterSync()).toEqual({
      state: 'offline',
      error: 'Something went wrong. Try again.',
    });
  });

  it('is `idle` again after a sync that works', async () => {
    const { server } = await signedIn();
    server.offline = true;
    await client.sync();
    server.offline = false;
    expect((await statusAfterSync()).state).toBe('idle');
  });
});

describe('importing a document whose steps fail (src/ui/shell/importFile.ts)', () => {
  const STORAGE = 'That file could not be saved on this device.';
  const design = () => JSON.parse(JSON.stringify(templates[0].create())) as unknown;
  const real = { load: useDesign.getState().load };
  beforeEach(async () => {
    await db.designs.clear();
  });
  afterEach(() => {
    useDesign.setState(real);
    vi.restoreAllMocks();
  });

  it('opens a valid design as a new saved copy', async () => {
    expect(await importDocument(design())).toEqual({ opened: true });
    expect(await db.designs.count()).toBe(1);
  });

  it("recorded: when the open step throws, the answer is today's storage message, although the copy was saved", async () => {
    useDesign.setState({
      load: () => {
        throw new Error('open failed');
      },
    });
    expect(await importDocument(design())).toEqual({
      opened: false,
      message: { ok: false, text: STORAGE },
    });
    expect(await db.designs.count()).toBe(1);
  });

  it('when the save fails the answer is the storage message and nothing is opened', async () => {
    const load = vi.fn();
    useDesign.setState({ load });
    vi.spyOn(db.designs, 'put').mockRejectedValue(new Error('quota'));
    expect(await importDocument(design())).toEqual({
      opened: false,
      message: { ok: false, text: STORAGE },
    });
    expect(load).not.toHaveBeenCalled();
  });

  it('a document that is not valid is refused before anything is stored', async () => {
    const r = await importDocument({ nonsense: true });
    expect(r.opened).toBe(false);
    expect(r.message?.text).toMatch(/^That file is not a valid design: /);
    expect(await db.designs.count()).toBe(0);
  });
});
