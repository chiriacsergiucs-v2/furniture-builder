import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Something another app handed over: a file to read, a text (a design code or link), or a link that was opened. */
export type Incoming =
  | { file: string; name: string; text?: undefined; url?: undefined }
  | { text: string; file?: undefined; url?: undefined }
  | { url: string; file?: undefined; text?: undefined };

interface FolderEntry {
  name: string;
  directory: boolean;
  size: number;
}
export type Haptic = 'tick' | 'press' | 'confirm' | 'reject';

type InFolder = { uri: string; dir: string };

/** The methods of `DevicePlugin.java`, one for one. Used through `createDevice` only. */
export interface DevicePlugin {
  startState(): Promise<{ restored: boolean }>;
  setBackHandled(o: { on: boolean }): Promise<void>;
  beginFile(o: { name: string }): Promise<{ id: string }>;
  appendFile(o: { id: string; data: string }): Promise<void>;
  saveFile(o: {
    id: string;
    mime: string;
    savedText?: string;
    failedText?: string;
  }): Promise<{ saved: boolean; name?: string }>;
  shareFile(o: { id: string; mime: string }): Promise<{ shared: boolean }>;
  openFile(o: { id: string; mime: string }): Promise<{ shared: boolean }>;
  shareText(o: { text: string }): Promise<void>;
  openUrl(o: { url: string }): Promise<void>;
  print(o: { name: string; html?: string }): Promise<void>;
  readIncoming(o: { file: string }): Promise<{ data: string }>;
  pickFolder(o: {
    keep: boolean;
    uri?: string;
  }): Promise<{ cancelled: true } | { cancelled?: undefined; uri: string; name: string }>;
  useFolder(o: { uri: string }): Promise<void>;
  folderAllowed(o: { uri: string }): Promise<{ allowed: boolean }>;
  listFolder(o: { uri: string; dir?: string }): Promise<{ entries: FolderEntry[] }>;
  makeFolder(o: InFolder): Promise<void>;
  readFolderFile(o: InFolder & { file: string }): Promise<{ text: string }>;
  writeFolderFile(o: InFolder & { file: string; text: string }): Promise<void>;
  deleteFolderFile(o: InFolder & { file: string }): Promise<void>;
  haptic(o: { kind: Haptic }): Promise<void>;
  setFullScreen(o: { on: boolean }): Promise<void>;
  addListener(event: 'back' | 'pause', f: () => void): Promise<PluginListenerHandle>;
  addListener(event: 'incoming', f: (i: Incoming) => void): Promise<PluginListenerHandle>;
}

export const nativePlugin = (): DevicePlugin => registerPlugin<DevicePlugin>('Device');
