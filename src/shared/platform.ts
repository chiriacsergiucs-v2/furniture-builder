/**
 * What the app asks of the device it runs on, where a browser and the Android app differ (ADR-322): files out, print,
 * links, the backup folder and the app's public address. The browser's way is the default; the Android app replaces it
 * at start (`src/android/start.ts`), before anything is rendered. Imports nothing from the app (ADR-219).
 */
export interface Platform {
  /** Give the user a file. False: they backed out. */
  saveFile(name: string, data: Blob): Promise<boolean>;
  /**
   * Print the page as it stands (its print styles apply), settling once the print sheet may go. Undefined: the browser
   * prints with `window.print()` and says so with `afterprint`.
   */
  printPage?(name: string): Promise<void>;
  /** Print a page of its own; false when the browser blocked it. */
  printHtml(name: string, html: string): boolean;
  /** Where the published app lives, for links other people open and for the way back from sign-in. */
  publicUrl(): string;
  /** The backup folder: how it is chosen, and how a stored one becomes usable again; null = no folder access. */
  folder: FolderDriver | null;
  /** Sign-in with Google leaves the app for the system browser; undefined = this page goes there itself. */
  signIn?: { returnTo: string; open(url: string): Promise<void> };
}

interface FolderDriver {
  /** A backup folder the app keeps for itself, written whether or not the user chose one (the Android app). */
  safetyCopy?: unknown;
  /** A user gesture. `keep`: the backup's folder, to write in; else it is read once. Null: the user backed out. */
  pick(keep: boolean): Promise<{ handle: unknown; stored: unknown } | null>;
  /** The handle behind a stored value. */
  revive(stored: unknown): unknown;
  /** The folder is the backup's from now on. */
  chosen(stored: unknown): Promise<void>;
}

type PickerWindow = Window & {
  showDirectoryPicker?: (o?: { mode?: 'readwrite'; id?: string }) => Promise<unknown>;
};

const browserFolder: FolderDriver = {
  async pick(keep) {
    try {
      const handle = await (window as PickerWindow).showDirectoryPicker!({
        ...(keep ? { mode: 'readwrite' as const } : {}),
        id: 'furniture-builder-backup',
      });
      return { handle, stored: handle };
    } catch {
      return null;
    }
  },
  revive: (stored) => stored,
  chosen: () => Promise.resolve(),
};

export const browserPlatform: Platform = {
  saveFile(name, data) {
    const url = URL.createObjectURL(data);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    // A large file is still being read by the browser for a while after the click.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return Promise.resolve(true);
  },
  printHtml(_name, html) {
    const w = window.open('', '_blank');
    if (!w) return false;
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
    return true;
  },
  publicUrl: () =>
    typeof location === 'undefined' ? '' : `${location.origin}${location.pathname}`,
  get folder() {
    return typeof window !== 'undefined' &&
      typeof (window as PickerWindow).showDirectoryPicker === 'function'
      ? browserFolder
      : null;
  },
};

let current: Platform = browserPlatform;
export const platform = (): Platform => current;
export const setPlatform = (p: Platform): void => {
  current = p;
};

/** Save a file on the device: every export of the app goes through here. */
export const saveFile = (name: string, data: BlobPart, type: string): Promise<boolean> =>
  current.saveFile(name, data instanceof Blob ? data : new Blob([data], { type }));
