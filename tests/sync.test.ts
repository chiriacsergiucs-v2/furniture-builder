import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RemoteRecord } from '@furniture-builder/core/account';
import {
  newShareId,
  shareIdFrom,
  shareLink,
  trashDaysLeft,
  trashList,
} from '@furniture-builder/core/account';
import { templates } from '@furniture-builder/core/design';
import {
  contentHash,
  planSync,
  type AccountLink,
  type LocalItem,
} from '@furniture-builder/core/sync';
import { db, saveDesign, saveImage, saveTemplate } from '../src/persist/db';
import { templateFromDesign } from '@furniture-builder/core/catalog/local';
import { fakeBackend, fakeServer } from '../src/online/fake';
import * as client from '../src/online/client';

const A = 'acct-a';
const item = (id: string, body: unknown = { id, v: 1 }): LocalItem => ({
  table: 'designs',
  id,
  name: id,
  body,
  bodySchema: 3,
  hash: contentHash(body),
});
const remote = (id: string, revision: number, deletedAt: string | null = null): RemoteRecord => ({
  id,
  kind: 'design',
  name: id,
  body: {},
  bodySchema: 3,
  revision,
  updatedAt: '2026',
  deletedAt,
});
const link = (
  localId: string,
  remoteId: string,
  revision: number,
  syncedHash: string,
): AccountLink => ({
  accountId: A,
  table: 'designs',
  localId,
  remoteId,
  revision,
  syncedHash,
});

describe('planSync (ADR-129)', () => {
  it('uploads a new item, updates a changed one, pulls a newer record, keeps both on a conflict', () => {
    const n = item('new');
    const changed = item('ch', { v: 2 });
    const same = item('same');
    const both = item('both', { v: 9 });
    const acts = planSync(
      [n, changed, same, both],
      [remote('r-ch', 1), remote('r-same', 2), remote('r-both', 3)],
      [
        link('ch', 'r-ch', 1, 'old'),
        link('same', 'r-same', 1, same.hash),
        link('both', 'r-both', 2, 'old'),
      ],
      A,
    );
    expect(acts.map((a) => `${a.type}:${'item' in a ? a.item.id : a.link.localId}`)).toEqual([
      'create:new',
      'update:ch',
      'pull:same',
      'conflict:both',
    ]);
  });

  it('a deleted item trashes its record; a trashed record leaves the item here; device-only is skipped', () => {
    const kept = item('kept');
    const acts = planSync(
      [kept, item('only')],
      [remote('r-gone', 1), remote('r-kept', 1, '2026-10-01')],
      [
        link('deleted', 'r-gone', 1, 'h'),
        link('kept', 'r-kept', 1, kept.hash),
        { accountId: A, table: 'designs', localId: 'only', deviceOnly: true },
      ],
      A,
    );
    expect(acts.map((a) => a.type)).toEqual(['unlink', 'trash']);
  });

  it('ignores other accounts’ links', () => {
    const i = item('x');
    const acts = planSync([i], [], [{ ...link('x', 'r', 1, i.hash), accountId: 'other' }], A);
    expect(acts.map((a) => a.type)).toEqual(['create']);
  });

  it('fuzz: no plan replaces an item changed here, and no action deletes a saved item', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let n = 0; n < 3000; n++) {
      const locals: LocalItem[] = [];
      const remotes: RemoteRecord[] = [];
      const links: AccountLink[] = [];
      for (let i = 0; i < 6; i++) {
        const it = item(`l${i}`, { v: Math.floor(rnd() * 3) });
        if (rnd() < 0.8) locals.push(it);
        if (rnd() < 0.7) {
          const rev = 1 + Math.floor(rnd() * 3);
          if (rnd() < 0.8) remotes.push(remote(`r${i}`, rev, rnd() < 0.15 ? '2026' : null));
          links.push({
            ...link(`l${i}`, `r${i}`, 1 + Math.floor(rnd() * 3), rnd() < 0.5 ? it.hash : 'x'),
            deviceOnly: rnd() < 0.1,
          });
        }
      }
      for (const a of planSync(locals, remotes, links, A)) {
        if (a.type === 'pull') expect(a.item.hash).toBe(a.link.syncedHash);
        expect(['create', 'update', 'pull', 'conflict', 'trash', 'unlink']).toContain(a.type);
      }
    }
  });
});

describe('share links (ADR-132, ADR-138)', () => {
  it('ids are 22 base64url characters from 128 random bits; links are fragments', () => {
    const id = newShareId();
    expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(newShareId()).not.toBe(id);
    const url = shareLink('https://x.github.io/furniture-builder/#projects', id);
    expect(url).toBe(`https://x.github.io/furniture-builder/#share=${id}`);
    expect(shareIdFrom(`#share=${id}`)).toBe(id);
    expect(shareIdFrom('#share=short')).toBeNull();
    expect(shareIdFrom('#open=abc')).toBeNull();
  });
});

describe('sync engine with a fake server (ADR-129, ADR-137)', () => {
  beforeEach(async () => {
    client.stopAutoSync();
    await db.designs.clear();
    await db.templates.clear();
    await db.accountLinks.clear();
  });

  const signedIn = async () => {
    const server = fakeServer();
    const b = fakeBackend(server);
    client.setBackend(b);
    const r = await b.signUp('me@example.com', 'secret-123');
    if (!r.ok) throw new Error(r.error);
    return { b, server, user: r.user };
  };

  it('first sign-in uploads every saved piece silently (G-224); the badge reads In your account', async () => {
    const { server, user } = await signedIn();
    const d1 = templates[0].create();
    const d2 = templates[1].create();
    await saveDesign(d1);
    await saveDesign(d2);
    await client.sync();
    expect(server.records.size).toBe(2);
    let st: client.SyncStatus | undefined;
    const off = client.onSyncStatus((s) => (st = s));
    off();
    expect(st!.items[`designs:${d1.id}`]).toBe('in-account');
    expect(st!.waiting).toBe(0);
    expect(await db.accountLinks.where('accountId').equals(user.id).count()).toBe(2);
  });

  it('offline edits stay here and upload when back (G-225); the local row is never lost', async () => {
    const { server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    server.offline = true;
    await saveDesign({ ...d, name: 'Edited offline' });
    await client.sync();
    expect((await db.designs.get(d.id))?.name).toBe('Edited offline');
    expect([...server.records.values()][0].name).not.toBe('Edited offline');
    server.offline = false;
    await client.sync();
    expect([...server.records.values()][0].name).toBe('Edited offline');
  });

  it('a change on another device while this one changed too keeps both (G-226)', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    const rec = [...server.records.values()][0];
    await b.saveRecord({
      id: rec.id,
      kind: 'design',
      name: 'Other device',
      body: { ...d, name: 'Other device' },
      bodySchema: 3,
      baseRevision: rec.revision,
    });
    await saveDesign({ ...d, name: 'This device' });
    await client.sync();
    const names = (await db.designs.toArray()).map((r) => r.name).sort();
    expect(names).toEqual(['Other device (from your account)', 'This device']);
    expect(server.records.size).toBe(2);
    expect([...server.records.values()].map((r) => r.name).sort()).toEqual([
      'Other device',
      'This device',
    ]);
    let st: client.SyncStatus | undefined;
    client.onSyncStatus((x) => (st = x))();
    expect(st!.conflicts).toEqual(['This device']); // still reported after the second round
  });

  it('an unchanged item takes the account’s newer revision', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    const rec = [...server.records.values()][0];
    await b.saveRecord({
      id: rec.id,
      kind: 'design',
      name: 'Newer',
      body: { ...d, name: 'Newer' },
      bodySchema: 3,
      baseRevision: rec.revision,
    });
    await client.sync();
    expect((await db.designs.get(d.id))?.name).toBe('Newer');
    expect(await db.designs.count()).toBe(1);
  });

  it('deleting here moves the record to the account Trash (G-228); Keep on this device only removes it from the account', async () => {
    const { server, user } = await signedIn();
    const d1 = templates[0].create();
    const d2 = templates[1].create();
    await saveDesign(d1);
    await saveDesign(d2);
    await client.sync();
    await db.designs.delete(d1.id);
    await client.sync();
    expect([...server.records.values()].filter((r) => r.deletedAt)).toHaveLength(1);
    await client.setDeviceOnly(user.id, 'designs', d2.id, true);
    await client.sync();
    expect([...server.records.values()].filter((r) => !r.deletedAt)).toHaveLength(0);
    expect(await db.designs.get(d2.id)).toBeDefined(); // the device copy stays
    let st: client.SyncStatus | undefined;
    client.onSyncStatus((s) => (st = s))();
    expect(st!.items[`designs:${d2.id}`]).toBe('device-only');
  });

  it('a record not on this device is listed and opens as a validated, linked copy; an invalid one is refused', async () => {
    const { b } = await signedIn();
    const d = templates[0].create();
    await b.saveRecord({ kind: 'design', name: d.name, body: d, bodySchema: 3 });
    await b.saveRecord({
      kind: 'design',
      name: 'Broken',
      body: { schemaVersion: 99 },
      bodySchema: 3,
    });
    await client.sync();
    let st: client.SyncStatus | undefined;
    client.onSyncStatus((s) => (st = s))();
    expect(st!.elsewhere.map((r) => r.name).sort()).toEqual(['Broken', d.name].sort());
    const good = await client.openFromAccount(st!.elsewhere.find((r) => r.name === d.name)!);
    expect(good.ok).toBe(true);
    const bad = await client.openFromAccount(st!.elsewhere.find((r) => r.name === 'Broken')!);
    expect(bad.ok).toBe(false);
    expect(await db.designs.count()).toBe(1);
  });

  it('a linked piece or template this app cannot read is left alone: not trashed, not overwritten (ADR-012)', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    const pic = {
      id: 'pic-held',
      name: 'p',
      type: 'image/png',
      width: 1,
      height: 1,
      bytes: new Uint8Array([1]).buffer,
      createdAt: '2026',
    };
    await saveImage(pic);
    d.materials[0].image = { id: pic.id, name: 'p', tileLength: 100, tileWidth: 100 };
    await saveDesign(d);
    const x = templateFromDesign(templates[0].create(), {
      name: 'My chest',
      function: 'storage',
      rooms: ['bedroom'],
    } as never);
    await saveTemplate(x);
    await client.sync();
    expect(server.records.size).toBe(3);
    const links = await db.accountLinks.toArray();
    // As a row written by a newer version of the app reads here.
    const newer = { ...d, schemaVersion: 99 };
    await db.designs.put({ id: d.id, name: d.name, updatedAt: 'x', design: newer as never });
    await db.templates.put({
      id: x.id,
      updatedAt: 'x',
      template: { newer: true } as never,
    });
    // The account copy changed too: it must not come down over the unreadable row.
    const rec = [...server.records.values()].find((r) => r.kind === 'design')!;
    await b.saveRecord({
      id: rec.id,
      kind: 'design',
      name: 'Other device',
      body: { ...d, name: 'Other device' },
      bodySchema: 3,
      baseRevision: rec.revision,
    });
    await client.sync();
    expect([...server.records.values()].filter((r) => r.deletedAt)).toEqual([]);
    expect((await db.designs.get(d.id))?.design).toEqual(newer);
    expect(await db.designs.count()).toBe(1);
    expect(await db.accountLinks.toArray()).toEqual(links);
  });

  it('share link: created for an account item, opened by anyone, stopped by the owner (ADR-138)', async () => {
    const { server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    const made = await client.createShare('designs', d.id);
    if (!made.ok) throw new Error(made.error);
    const viewer = fakeBackend(server); // another person, not signed in
    expect((await viewer.openShare(made.share.id))?.name).toBe(d.name);
    await client.stopShare(made.share.id);
    expect(await viewer.openShare(made.share.id)).toBeNull();
    expect((await client.openShare(made.share.id)).ok).toBe(false);
  });

  it('a share link with oversized content is refused, not opened (S5)', async () => {
    const { server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    const made = await client.createShare('designs', d.id);
    if (!made.ok) throw new Error(made.error);
    // The content comes from someone else: more shelves than any piece may hold.
    const rec = [...server.records.values()][0];
    rec.body = { ...d, product: { kind: 'shelves', count: 6000 } };
    const opened = await client.openShare(made.share.id);
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.error).toContain('was not opened');
  });

  it('sign out keeps this device’s copies by default and removes them on request (G-227)', async () => {
    const { user } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    await client.signOut(user.id, false);
    expect(await db.designs.count()).toBe(1);
    const { user: u2 } = await signedIn();
    const d2 = templates[1].create();
    await saveDesign(d2);
    await client.sync();
    expect(await client.signOut(u2.id, true)).toBe(0);
    expect(await db.designs.get(d2.id)).toBeUndefined();
    expect(await db.designs.get(d.id)).toBeDefined(); // the other account's copy is not touched
  });

  it('sign out with removal keeps a copy whose last changes are not in the account yet', async () => {
    const { user } = await signedIn();
    const [synced, edited] = [templates[0].create(), templates[1].create()];
    await saveDesign(synced);
    await saveDesign(edited);
    await client.sync();
    await saveDesign({ ...edited, name: 'Edited offline' });
    expect(await client.signOut(user.id, true)).toBe(1);
    expect(await db.designs.get(synced.id)).toBeUndefined();
    expect((await db.designs.get(edited.id))?.name).toBe('Edited offline');
  });

  it('sign out with removal keeps a row this app cannot read, and counts it (ADR-012)', async () => {
    const { user } = await signedIn();
    const [readable, held] = [templates[0].create(), templates[1].create()];
    await saveDesign(readable);
    await saveDesign(held);
    await client.sync();
    // As a row written by a newer version of the app reads here.
    const newer = { ...held, schemaVersion: 99 };
    await db.designs.put({ id: held.id, name: held.name, updatedAt: 'x', design: newer as never });
    expect(await client.signOut(user.id, true)).toBe(1);
    expect(await db.designs.get(readable.id)).toBeUndefined();
    expect((await db.designs.get(held.id))?.design).toEqual(newer);
  });

  it('export my data gives the account’s items; delete my account removes them all (ADR-130)', async () => {
    const { server, user } = await signedIn();
    await saveDesign(templates[0].create());
    await client.sync();
    const z = await client.exportMyData();
    expect(z.blob.size).toBeGreaterThan(100);
    expect((await client.deleteMyAccount(user.id)).ok).toBe(true);
    expect(server.records.size).toBe(0);
    expect(server.users.size).toBe(0);
    expect(await db.designs.count()).toBe(1); // this device's rows stay
  });

  it('a local template saved here opens on a second device equal except its id (ADR-137)', async () => {
    const { b } = await signedIn();
    const t = templateFromDesign(templates[0].create(), {
      name: 'My chest',
      function: 'storage',
      rooms: ['bedroom'],
    } as never);
    await saveTemplate(t);
    await client.sync();
    // The second device: nothing saved, same account.
    await db.templates.clear();
    await db.accountLinks.clear();
    const rec = (await b.listRecords()).find((r) => r.kind === 'template')!;
    const r = await client.openFromAccount(rec);
    if (!r.ok) throw new Error(r.error);
    const back = await db.templates.get(r.id);
    expect({ ...back!.template, id: 'x' }).toEqual({ ...t, id: 'x' });
  });

  it('the account Trash lists a deleted piece and Restore brings it back with its trashed pictures (G-279)', async () => {
    const { b, server } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    await db.designs.delete(d.id);
    await client.sync();
    const trash = await client.listTrash();
    expect(trash.map((r) => r.name)).toEqual([d.name]);
    await client.restoreFromTrash(trash[0].id);
    await client.sync();
    expect([...server.records.values()].filter((r) => r.deletedAt)).toHaveLength(0);
    expect(await client.listTrash()).toEqual([]);
    let st: client.SyncStatus | undefined;
    client.onSyncStatus((s) => (st = s))();
    expect(st!.elsewhere.map((r) => r.name)).toEqual([d.name]); // open it from "In your account"
    expect(await db.designs.count()).toBe(0); // nothing on this device changes

    const pic = await b.saveRecord({
      kind: 'image',
      name: 'p',
      body: { id: 'pic-1' },
      bodySchema: 1,
    });
    const other = await b.saveRecord({
      kind: 'image',
      name: 'q',
      body: { id: 'pic-2' },
      bodySchema: 1,
    });
    const piece = await b.saveRecord({
      kind: 'design',
      name: 'With picture',
      body: { parts: [{ image: { id: 'pic-1' } }] },
      bodySchema: 3,
    });
    if (!pic.ok || !other.ok || !piece.ok) throw new Error('save failed');
    for (const r of [pic, other, piece]) await b.trashRecord(r.record.id, true);
    await client.restoreFromTrash(piece.record.id);
    await client.sync();
    expect(server.records.get(piece.record.id)!.deletedAt).toBeNull();
    expect(server.records.get(pic.record.id)!.deletedAt).toBeNull();
    expect(server.records.get(other.record.id)!.deletedAt).not.toBeNull(); // not used by it
  });

  it('accounts on one device: another account’s copies are hidden, device-only items are not (ADR-142)', async () => {
    const { user } = await signedIn();
    const d = templates[0].create();
    await saveDesign(d);
    await client.sync();
    expect([...(await client.otherAccountsItems('someone-else'))]).toEqual([`designs:${d.id}`]);
    expect((await client.otherAccountsItems(user.id)).size).toBe(0);
  });
});

describe('account Trash helpers (G-279)', () => {
  const day = 864e5;
  const at = Date.parse('2026-12-01T12:00:00Z');
  it('days left round up over the 7 days and reach 0 when due; a bad date reads 0', () => {
    const del = new Date(at).toISOString();
    expect(trashDaysLeft(del, at)).toBe(7);
    expect(trashDaysLeft(del, at + 1)).toBe(7);
    expect(trashDaysLeft(del, at + 6.5 * day)).toBe(1);
    expect(trashDaysLeft(del, at + 7 * day)).toBe(0);
    expect(trashDaysLeft(del, at + 9 * day)).toBe(0);
    expect(trashDaysLeft('not a date', at)).toBe(0);
  });
  it('lists trashed pieces and templates not yet due, newest first, without pictures', () => {
    const iso = (d: number) => new Date(at - d * day).toISOString();
    const list = trashList(
      [
        remote('live', 1),
        remote('old', 1, iso(3)),
        remote('new', 1, iso(1)),
        remote('due', 1, iso(8)),
        { ...remote('pic', 1, iso(1)), kind: 'image' },
        { ...remote('tpl', 1, iso(2)), kind: 'template' },
      ],
      at,
    );
    expect(list.map((r) => r.id)).toEqual(['new', 'tpl', 'old']);
  });
});
