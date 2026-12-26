import { describe, expect, it } from 'vitest';
import { createDevice, isFolderToken, type DevicePlugin, type Folder } from '../src/index';
import { fromBase64, toBase64 } from '../src/base64';

/** The size of one part of a file passed to the phone. */
const PIECE = 768 * 1024;

/** The plugin's shapes over plain maps. */
function phone(over: Partial<DevicePlugin> = {}) {
  const files = new Map<string, Uint8Array[]>();
  const folder = new Map<string, Map<string, string>>();
  const calls: string[] = [];
  const plugin = {
    beginFile: ({ name }) => {
      calls.push(`begin ${name}`);
      files.set('id-1', []);
      return Promise.resolve({ id: 'id-1' });
    },
    appendFile: ({ id, data }) => {
      files.get(id)!.push(fromBase64(data));
      return Promise.resolve();
    },
    saveFile: ({ mime }) => {
      calls.push(`save ${mime}`);
      return Promise.resolve({ saved: false });
    },
    folderAllowed: () => Promise.resolve({ allowed: true }),
    listFolder: ({ dir }) => {
      if (dir === undefined)
        return Promise.resolve({
          entries: [...folder.keys()].map((name) => ({ name, directory: true, size: 0 })),
        });
      const at = folder.get(dir);
      if (!at) return Promise.reject(new Error('gone'));
      return Promise.resolve({
        entries: [...at].map(([name, text]) => ({ name, directory: false, size: text.length })),
      });
    },
    makeFolder: ({ dir }) => {
      if (!folder.has(dir)) folder.set(dir, new Map());
      return Promise.resolve();
    },
    readFolderFile: ({ dir, file }) => Promise.resolve({ text: folder.get(dir)!.get(file)! }),
    writeFolderFile: ({ dir, file, text }) => {
      folder.get(dir)!.set(file, text);
      return Promise.resolve();
    },
    deleteFolderFile: ({ dir, file }) => {
      folder.get(dir)!.delete(file);
      return Promise.resolve();
    },
    ...over,
  } as Partial<DevicePlugin> as DevicePlugin;
  return { plugin, files, folder, calls };
}
const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31) % 256);

describe('files out (ADR-322)', () => {
  it('sends a file larger than one message in pieces that join to the same bytes', async () => {
    const p = phone();
    const data = bytes(PIECE * 2 + 5);
    const saved = await createDevice(p.plugin).save(
      'a.zip',
      new Blob([data], { type: 'application/zip; x=1' }),
    );
    const parts = p.files.get('id-1')!;
    expect(parts.map((x) => x.length)).toEqual([PIECE, PIECE, 5]);
    expect(Buffer.concat(parts).equals(Buffer.from(data))).toBe(true);
    expect(p.calls).toEqual(['begin a.zip', 'save application/zip']);
    // The user backed out of Android's own screen.
    expect(saved).toBe(false);
  });
  it('base64 goes both ways for every byte', () => {
    const all = bytes(100_003);
    expect(fromBase64(toBase64(all))).toEqual(all);
    expect(toBase64(all)).toBe(Buffer.from(all).toString('base64'));
  });
  it('feedback that fails stops nothing; a failed start state means a new start', async () => {
    const no = () => Promise.reject(new Error('no motor'));
    const d = createDevice(phone({ haptic: no, startState: no }).plugin);
    expect(() => d.haptic('tick')).not.toThrow();
    expect(await d.restored()).toBe(false);
  });
});

describe('the backup folder as a directory handle (ADR-322)', () => {
  const token = { androidFolder: 'content://x', name: 'Backups' };
  const open = (p: ReturnType<typeof phone>): Folder => createDevice(p.plugin).folder(token);
  const names = async (d: Folder) => {
    const out: string[] = [];
    for await (const e of d.values()) out.push(`${e.kind} ${e.name}`);
    return out;
  };
  it('writes, lists, reads and removes', async () => {
    const p = phone();
    const dir = await open(p).getDirectoryHandle('designs', { create: true });
    const w = await (await dir.getFileHandle('a.json', { create: true })).createWritable();
    await w.write('{"a":');
    await w.write(new TextEncoder().encode('"ș"}'));
    expect(p.folder.get('designs')!.size).toBe(0); // Nothing before close.
    await w.close();
    expect(await names(open(p))).toEqual(['directory designs']);
    expect(await names(dir)).toEqual(['file a.json']);
    expect(await (await (await dir.getFileHandle('a.json')).getFile()).text()).toBe('{"a":"ș"}');
    await dir.removeEntry('a.json');
    expect(await names(dir)).toEqual([]);
  });
  it('says NotFoundError for what is not there, as a browser does', async () => {
    const p = phone();
    await expect(open(p).getDirectoryHandle('designs')).rejects.toMatchObject({
      name: 'NotFoundError',
    });
    const dir = await open(p).getDirectoryHandle('designs', { create: true });
    await expect(dir.getFileHandle('b.json')).rejects.toMatchObject({ name: 'NotFoundError' });
  });
  it('does not read a file far too large; its size says so', async () => {
    const p = phone({
      listFolder: () =>
        Promise.resolve({ entries: [{ name: 'big.json', directory: false, size: 2e9 }] }),
      readFolderFile: () => Promise.reject(new Error('read')),
    });
    const dir = await open(p).getDirectoryHandle('designs', { create: true });
    expect((await (await dir.getFileHandle('big.json')).getFile()).size).toBe(2e9);
  });
  it('asks again with the picker and accepts only the same folder', async () => {
    const asked = (uri: string) =>
      createDevice(
        phone({
          folderAllowed: () => Promise.resolve({ allowed: false }),
          pickFolder: () => Promise.resolve({ uri, name: 'n' }),
        }).plugin,
      )
        .folder(token)
        .requestPermission();
    expect(await asked('content://x')).toBe('granted');
    expect(await asked('content://other')).toBe('denied');
  });
  it('knows its own stored form from a browser handle', () => {
    expect(isFolderToken(token)).toBe(true);
    expect(isFolderToken({ kind: 'directory', name: 'x' })).toBe(false);
    expect(isFolderToken(undefined)).toBe(false);
  });
});
