// ADR-322: the Android app's own backup folder. Work that Android cleared is offered from it, and until the user has
// answered nothing writes over the only copy.
import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { createDevice, SAFETY_COPY, type DevicePlugin } from '@furniture-builder/android-bridge';
import { templates } from '@furniture-builder/core/design';
import {
  backupNow,
  backupZip,
  flushAutoBackup,
  lastBackup,
  lostWork,
  releaseSafetyCopy,
  restoreSafetyCopy,
} from '../src/persist/backup';
import { db, saveDesign } from '../src/persist/db';
import { browserPlatform, setPlatform } from '../src/shared/platform';

const files = new Map<string, string>();
const under = (dir = '') =>
  [...files]
    .filter(([p]) => p.startsWith(dir && `${dir}/`))
    .map(([p, text]) => [p.slice(dir ? dir.length + 1 : 0), text] as const);
const plugin = {
  folderAllowed: () => Promise.resolve({ allowed: true }),
  listFolder: ({ dir }) =>
    Promise.resolve({
      entries: dir
        ? under(dir).map(([name, text]) => ({ name, directory: false, size: text.length }))
        : [...new Set(under().map(([p]) => p.split('/')[0]))].map((name) => ({
            name,
            directory: true,
            size: 0,
          })),
    }),
  makeFolder: () => Promise.resolve(),
  readFolderFile: ({ dir, file }) => Promise.resolve({ text: files.get(`${dir}/${file}`)! }),
  writeFolderFile: ({ dir, file, text }) => Promise.resolve(void files.set(`${dir}/${file}`, text)),
  deleteFolderFile: ({ dir, file }) => Promise.resolve(void files.delete(`${dir}/${file}`)),
} as Partial<DevicePlugin> as DevicePlugin;

const designs = () => [...files.keys()].filter((p) => p.startsWith('designs/'));
beforeEach(() => {
  setPlatform({
    ...browserPlatform,
    folder: {
      safetyCopy: createDevice(plugin).folder(SAFETY_COPY),
      pick: vi.fn(),
      revive: () => undefined,
      chosen: vi.fn(),
    },
  });
});

it('keeps a copy without a chosen folder, holds it while work is missing, and brings it back', async () => {
  const design = templates[0].create();
  await saveDesign(design);
  expect(await lostWork()).toBe(0);
  expect((await backupNow()).error).toBeUndefined();
  expect(designs()).toHaveLength(1);

  // Android clears the database.
  await Promise.all(db.tables.map((table) => table.clear()));
  expect(await lostWork()).toBe(1);
  // A backup before the answer: the copy stays.
  await backupNow();
  expect(designs()).toHaveLength(1);

  await restoreSafetyCopy();
  expect((await db.designs.toArray()).map((r) => r.design.name)).toEqual([design.name]);
  expect(await lostWork()).toBe(0);
});

it('holds the copy after new work was saved, until the user answered', async () => {
  const old = designs();
  await Promise.all(db.tables.map((table) => table.clear()));
  // The question was dismissed, a new piece drawn, and the app started again: nothing remembers but the database.
  const fresh = templates[2].create();
  await saveDesign(fresh);
  await backupNow();
  expect(designs()).toEqual(old);
  expect(await lostWork()).toBe(1);
  await restoreSafetyCopy();
  expect(await lostWork()).toBe(0);
  await backupNow();
  expect(designs()).toHaveLength(2);
});

it('offers a copy that holds anything the user made, not only designs', async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  const before = new Map(files);
  files.clear();
  files.set('decors/d1.json', '{}');
  expect(await lostWork()).toBe(1);
  files.clear();
  for (const [k, v] of before) files.set(k, v);
});

it('leaves in the copy what a restore could not bring back', async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  files.set('designs/broken.json', '{"not":"a design"}');
  const plan = await restoreSafetyCopy();
  expect(plan!.skipped.map((s) => s.path)).toEqual(['designs/broken.json']);
  await backupNow();
  await backupNow();
  expect(files.get('designs/broken.json')).toBe('{"not":"a design"}');
  files.delete('designs/broken.json');
});

it('never counts the copy inside the app as the last backup', async () => {
  await db.settings.clear();
  await releaseSafetyCopy();
  expect((await backupNow()).error).toBeUndefined();
  expect(await lastBackup()).toBeUndefined();
});

it('brings the copy up to date with a save made this instant', async () => {
  const last = templates[3].create();
  await saveDesign(last);
  await flushAutoBackup();
  expect([...files.values()].some((x) => x.includes(last.id))).toBe(true);
});

it('starts the copy anew once the user dropped the old one', async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  expect(await lostWork()).toBeGreaterThan(0);
  await releaseSafetyCopy();
  const other = templates[1].create();
  await saveDesign(other);
  await backupNow();
  expect(designs().map((p) => JSON.parse(files.get(p)!).name ?? files.get(p))).toHaveLength(1);
  expect(files.get(designs()[0])).toContain(other.name);
});

it('a .zip counts as the last backup only once it is saved', async () => {
  const last = async () =>
    (await db.settings.toArray()).find(
      (s) => /backup/i.test(s.key) && /items/.test(JSON.stringify(s.value)),
    );
  await db.settings.clear();
  const zip = await backupZip();
  expect(await last()).toBeUndefined();
  await zip.saved();
  expect(await last()).toBeTruthy();
});
