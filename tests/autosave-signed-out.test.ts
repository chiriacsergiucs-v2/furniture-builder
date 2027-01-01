// @vitest-environment jsdom
// ADR-142: a signed-out reload does not reopen the piece of an account that is not signed in.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { db, lastDesignId, rememberLast, saveAccountLink, saveDesign } from '../src/persist/db';
import { startAutosave } from '../src/store/autosave';
import { useDesign } from '../src/store/designStore';

const settle = () => new Promise((r) => setTimeout(r, 50));
let stop = () => {};
afterEach(async () => {
  stop();
  localStorage.clear();
  await db.designs.clear();
  await db.accountLinks.clear();
});

/** A stored piece that was the last one open, then a reload signed out. */
async function reload(owner?: string) {
  const d = { ...templates[0].create(), name: 'Piece of account A' };
  await saveDesign(d);
  if (owner)
    await saveAccountLink({
      accountId: owner,
      table: 'designs',
      localId: d.id,
      remoteId: 'r1',
    } as never);
  rememberLast(d.id);
  stop = startAutosave();
  await settle();
  return d;
}

describe('reload signed out (ADR-142)', () => {
  it('does not open another account’s piece, and keeps the pointer for signing back in', async () => {
    const d = await reload('a');
    expect(useDesign.getState().design.id).not.toBe(d.id);
    expect(useDesign.getState().design.name).not.toBe('Piece of account A');
    expect(lastDesignId()).toBe(d.id);
    expect((await db.designs.toArray()).map((r) => r.id)).toEqual([d.id]);
  });
  it('still opens a piece that belongs to no account', async () => {
    const d = await reload();
    expect(useDesign.getState().design.id).toBe(d.id);
  });
});
