import { fromBase64, toBase64 } from './base64';
import { folderHandle, type Folder, type FolderToken } from './folder';
import { nativePlugin, type DevicePlugin, type Haptic, type Incoming } from './plugin';

export { isFolderToken, SAFETY_COPY, type Folder, type FolderToken } from './folder';
export type { DevicePlugin, Haptic, Incoming } from './plugin';

/** Bytes per message to the native side: a multiple of 3, so each piece is whole base64. */
const PIECE = 768 * 1024;

/** The phone's functions the app uses, in the app's terms. */
export interface Device {
  /** Android stopped the app in the background and brings it back now: go where the user was. */
  restored(): Promise<boolean>;
  /** Ask where to put a file and write it there; false when the user backed out. */
  save(name: string, data: Blob): Promise<boolean>;
  /** Offer a file to another app; false when the user closed the chooser without picking one. */
  share(name: string, data: Blob): Promise<boolean>;
  /** Show a file in another app of the phone; false as for `share`. */
  open(name: string, data: Blob): Promise<boolean>;
  shareText(text: string): Promise<void>;
  openUrl(url: string): Promise<void>;
  /** Print the page on screen, or `html`; settles once the print screen has closed. */
  print(name: string, html?: string): Promise<void>;
  readIncoming(i: { file: string; name: string }): Promise<File>;
  pickFolder(keep: boolean): Promise<{ handle: Folder; token: FolderToken } | null>;
  /** Make this the one backup folder: the access to earlier ones is given up. */
  useFolder(token: FolderToken): Promise<void>;
  folder(token: FolderToken): Folder;
  haptic(kind: Haptic): void;
  setFullScreen(on: boolean): void;
  setBackHandled(on: boolean): void;
  onBack(f: () => void): void;
  onPause(f: () => void): void;
  onIncoming(f: (i: Incoming) => void): void;
}

/**
 * What the phone says itself when a save ends after Android dropped the page, in the app's language; `{name}` in
 * `saved` is the file's name.
 */
export interface SaveWords {
  saved: string;
  failed: string;
}

export function createDevice(
  plugin: DevicePlugin = nativePlugin(),
  /** Read when a save starts, so it follows the app's language. */
  words?: () => SaveWords,
): Device {
  /** Send a file to the native side's cache in pieces; its id names it there. */
  const send = async (name: string, data: Blob) => {
    const { id } = await plugin.beginFile({ name });
    for (let at = 0; at < data.size; at += PIECE) {
      const bytes = new Uint8Array(await data.slice(at, at + PIECE).arrayBuffer());
      await plugin.appendFile({ id, data: toBase64(bytes) });
    }
    return { id, mime: data.type.split(';')[0] || 'application/octet-stream' };
  };
  // Feedback that fails must never stop what it accompanies.
  const quiet = (p: Promise<unknown>) => void p.catch(() => undefined);
  return {
    restored: async () => (await plugin.startState().catch(() => ({ restored: false }))).restored,
    async save(name, data) {
      const file = await send(name, data);
      const w = words?.();
      return (await plugin.saveFile({ ...file, savedText: w?.saved, failedText: w?.failed })).saved;
    },
    share: async (name, data) => (await plugin.shareFile(await send(name, data))).shared,
    open: async (name, data) => (await plugin.openFile(await send(name, data))).shared,
    shareText: (text) => plugin.shareText({ text }),
    openUrl: (url) => plugin.openUrl({ url }),
    print: (name, html) => plugin.print(html === undefined ? { name } : { name, html }),
    async readIncoming({ file, name }) {
      return new File([fromBase64((await plugin.readIncoming({ file })).data)], name);
    },
    async pickFolder(keep) {
      const p = await plugin.pickFolder({ keep });
      if (p.cancelled) return null;
      const token = { androidFolder: p.uri, name: p.name };
      return { handle: folderHandle(plugin, token), token };
    },
    useFolder: (token) => plugin.useFolder({ uri: token.androidFolder }),
    folder: (token) => folderHandle(plugin, token),
    haptic: (kind) => quiet(plugin.haptic({ kind })),
    setFullScreen: (on) => quiet(plugin.setFullScreen({ on })),
    setBackHandled: (on) => quiet(plugin.setBackHandled({ on })),
    onBack: (f) => quiet(plugin.addListener('back', f)),
    onPause: (f) => quiet(plugin.addListener('pause', f)),
    onIncoming: (f) => quiet(plugin.addListener('incoming', f)),
  };
}
