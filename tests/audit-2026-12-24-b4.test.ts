// Regression tests for the 2026-12-24 audit, batch T4: persistence, sync, build and source findings.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { licenceNotices } from '../licences';
import { depthSlide } from '../src/ui/labelFloor';
import { fakeBackend, fakeServer } from '../src/online/fake';

const read = (path: string) => readFileSync(path, 'utf8');

/** An in-memory folder with the File System Access calls the backup uses; a class, so the handle can be stored. */
class MemDir {
  readonly kind = 'directory';
  dirs = new Map<string, MemDir>();
  files = new Map<string, string>();
  constructor(
    readonly name = 'backup',
    /** A file's reported size, when not its text's length. */
    readonly sizes = new Map<string, number>(),
  ) {}
  async getDirectoryHandle(n: string): Promise<MemDir> {
    if (!this.dirs.has(n)) this.dirs.set(n, new MemDir(n));
    return this.dirs.get(n)!;
  }
  async getFileHandle(n: string) {
    const { files, sizes } = this;
    return {
      kind: 'file',
      name: n,
      async getFile() {
        const text = files.get(n) ?? '';
        return { size: sizes.get(n) ?? text.length, text: async () => text };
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

async function freshVisit() {
  vi.resetModules();
  const dbm = await import('../src/persist/db');
  const backup = await import('../src/persist/backup');
  await dbm.db.delete();
  await dbm.db.open();
  return { dbm, backup };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('../src/persist/gltf');
});

describe('A24-028: restore from a backup folder', () => {
  const folderWith = async (files: Record<string, string>) => {
    const root = new MemDir();
    for (const [path, text] of Object.entries(files)) {
      const [dir, file] = path.split('/');
      (await root.getDirectoryHandle(dir)).files.set(file, text);
    }
    vi.stubGlobal('window', { showDirectoryPicker: async () => root });
    return root;
  };

  it('restores every table folder', async () => {
    const { dbm, backup } = await freshVisit();
    const { planBackup } = await import('@furniture-builder/core/backup');
    const d = templates[0].create();
    const files = planBackup({
      designs: [{ id: d.id, name: d.name, updatedAt: d.updatedAt, design: d }],
    });
    await folderWith(Object.fromEntries(files.map((f) => [f.path, f.text])));
    const plan = await backup.restoreFromFolder();
    expect(plan).not.toBe('cancelled');
    expect(await dbm.db.designs.count()).toBe(1);
  });

  it('refuses the whole folder when one file is over the limit: nothing is restored', async () => {
    const { dbm, backup } = await freshVisit();
    const { planBackup } = await import('@furniture-builder/core/backup');
    const d = templates[0].create();
    const [file] = planBackup({
      designs: [{ id: d.id, name: d.name, updatedAt: d.updatedAt, design: d }],
    });
    const root = await folderWith({ [file.path]: file.text, 'designs/huge.json': '{}' });
    root.dirs.get('designs')!.sizes.set('huge.json', 100_000_001);
    const plan = await backup.restoreFromFolder();
    if (plan === 'cancelled') throw new Error('cancelled');
    expect(plan.actions).toEqual([]);
    expect(plan.skipped[0]?.path).toBe('designs/huge.json');
    expect(await dbm.db.designs.count()).toBe(0);
  });
});

describe('A24-029: 3D model import and load', () => {
  const triangle = () => {
    const json = JSON.stringify({ asset: { version: '2.0' }, meshes: [{ primitives: [] }] });
    return new File([json], 'chair.gltf');
  };
  const reader = (size = { x: 1, y: 2, z: 0.5 }, triangles = 12) => {
    const parseGltf = vi.fn(async () => ({}));
    vi.doMock('../src/persist/gltf', () => ({
      parseGltf,
      addNormals: () => {},
      measure: () => ({ size, center: { x: 0, y: 1, z: 0 }, triangles }),
      thumbnail: async () => undefined,
    }));
    return parseGltf;
  };

  it('stores the model, and the stored one is read once', async () => {
    const parse = reader();
    const { dbm } = await freshVisit();
    const models = await import('../src/persist/models');
    const r = await models.importModelFile(triangle());
    if (!r.ok) throw new Error(r.problem);
    expect((await dbm.db.models.get(r.model.id))?.size).toEqual({ w: 1000, h: 2000, d: 500 });
    parse.mockClear();
    const scene = await models.loadModelScene(r.model.id);
    expect(scene?.size).toEqual([1, 2, 0.5]);
    await models.loadModelScene(r.model.id);
    expect(parse).toHaveBeenCalledTimes(1);
    expect(await models.loadModelScene('mdl-none')).toBeNull();
  });

  it('refuses a file over the size limit and a model with too many triangles, storing nothing', async () => {
    const { MODEL_LIMITS } = await import('@furniture-builder/core/model3d');
    reader({ x: 1, y: 1, z: 1 }, MODEL_LIMITS.triangles + 1);
    const { dbm } = await freshVisit();
    const models = await import('../src/persist/models');
    const big = { name: 'big.glb', size: MODEL_LIMITS.bytes + 1 } as File;
    expect((await models.importModelFile(big)).ok).toBe(false);
    expect((await models.importModelFile(triangle())).ok).toBe(false);
    expect(await dbm.db.models.count()).toBe(0);
  });
});

describe('A24-039: the Recently deleted purge reads a two-faced row as the app does', () => {
  it('purges an old "Open both sides" design saved without the current shape', async () => {
    const { dbm } = await freshVisit();
    const { repairTwoFaced } = await import('@furniture-builder/core/twoFaced');
    const { validateDesign } = await import('@furniture-builder/core/design');
    const d = templates[0].create();
    if (d.product.kind !== 'cabinet') throw new Error('cabinet template expected');
    d.product.params = { ...d.product.params, twoFaced: true, back: 'inset' } as never;
    const row = { id: d.id, name: d.name, updatedAt: d.updatedAt, design: d };
    expect(validateDesign(d).length).toBeGreaterThan(0);
    expect(validateDesign(repairTwoFaced(row).design)).toEqual([]);
    await dbm.db.recentlyDeleted.put({
      key: `designs:${d.id}`,
      table: 'designs',
      id: d.id,
      name: d.name,
      deletedAt: '2020-01-01T00:00:00.000Z',
      row,
    } as never);
    expect(await dbm.purgeRecentlyDeleted()).toBe(1);
  });
});

describe('A24-075: a kept file is copied aside before this device writes over it', () => {
  it('keeps the other device’s text when a row with the same path appears', async () => {
    const { dbm, backup } = await freshVisit();
    const root = new MemDir();
    const prices = await root.getDirectoryHandle('prices');
    prices.files.set('board_x.json', 'from another device');
    vi.stubGlobal('window', { showDirectoryPicker: async () => root });
    await backup.chooseFolder(async () => false);
    await backup.backupNow();
    await dbm.savePrice({ id: 'board_x', amount: 5 } as never);
    expect((await backup.backupNow()).error).toBeUndefined();
    expect(prices.files.get('board_x.json')).toContain('board_x');
    expect(prices.files.get('board_x.kept.json')).toBe('from another device');
    await backup.backupNow();
    expect(prices.files.get('board_x.kept.json')).toBe('from another device');
  });
});

describe('A24-073: sync when the connection comes back', () => {
  it('runs a sync on the online event and stops listening when stopped', async () => {
    vi.resetModules();
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    const client = await import('../src/online/client');
    const b = fakeBackend(fakeServer());
    client.setBackend(b);
    await b.signUp('me@example.com', 'secret-123456');
    const list = vi.spyOn(b, 'listRecords');
    client.startAutoSync();
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    list.mockClear();
    target.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(list).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    client.stopAutoSync();
    list.mockClear();
    target.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 50));
    expect(list).not.toHaveBeenCalled();
  });
});

describe('A24-022: third-party licence notices', () => {
  it('names the shipped code and fonts with their licence texts, not the app’s own packages', () => {
    const text = licenceNotices(process.cwd());
    for (const name of [
      'react@',
      'three@',
      'dexie@',
      '@fontsource/barlow@',
      'workbox-precaching@',
      'vite@',
      'vite-plugin-pwa@',
    ])
      expect(text).toContain(name);
    expect(text).toContain('SIL OPEN FONT LICENSE');
    expect(text).not.toContain('@furniture-builder/');
    expect(text).not.toContain('The package ships no licence text.');
  });
});

describe('A24-014: the depth tag', () => {
  it('stays at the right edge while both fit, and slides right when they would cover each other', () => {
    expect(depthSlide(2000, '2000', 50, 'D 560', 45, 100)).toBe(0);
    // Width hit ends at 200 + 150 / 2 = 275; the depth hit starts at 400 - 69.7 - 75 = 255.3.
    expect(depthSlide(400, '400', 40, 'D 560', 34, 150)).toBeCloseTo(19.7);
  });
});

describe('A24-042, A24-061, A24-066: source text', () => {
  it('lets a long button label wrap in a two-column row', () => {
    expect(read('src/styles.css')).toMatch(/\.split-actions > \.btn \{\s*white-space: normal;/);
  });
  it('names the Cut List button, not the retired Build & Preview', () => {
    for (const path of [
      'README.md',
      'packages/core/src/features.ts',
      'src/ui/shell/AppBar.tsx',
      'src/ui/shell/EditorWork.tsx',
      'src/styles.css',
    ])
      expect(read(path), path).not.toContain('Build & Preview');
  });
});
