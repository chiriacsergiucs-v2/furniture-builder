// ADR-326: the phone's backup .zip, in the web backup's layout (ADR-133), so the web app restores it and the phone
// imports it. Pure: nothing is read or written here.
import { planBackup } from '@furniture-builder/core/backup';
import { zipStore } from '@furniture-builder/core/zip';
import type { StoredRows } from './library';

/** A stored document as JSON; the text itself when it is not JSON, so the row still goes out (ADR-012). */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function exportBackup(
  rows: StoredRows,
  now = new Date(),
): { name: string; bytes: Uint8Array; items: number } {
  const files = planBackup({
    designs: rows.designs.map(({ id }) => ({ id })),
    // The web app's Recently deleted row (ADR-305): its stored design row inside it.
    recentlyDeleted: rows.deleted.map(({ id, name, deletedAt, updated, doc }) => ({
      key: `designs:${id}`,
      table: 'designs',
      id,
      name,
      deletedAt,
      row: { id, name, updatedAt: updated, design: parsed(doc) },
    })),
  });
  // A design's file is its document exactly as stored, readable or not. Designs come first, in the order given.
  rows.designs.forEach((row, i) => (files[i]!.text = row.doc));
  const enc = new TextEncoder();
  return {
    name: `furniture-builder-backup-${now.toISOString().slice(0, 10)}.zip`,
    bytes: zipStore(
      files.map((f) => ({ name: f.path, data: enc.encode(f.text) })),
      now,
    ),
    items: files.length,
  };
}
