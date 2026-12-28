// ADR-326: the phone modules behind the pure ones: the SQLite database and the file picker.
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import { MAX_BACKUP_BYTES } from '@furniture-builder/core/backup';
import { createLibrary } from './library';

export const phone = createLibrary(() => openDatabaseSync('designs.db'));

type Picked =
  | { kind: 'cancelled' }
  | { kind: 'too-large'; name: string }
  | { kind: 'file'; name: string; bytes: Uint8Array };

/** A file the person chooses, read into memory. Any type is offered: the content is checked, not the name. */
export async function pickBackup(): Promise<Picked> {
  const picked = await getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return { kind: 'cancelled' };
  const asset = picked.assets[0]!;
  const file = new File(asset.uri);
  try {
    if (file.size > MAX_BACKUP_BYTES) return { kind: 'too-large', name: asset.name };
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
