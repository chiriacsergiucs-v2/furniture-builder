import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeRow } from '@furniture-builder/core/backup';
import { templates } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import * as client from '../src/online/client';
import { fakeBackend, fakeServer } from '../src/online/fake';
import { db, saveDesign, saveImage } from '../src/persist/db';
import { useDesign } from '../src/store/designStore';
import { editorHooks } from '../src/store/syncEditor';

const during = vi.hoisted(() => ({ encode: async () => {} }));

// A canvas is needed to redraw a picture; the test keeps its bytes.
vi.mock('../src/persist/images', async (real) => ({
  ...(await real<typeof import('../src/persist/images')>()),
  encodePicture: async (bytes: ArrayBuffer, type: string) => {
    await during.encode();
    return { ok: true, bytes, type, width: 1, height: 1, color: '#000000' };
  },
}));

// Audit 2026-12-24, batch B003: account sync.
beforeEach(async () => {
  client.stopAutoSync();
  client.setEditorHooks(null);
  await db.designs.clear();
  await db.images.clear();
  await db.accountLinks.clear();
});

async function signedIn() {
  const server = fakeServer();
  const b = fakeBackend(server);
  client.setBackend(b);
  const r = await b.signUp('me@example.com', 'secret-123456');
  if (!r.ok) throw new Error(r.error);
  return { b, server, user: r.user };
}

/** One synced piece, then a newer version of it from another device. */
async function changedElsewhere() {
  const s = await signedIn();
  const d = templates[0].create();
  await saveDesign(d);
  await client.sync();
  const rec = [...s.server.records.values()][0];
  const other = { ...d, name: 'Other device' };
  await s.b.saveRecord({
    id: rec.id,
    kind: 'design',
    name: other.name,
    body: other,
    bodySchema: other.schemaVersion,
    baseRevision: rec.revision,
  });
  return { ...s, d, rec };
}
const rowNames = async () => (await db.designs.toArray()).map((r) => r.name).sort();
const edit = (patch: Partial<Design>) =>
  useDesign.setState((s) => ({
    design: { ...s.design, ...patch },
    dirtyAt: Date.now(),
    pristine: false,
  }));

describe('a pull and the open editor (P1-06)', () => {
  it('shows the pulled version in the open piece', async () => {
    const { d } = await changedElsewhere();
    useDesign.getState().load(d, { fromStorage: true });
    client.setEditorHooks(editorHooks);
    await client.sync();
    expect(useDesign.getState().design.name).toBe('Other device');
  });

  it('does not pull over unsaved edits; once saved they are kept beside the account version', async () => {
    const { d, server } = await changedElsewhere();
    useDesign.getState().load(d, { fromStorage: true });
    edit({ name: 'This screen' });
    client.setEditorHooks({ ...editorHooks, flush: async () => {} });
    await client.sync();
    expect(useDesign.getState().design.name).toBe('This screen');
    await saveDesign(useDesign.getState().design);
    await client.sync();
    expect(await rowNames()).toEqual(['Other device (from your account)', 'This screen']);
    expect(server.records.size).toBe(2);
  });
});

describe('an edit saved while a sync runs (P1-07)', () => {
  it('is not overwritten by the pull', async () => {
    const { d, b } = await changedElsewhere();
    const list = b.listRecords.bind(b);
    let saved = false;
    b.listRecords = async () => {
      // After the local rows were read, before the pull stores.
      await new Promise((r) => setTimeout(r, 20));
      if (!saved) {
        saved = true;
        await saveDesign({ ...d, name: 'Saved during the sync' });
      }
      return list();
    };
    await client.sync();
    expect(await rowNames()).toEqual(['Other device (from your account)', 'Saved during the sync']);
  });
});

const picture = (id: string) => ({
  id,
  name: id,
  type: 'image/png',
  width: 1,
  height: 1,
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer,
  createdAt: '2026',
});
const withPicture = (d: Design, id: string): Design => {
  const out = structuredClone(d);
  out.materials[0].image = { id, name: id, tileLength: 100, tileWidth: 100 };
  return out;
};

describe('a picture another account item uses (P1-08)', () => {
  it('is not trashed with the last piece here that used it, and is once nothing uses it', async () => {
    const { b, server } = await signedIn();
    await saveImage(picture('pic-shared'));
    const d = withPicture(templates[0].create(), 'pic-shared');
    await saveDesign(d);
    await client.sync();
    const other = await b.saveRecord({
      kind: 'design',
      name: 'Elsewhere',
      body: withPicture(templates[1].create(), 'pic-shared'),
      bodySchema: 3,
    });
    if (!other.ok) throw new Error('save failed');
    await db.designs.delete(d.id);
    await db.images.delete('pic-shared');
    await client.sync();
    const image = () => [...server.records.values()].find((r) => r.kind === 'image')!;
    expect(image().deletedAt).toBeNull();
    await b.trashRecord(other.record.id, true);
    await client.sync();
    expect(image().deletedAt).not.toBeNull();
  });
});

describe('pictures added on another device (P1-09)', () => {
  it('come with a pull, and on a later sync when uploaded after it', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    const rec = [...server.records.values()][0];
    const upload = (id: string) => {
      const { bytes, ...rest } = picture(id);
      const body = JSON.parse(encodeRow({ ...rest, bytes }));
      return b.saveRecord({ kind: 'image', name: id, body, bodySchema: 1 });
    };
    const two = withPicture(d, 'pic-first');
    two.materials[1].image = { id: 'pic-late', name: 'l', tileLength: 100, tileWidth: 100 };
    await upload('pic-first');
    await b.saveRecord({
      id: rec.id,
      kind: 'design',
      name: two.name,
      body: two,
      bodySchema: 3,
      baseRevision: rec.revision,
    });
    await client.sync();
    expect(await db.images.get('pic-first')).toBeDefined();
    await upload('pic-late');
    await client.sync();
    expect(await db.images.get('pic-late')).toBeDefined();
    expect([...server.records.values()].filter((r) => r.kind === 'image')).toHaveLength(2);
  });
});

describe('an edit saved while a pull fetches its pictures (audit run 7)', () => {
  it('is not overwritten by the pull', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    const rec = [...server.records.values()][0];
    const { bytes, ...rest } = picture('pic-slow');
    const body = JSON.parse(encodeRow({ ...rest, bytes }));
    await b.saveRecord({ kind: 'image', name: 'pic-slow', body, bodySchema: 1 });
    const other = { ...withPicture(d, 'pic-slow'), name: 'Other device' };
    await b.saveRecord({
      id: rec.id,
      kind: 'design',
      name: other.name,
      body: other,
      bodySchema: 3,
      baseRevision: rec.revision,
    });
    let saved = false;
    during.encode = async () => {
      if (saved) return;
      saved = true;
      await saveDesign({ ...d, name: 'Saved during the fetch' });
    };
    await client.sync();
    during.encode = async () => {};
    expect(saved).toBe(true);
    expect(await rowNames()).toEqual([
      'Other device (from your account)',
      'Saved during the fetch',
    ]);
  });
});
