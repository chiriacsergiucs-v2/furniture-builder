import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runAutoBackup } from '../apps/mobile/src/autoBackup';

// The automatic backup folder, with the phone modules stood in for.
const state = vi.hoisted(() => ({
  files: [] as string[],
  settings: new Map<string, string>(),
  rows: 0,
}));

vi.mock('../apps/mobile/node_modules/react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('../apps/mobile/node_modules/expo-file-system', () => {
  class File {
    constructor(public name: string) {}
    get uri() {
      return this.name;
    }
    async write() {}
    delete() {
      state.files = state.files.filter((n) => n !== this.name);
    }
  }
  class Directory {
    createFile(name: string) {
      state.files.push(name);
      return new File(name);
    }
    list() {
      return state.files.map((n) => new File(n));
    }
  }
  return { File, Directory };
});
vi.mock('../apps/mobile/src/device', () => ({
  phone: {
    setting: (k: string) => state.settings.get(k),
    saveSetting: (k: string, v: string | null) => {
      if (v === null) state.settings.delete(k);
      else state.settings.set(k, v);
      return true;
    },
    exportRows: () => state.rows,
  },
}));
vi.mock('../apps/mobile/src/exportBackup', () => ({
  exportBackup: () => ({ items: 1, bytes: new Uint8Array([1]) }),
}));
vi.mock('../apps/mobile/src/savedData', () => ({ LAST_BACKUP_KEY: 'last' }));

beforeEach(() => {
  state.files = [];
  state.settings = new Map([['auto-backup-folder', 'dir']]);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T08:00:00Z'));
});

describe('the automatic backup', () => {
  it('replaces its own file of the day and keeps one it did not write', async () => {
    const foreign = 'furniture-builder-auto-2026-12-30-1.zip';
    state.files = [foreign];
    state.rows = 1;
    expect(await runAutoBackup()).toBe('done');
    const first = state.files[1];
    expect(state.files).toEqual([foreign, first]);
    vi.setSystemTime(new Date('2026-12-30T09:00:00Z'));
    state.rows = 2;
    expect(await runAutoBackup()).toBe('done');
    expect(state.files).toHaveLength(2);
    expect(state.files).toContain(foreign);
    expect(state.files).not.toContain(first);
  });
});
