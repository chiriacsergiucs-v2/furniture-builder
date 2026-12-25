// Full audit 2026-12-24, fix batch B001: P1-01, P6-07, P1-04, P1-22, P6-12 (folder and .zip backup).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Delays each write. Outside the folder: the chosen handle is stored in IndexedDB, which cannot clone a promise. */
let hold: Promise<void> = Promise.resolve();
/** An in-memory folder; `failWrites` refuses that many writes, `permission` is what it answers. */
class Mem {
  permission: 'granted' | 'prompt' = 'granted';
  asked = 0;
  failWrites = 0;
}
class MemDir {
  readonly kind = 'directory';
  dirs = new Map<string, MemDir>();
  files = new Map<string, string>();
  constructor(
    readonly name = 'backup',
    readonly ctl = new Mem(),
  ) {}
  async getDirectoryHandle(n: string): Promise<MemDir> {
    if (!this.dirs.has(n)) this.dirs.set(n, new MemDir(n, this.ctl));
    return this.dirs.get(n)!;
  }
  async getFileHandle(n: string) {
    const { files, ctl } = this;
    return {
      kind: 'file',
      name: n,
      async getFile() {
        return { text: async () => files.get(n) ?? '' };
      },
      async createWritable() {
        if (ctl.failWrites > 0) {
          ctl.failWrites--;
          throw new Error('disk full');
        }
        let text = '';
        return {
          async write(d: string) {
            text = d;
          },
          async close() {
            await hold;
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
    this.ctl.asked++;
    return this.ctl.permission;
  }
}
const folderFiles = (root: MemDir) =>
  Object.fromEntries(
    [...root.dirs.values()].flatMap((d) =>
      [...d.files.entries()].map(([n, text]) => [`${d.name}/${n}`, text]),
    ),
  );
const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** One tab: fresh modules over the same stored data. */
async function tab() {
  vi.resetModules();
  return {
    dbm: await import('../src/persist/db'),
    backup: await import('../src/persist/backup'),
    core: await import('../src/core/backup'),
    zip: await import('../src/core/zip'),
    templates: (await import('../src/core/design')).templates,
  };
}
async function freshVisit() {
  const v = await tab();
  await v.dbm.db.delete();
  await v.dbm.db.open();
  return v;
}
async function withFolder() {
  const v = await freshVisit();
  const root = new MemDir();
  vi.stubGlobal('window', { showDirectoryPicker: async () => root });
  await v.backup.chooseFolder();
  return { ...v, root };
}
const full = async (v: Awaited<ReturnType<typeof tab>>) =>
  Object.fromEntries(v.core.planBackup(await v.backup.readTables()).map((f) => [f.path, f.text]));

beforeEach(() => {
  vi.stubGlobal('window', {});
  hold = Promise.resolve();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('P1-01 piece templates restore from a backup', () => {
  it('a stored (wrapped) template row comes back', async () => {
    const v = await freshVisit();
    const { templateFromDesign } = await import('../src/core/catalog/local');
    const t = templateFromDesign(v.templates[0].create(), {
      name: 'My chest',
      function: 'storage',
      rooms: ['bedroom'],
    } as never);
    await v.dbm.saveTemplate(t);
    const files = v.core.planBackup(await v.backup.readTables());
    await v.dbm.db.templates.clear();
    const plan = await v.backup.restoreFiles(files);
    expect(plan.skipped).toEqual([]);
    expect(await v.dbm.listTemplates()).toEqual([t]);
  });
});

describe('P6-07 a cut or damaged backup .zip is reported', () => {
  it.each([
    ['mid-entry', 0.6],
    ['in the central directory', 0.98],
  ])('cut %s', async (_name, part) => {
    const v = await freshVisit();
    await v.dbm.saveDesign(v.templates[0].create());
    await v.dbm.saveDesign(v.templates[1].create());
    const bytes = new Uint8Array(await (await v.backup.backupZip()).blob.arrayBuffer());
    const whole = await v.backup.restoreFromZip(new File([bytes], 'b.zip'));
    expect(whole.skipped).toEqual([]);
    const cut = bytes.slice(0, Math.floor(bytes.length * part));
    const plan = await v.backup.restoreFromZip(new File([cut], 'b.zip'));
    expect(plan.skipped.map((s) => s.path)).toEqual(['b.zip']);
    expect(plan.skipped[0].reason).toMatch(/cut short/);
  });
});
