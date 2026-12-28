// ADR-311 (D8, G-665): the backup carries settings, bands, Recently deleted and account links. A new backup restores
// all four; an older backup without them restores as before; the settings of this device's own backup are never
// written or restored; an incremental folder backup picks up a changed row of each new table.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** An in-memory folder with the File System Access calls the backup uses (as in tests/backup-session.test.ts). */
class MemDir {
  readonly kind = 'directory';
  dirs = new Map<string, MemDir>();
  files = new Map<string, string>();
  constructor(readonly name = 'backup') {}
  async getDirectoryHandle(n: string): Promise<MemDir> {
    if (!this.dirs.has(n)) this.dirs.set(n, new MemDir(n));
    return this.dirs.get(n)!;
  }
  async getFileHandle(n: string) {
    const files = this.files;
    return {
      kind: 'file',
      name: n,
      async getFile() {
        return { text: async () => files.get(n) ?? '' };
      },
      async createWritable() {
        let text = '';
        return {
          async write(d: string) {
            text = d;
          },
          async close() {
            files.set(n, text);
          },
        };
      },
    };
  }
  async removeEntry(n: string) {
    this.files.delete(n);
  }
  async *values() {
    for (const d of this.dirs.values()) yield d;
    for (const n of [...this.files.keys()]) yield await this.getFileHandle(n);
  }
  async queryPermission() {
    return 'granted' as const;
  }
}
const folderFiles = (root: MemDir) =>
  Object.fromEntries(
    [...root.dirs.values()].flatMap((d) =>
      [...d.files.entries()].map(([n, text]) => [`${d.name}/${n}`, text]),
    ),
  );

const NEW_TABLES = ['settings', 'bands', 'recentlyDeleted', 'accountLinks'] as const;
const HEAD = 'manufacturer,type,code,decor,name,thickness,width,color';

/** A fresh visit: fresh modules (backup cache, dirty set) and an empty database. */
async function freshVisit() {
  vi.resetModules();
  const dbm = await import('../src/persist/db');
  const backup = await import('../src/persist/backup');
  const core = await import('@furniture-builder/core/backup');
  const events = await import('../src/persist/events');
  const { templates } = await import('@furniture-builder/core/design');
  const { parseBandList } = await import('@furniture-builder/core/materials');
  await dbm.db.delete();
  await dbm.db.open();
  const band = (code: string, list = 'bands.csv') =>
    parseBandList(`${HEAD}\nEgger,ABS,${code},,Band ${code},1,22,#ffffff`, list).bands;
  return { dbm, backup, core, events, templates, band };
}
type Visit = Awaited<ReturnType<typeof freshVisit>>;

/** One row in each of the four tables, and a design the link and the deleted item name. */
async function seed({ dbm, templates, band }: Visit) {
  const kept = templates[0].create();
  const gone = templates[1].create();
  await dbm.saveDesign(kept);
  await dbm.saveDesign(gone);
  await dbm.moveToRecentlyDeleted('designs', gone.id, new Date('2026-12-01T10:00:00Z'));
  await dbm.setSetting('backup-reminder-days', 14);
  await dbm.replaceBands(band('B1'));
  await dbm.saveAccountLink({
    accountId: 'acc-1',
    table: 'designs',
    localId: kept.id,
    remoteId: 'rec-1',
    revision: 3,
    syncedHash: 'h1',
  });
  return { kept, gone };
}

/** Every row of the four tables, as stored. */
const newRows = async ({ dbm }: Visit) =>
  Object.fromEntries(
    await Promise.all(NEW_TABLES.map(async (n) => [n, await dbm.db.table(n).toArray()] as const)),
  );

const noPictures = async () => ({ ok: false as const, problem: 'no pictures in this test' });

describe('the backup carries settings, bands, Recently deleted and account links (ADR-311)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('a new backup restored on an empty device brings the four tables back', async () => {
    const v = await freshVisit();
    await seed(v);
    const before = await newRows(v);
    const files = v.core.planBackup(await v.backup.readTables());
    for (const n of NEW_TABLES)
      expect(
        files.some((f) => f.path.startsWith(`${n}/`)),
        n,
      ).toBe(true);

    await Promise.all(v.dbm.db.tables.map((t) => t.clear()));
    const plan = await v.backup.restoreFiles(files, noPictures);
    expect(plan.skipped).toEqual([]);
    expect(await newRows(v)).toEqual(before);
    expect(await v.dbm.getSetting('backup-reminder-days')).toBe(14);
    expect((await v.dbm.listRecentlyDeleted()).map((r) => r.key)).toHaveLength(1);
    expect(await v.dbm.listBands()).toHaveLength(1);

    // Restored again: everything is already saved, nothing is added twice.
    const again = await v.backup.restoreFiles(files, noPictures);
    expect(again.actions).toEqual([]);
    expect(again.identical).toBe(files.length);
  });

  it('an older backup without the four tables restores exactly as before', async () => {
    const v = await freshVisit();
    await seed(v);
    const all = v.core.planBackup(await v.backup.readTables());
    const old = all.filter((f) => !NEW_TABLES.some((n) => f.path.startsWith(`${n}/`)));
    expect(old.length).toBeLessThan(all.length);
    const designs = await v.dbm.db.designs.toArray();

    await Promise.all(v.dbm.db.tables.map((t) => t.clear()));
    const plan = await v.backup.restoreFiles(old, noPictures);
    expect(plan.skipped).toEqual([]);
    expect(plan.actions.map((a) => a.table)).toEqual(['designs']);
    expect(await v.dbm.db.designs.toArray()).toEqual(designs);
    for (const n of NEW_TABLES) expect(await v.dbm.db.table(n).count(), n).toBe(0);
  });

  it("the settings of this device's own backup are never written to a backup nor restored", async () => {
    const v = await freshVisit();
    const excluded = Object.keys(v.core.DEVICE_SETTINGS);
    expect(excluded.sort()).toEqual(
      [
        'backup-folder',
        'backup-kept',
        'backup-status',
        'persist-asked',
        'safety-copy-kept',
        'safety-copy-owned',
        'first-save-at',
        'last-change-at',
        'backup-reminder-later-at',
        'device-notice-dismissed-at',
      ].sort(),
    );
    class Handle {
      readonly kind = 'directory';
      name = 'folder';
    }
    for (const k of excluded) await v.dbm.setSetting(k, k === 'backup-folder' ? new Handle() : 'x');
    await v.dbm.setSetting('backup-reminder-days', 7);
    const files = v.core.planBackup(await v.backup.readTables());
    expect(files.filter((f) => f.path.startsWith('settings/')).map((f) => f.path)).toEqual([
      'settings/backup-reminder-days.json',
    ]);
    // A value that is not plain JSON, as a folder handle read back in a browser, is left out under any key. (The
    // test database clones a class into a plain object, so this is checked on the plan.)
    expect(
      v.core
        .planBackup({
          settings: [
            { key: 'a-handle', value: new Handle() },
            { key: 'n', value: 1 },
          ],
        })
        .map((f) => f.path),
    ).toEqual(['settings/n.json']);

    // A hand-made backup file for one of them is skipped, with the reason; the stored status is untouched.
    await v.dbm.db.settings.clear();
    await v.dbm.setSetting('backup-status', { at: 'mine', items: 1 });
    const plan = await v.backup.restoreFiles(
      [
        {
          path: 'settings/backup-status.json',
          text: '{"key":"backup-status","value":{"at":"old","items":9}}',
        },
        {
          path: 'settings/backup-reminder-days.json',
          text: '{"key":"backup-reminder-days","value":7}',
        },
      ],
      noPictures,
    );
    expect(plan.skipped).toEqual([
      { path: 'settings/backup-status.json', reason: "a setting of this device's backup" },
    ]);
    expect(await v.dbm.getSetting('backup-status')).toEqual({ at: 'mine', items: 1 });
    expect(await v.dbm.getSetting('backup-reminder-days')).toBe(7);
  });

  it('an account link comes back only with the item it names, restored under its own id', async () => {
    const v = await freshVisit();
    const d = v.templates[0].create();
    const link = (localId: string, table = 'designs') =>
      v.core.encodeRow({ accountId: 'acc-1', table, localId, remoteId: `rec-${localId}` });
    const files = [
      { path: `designs/${d.id}.json`, text: JSON.stringify(d) },
      { path: 'accountLinks/a.json', text: link(d.id) },
      { path: 'accountLinks/b.json', text: link('not-here') },
      { path: 'accountLinks/c.json', text: link('img-1', 'images') },
      {
        path: 'accountLinks/d.json',
        text: '{"accountId":"acc-1","table":"projects","localId":"x"}',
      },
    ];
    const plan = await v.backup.restoreFiles(files, noPictures);
    expect(plan.skipped.map((s) => s.path)).toEqual([
      'accountLinks/d.json',
      'accountLinks/b.json',
      'accountLinks/c.json',
    ]);
    expect(await v.dbm.allAccountLinks()).toEqual([
      { accountId: 'acc-1', table: 'designs', localId: d.id, remoteId: `rec-${d.id}` },
    ]);

    // On a device that already has the design under that id, the restored copy gets a new id: no link.
    await v.dbm.db.accountLinks.clear();
    const changed = { ...d, name: 'Changed here' };
    await v.dbm.db.designs.put({
      id: d.id,
      name: changed.name,
      updatedAt: d.updatedAt,
      design: changed,
    });
    const second = await v.backup.restoreFiles(files.slice(0, 2), noPictures);
    expect(second.actions.map((a) => a.table)).toEqual(['designs']);
    expect(second.skipped.map((s) => s.path)).toEqual(['accountLinks/a.json']);
    expect(await v.dbm.db.accountLinks.count()).toBe(0);
  });

  it('a change to a row of each of the four tables is marked for the next backup, with no change reported', async () => {
    const v = await freshVisit();
    const seen: string[] = [];
    const off = v.events.onSavedChange((c) => seen.push(c.table));
    v.events.takeDirty();
    try {
      await v.dbm.setSetting('backup-reminder-days', 3);
      await v.dbm.setSetting('backup-status', { at: 'x', items: 0 }); // this device's own: not marked
      await v.dbm.replaceBands(v.band('B9'));
      await v.dbm.db.recentlyDeleted.put({
        key: 'designs:x',
        table: 'designs',
        id: 'x',
        name: 'x',
        deletedAt: '2026',
        row: { id: 'x' } as never,
      });
      await v.dbm.deleteForever('designs:x');
      await v.dbm.saveAccountLink({ accountId: 'a', table: 'designs', localId: 'l1' });
      await new Promise((r) => setTimeout(r, 10));
    } finally {
      off();
    }
    const dirty = v.events.takeDirty();
    expect([...(dirty.get('settings') ?? [])]).toEqual(['backup-reminder-days']);
    expect(dirty.get('bands')?.size).toBe(1);
    expect([...(dirty.get('recentlyDeleted') ?? [])]).toEqual(['designs:x']);
    expect([...(dirty.get('accountLinks') ?? [])]).toEqual([
      JSON.stringify(['a', 'designs', 'l1']),
    ]);
    expect(seen).toEqual([]);
  });

  it('an incremental folder backup picks up a changed row of each of the four tables', async () => {
    const v = await freshVisit();
    const root = new MemDir();
    vi.stubGlobal('window', { showDirectoryPicker: async () => root });
    await v.backup.chooseFolder();
    const { kept } = await seed(v);
    expect((await v.backup.backupNow()).error).toBeUndefined(); // the first backup of the visit reads everything

    const p = v.templates[2].create();
    await v.dbm.saveDesign(p);
    await v.dbm.setSetting('backup-reminder-days', 30);
    await v.dbm.replaceBands(v.band('B2', 'other.csv'));
    await v.dbm.moveToRecentlyDeleted('designs', p.id, new Date('2026-12-05T10:00:00Z'));
    await v.dbm.saveAccountLink({
      accountId: 'acc-1',
      table: 'designs',
      localId: kept.id,
      remoteId: 'rec-1',
      revision: 4,
      syncedHash: 'h2',
    });
    const status = await v.backup.backupNow();
    expect(status.error).toBeUndefined();

    const full = v.core.planBackup(await v.backup.readTables());
    expect(status.items).toBe(full.length);
    const files = folderFiles(root);
    expect(files).toEqual(Object.fromEntries(full.map((f) => [f.path, f.text])));
    const text = (dir: string) =>
      Object.entries(files)
        .filter(([path]) => path.startsWith(`${dir}/`))
        .map(([, t]) => t)
        .join('\n');
    expect(text('settings')).toContain('30');
    expect(text('bands')).toContain('other.csv');
    expect(text('bands')).not.toContain('bands.csv');
    expect(text('recentlyDeleted')).toContain(`designs:${p.id}`);
    expect(text('accountLinks')).toContain('"h2"');
  });
});
