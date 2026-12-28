import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveBackup } from '../apps/mobile/src/device';

// ADR-326: saving the .zip into a chosen folder, with the phone modules stood in for.
const folder = vi.hoisted(() => ({
  pick: vi.fn(),
  taken: new Set<string>(),
  write: vi.fn(),
  remove: vi.fn(),
  uri: (name: string) => name,
}));

// The modules resolve from the app's own folder, not the root's.
vi.mock('../apps/mobile/node_modules/expo-document-picker', () => ({ getDocumentAsync: vi.fn() }));
vi.mock('../apps/mobile/node_modules/expo-sqlite', () => ({ openDatabaseSync: vi.fn() }));
vi.mock('../apps/mobile/node_modules/expo-file-system', () => ({
  File: class {},
  Directory: { pickDirectoryAsync: folder.pick },
}));

const NAME = 'furniture-builder-backup-2026-12-28.zip';
const save = () => saveBackup(NAME, new Uint8Array([1]));

beforeEach(() => {
  folder.taken.clear();
  folder.write.mockReset();
  folder.remove.mockReset();
  folder.uri = (name) => name;
  folder.pick.mockReset().mockResolvedValue({
    createFile(name: string) {
      if (folder.taken.has(name)) throw new Error('exists');
      return { name: folder.uri(name), write: folder.write, delete: folder.remove };
    },
  });
});

describe('saving a backup into a folder', () => {
  it('writes the file and gives its name', async () => {
    expect(await save()).toBe(NAME);
    expect(folder.write).toHaveBeenCalledOnce();
  });

  it('numbers a name that is taken, never writing over it', async () => {
    folder.taken.add(NAME);
    expect(await save()).toBe('furniture-builder-backup-2026-12-28-2.zip');
  });

  it('gives no name when the folder does not say it', async () => {
    folder.uri = () => 'msf:123';
    expect(await save()).toBe('');
  });

  it('gives null for a cancelled picker and throws for another failure', async () => {
    folder.pick.mockRejectedValueOnce(new Error('The file picker was cancelled by the user'));
    expect(await save()).toBeNull();
    folder.pick.mockRejectedValueOnce(new Error('denied'));
    await expect(save()).rejects.toThrow('denied');
  });

  it('removes the file it made when writing fails', async () => {
    folder.write.mockRejectedValueOnce(new Error('full'));
    await expect(save()).rejects.toThrow('full');
    expect(folder.remove).toHaveBeenCalledOnce();
  });
});
