// The automatic backup folder (Android): the backup .zip is written into a folder the person chose, when the app starts
// and when it is left, if something changed. Android keeps the folder permission across launches; iOS does not.
import { Directory, File } from 'expo-file-system';
import { Platform } from 'react-native';
import { phone } from './device';
import { exportBackup } from './exportBackup';
import { LAST_BACKUP_KEY } from './savedData';

const FOLDER = 'auto-backup-folder';
const DONE = 'auto-backup-done';
const LAST_FILE = 'auto-backup-file';
const PREFIX = 'furniture-builder-auto-';

export const autoBackupSupported = Platform.OS === 'android';
export const autoFolder = () => phone.setting(FOLDER);

/** FNV-1a: tells whether anything changed since the last automatic backup. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${text.length}-${h >>> 0}`;
}

let running = false;

/** 'failed': nothing was written. An earlier day's file is never touched. */
export async function runAutoBackup(): Promise<'done' | 'skipped' | 'failed'> {
  const uri = autoBackupSupported ? autoFolder() : undefined;
  if (!uri || running) return 'skipped';
  running = true;
  try {
    const rows = phone.exportRows();
    const now = new Date();
    // Compared before the .zip is built: this runs at every start.
    const mark = hash(JSON.stringify(rows));
    if (phone.setting(DONE) === mark) return 'skipped';
    const backup = exportBackup(rows, now);
    if (!backup.items) return 'skipped';
    const folder = new Directory(uri);
    const day = now.toISOString().slice(0, 10);
    const file = folder.createFile(`${PREFIX}${day}-${now.getTime()}.zip`, 'application/zip');
    try {
      await file.write(backup.bytes);
    } catch (e) {
      // A partial .zip would look like a backup.
      file.delete();
      throw e;
    }
    // Today's earlier file goes only once the new one is written, and only when this install wrote it: the folder may
    // hold a fuller backup from before a reinstall, or from another phone.
    const last = phone.setting(LAST_FILE);
    phone.saveSetting(LAST_FILE, file.name);
    phone.saveSetting(DONE, mark);
    phone.saveSetting(LAST_BACKUP_KEY, now.toISOString());
    try {
      for (const old of folder.list())
        if (
          old instanceof File &&
          old.uri !== file.uri &&
          old.name === last &&
          old.name.includes(`${PREFIX}${day}-`)
        )
          old.delete();
    } catch {
      // The new backup is written; an older file left beside it loses nothing.
    }
    return 'done';
  } catch {
    return 'failed';
  } finally {
    running = false;
  }
}

/** 'failed': the folder was chosen and could not be saved. */
export async function chooseAutoFolder(): Promise<'ok' | 'cancelled' | 'failed'> {
  try {
    const folder = await Directory.pickDirectoryAsync();
    phone.saveSetting(DONE, null);
    return phone.saveSetting(FOLDER, folder.uri) ? 'ok' : 'failed';
  } catch {
    return 'cancelled';
  }
}

export function stopAutoBackup(): boolean {
  return phone.saveSetting(FOLDER, null);
}
