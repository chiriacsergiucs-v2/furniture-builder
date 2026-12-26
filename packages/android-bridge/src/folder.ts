import type { DevicePlugin } from './plugin';

/**
 * The backup folder as the File System Access handles the backup code already uses (ADR-133), so one backup and restore
 * runs in both apps. Only what that code calls is here: the chosen folder, its table folders, and text files in them.
 */
export interface FolderFile {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(d: string | Uint8Array): Promise<void>;
    close(): Promise<void>;
  }>;
}
export interface Folder {
  kind: 'directory';
  name: string;
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<Folder>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FolderFile>;
  removeEntry(name: string): Promise<void>;
  values(): AsyncIterable<Folder | FolderFile>;
  queryPermission(): Promise<'granted' | 'prompt'>;
  requestPermission(): Promise<'granted' | 'denied'>;
}
/** What is stored to find the folder again after a restart: a handle with functions cannot go into IndexedDB. */
export interface FolderToken {
  androidFolder: string;
  name: string;
}

/** The backup folder inside the app (`AppFolder.java`); always allowed. */
export const SAFETY_COPY: FolderToken = { androidFolder: 'app:safety-copy', name: '' };

export const isFolderToken = (v: unknown): v is FolderToken =>
  typeof (v as FolderToken | undefined)?.androidFolder === 'string';

const notFound = (name: string) => new DOMException(`${name} was not found.`, 'NotFoundError');

export function folderHandle(device: DevicePlugin, { androidFolder: uri, name }: FolderToken) {
  const fileIn = (dir: string, file: string, size?: number): FolderFile => ({
    kind: 'file',
    name: file,
    async getFile() {
      // The size is known from the listing, so a file far too large is refused by its reader before it is read.
      if (size !== undefined && size > MAX_TEXT)
        return Object.defineProperty(new File([], file), 'size', { value: size });
      return new File([(await device.readFolderFile({ uri, dir, file })).text], file);
    },
    createWritable() {
      let text = '';
      return Promise.resolve({
        write(d) {
          text += typeof d === 'string' ? d : new TextDecoder().decode(d);
          return Promise.resolve();
        },
        close: () => device.writeFolderFile({ uri, dir, file, text }),
      });
    },
  });
  const tableFolder = (dir: string): Folder => ({
    kind: 'directory',
    name: dir,
    getDirectoryHandle: (n) => Promise.reject(notFound(n)),
    async getFileHandle(file, o) {
      // Made when it is written: a backup of many files must not list the folder for each one.
      if (o?.create) return fileIn(dir, file);
      const { entries } = await device.listFolder({ uri, dir });
      const e = entries.find((x) => !x.directory && x.name === file);
      if (!e) throw notFound(file);
      return fileIn(dir, file, e.size);
    },
    removeEntry: (file) => device.deleteFolderFile({ uri, dir, file }),
    async *values() {
      for (const e of (await device.listFolder({ uri, dir })).entries)
        yield e.directory ? tableFolder(`${dir}/${e.name}`) : fileIn(dir, e.name, e.size);
    },
    queryPermission: allowed,
    requestPermission: ask,
  });
  const allowed = async () =>
    (await device.folderAllowed({ uri })).allowed ? ('granted' as const) : ('prompt' as const);
  /** Android has no "allow again" question: the picker opens on the same folder, and only that folder counts. */
  const ask = async () => {
    if ((await allowed()) === 'granted') return 'granted' as const;
    const p = await device.pickFolder({ keep: true, uri });
    return !p.cancelled && p.uri === uri ? ('granted' as const) : ('denied' as const);
  };
  const root: Folder = {
    kind: 'directory',
    name,
    async getDirectoryHandle(dir, o) {
      if (o?.create) await device.makeFolder({ uri, dir });
      else {
        const { entries } = await device.listFolder({ uri });
        if (!entries.some((e) => e.directory && e.name === dir)) throw notFound(dir);
      }
      return tableFolder(dir);
    },
    getFileHandle: (n) => Promise.reject(notFound(n)),
    removeEntry: (n) => Promise.reject(notFound(n)),
    async *values() {
      for (const e of (await device.listFolder({ uri })).entries)
        if (e.directory) yield tableFolder(e.name);
    },
    queryPermission: allowed,
    requestPermission: ask,
  };
  return root;
}

/** No saved item is near this; the backup's own limit (`MAX_BACKUP_FILE_BYTES`) is the same number. */
const MAX_TEXT = 100_000_000;
