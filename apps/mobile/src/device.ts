// ADR-326: the phone modules behind the pure ones: the SQLite database and the file and folder pickers.
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import { BACKUP_PREFIX, MAX_BACKUP_BYTES } from '@furniture-builder/core/backup';
import { createLibrary } from './library';

export const phone = createLibrary(() => openDatabaseSync('designs.db'));

type Picked =
  | { kind: 'cancelled' }
  | { kind: 'too-large'; name: string }
  | { kind: 'file'; name: string; bytes: Uint8Array };

/** A file the person chooses, read into memory. Any type is offered: the content is checked, not the name. */
async function pickFile(maxBytes: number): Promise<Picked> {
  const picked = await getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return { kind: 'cancelled' };
  const asset = picked.assets[0]!;
  const file = new File(asset.uri);
  try {
    if (file.size > maxBytes) return { kind: 'too-large', name: asset.name };
    return { kind: 'file', name: asset.name, bytes: await file.bytes() };
  } finally {
    // The picker's copy in the cache is not kept.
    try {
      file.delete();
    } catch {
      // The system clears its cache itself.
    }
  }
}

export const pickBackup = () => pickFile(MAX_BACKUP_BYTES);

/** A template file or a list, as text; the web app's limit for an imported file. */
export async function pickText(): Promise<
  | { kind: 'cancelled' }
  | { kind: 'too-large'; name: string }
  | { kind: 'text'; name: string; text: string }
> {
  const picked = await pickFile(20_000_000);
  if (picked.kind !== 'file') return picked;
  return { kind: 'text', name: picked.name, text: new TextDecoder().decode(picked.bytes) };
}

/**
 * Writes the backup as a new file in a folder the person chooses, and gives the file's name ('' when the folder does not say it);
 * null when they cancel.
 * Never overwrites: iOS refuses a taken name, so a number is added; Android's folder access adds its own.
 */
export async function saveBackup(name: string, bytes: Uint8Array): Promise<string | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    // Both platforms reject a cancelled picker with a message that says so.
    if (e instanceof Error && /cancell?ed/i.test(e.message)) return null;
    throw e;
  }
  let wanted = name;
  let file: File | undefined;
  for (let n = 2; !file; n++) {
    try {
      file = folder.createFile(wanted, 'application/zip');
    } catch (e) {
      if (n > 20) throw e;
      wanted = name.replace(/\.zip$/, `-${n}.zip`);
    }
  }
  try {
    await file.write(bytes);
  } catch (e) {
    // A half-written backup must not look like one. It is the file made just above.
    try {
      file.delete();
    } catch {
      // The failure is reported anyway.
    }
    throw e;
  }
  // Android may have renamed it. Its address ends with the name in some folders only, after a `:` at the top.
  const real = file.name.split(':').at(-1)!;
  return real.startsWith(BACKUP_PREFIX) && real.endsWith('.zip') ? real : '';
}
