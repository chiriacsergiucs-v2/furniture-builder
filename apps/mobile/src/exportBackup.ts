// ADR-326: the phone's backup .zip, in the web backup's layout (ADR-133), so the web app restores it and the phone
// imports it. Pure: nothing is read or written here.
import { BACKUP_TABLES, backupName, encodeRow, tableFiles } from '@furniture-builder/core/backup';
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
  // The web app's Recently deleted row (ADR-305): its stored design row inside it.
  const deleted = rows.deleted.map(({ id, name, deletedAt, updated, doc }) => {
    const key = `designs:${id}`;
    const row = { id, name, updatedAt: updated, design: parsed(doc) };
    return { key, text: encodeRow({ key, table: 'designs', id, name, deletedAt, row }) };
  });
  const gone = (rows.deletedProjects ?? []).map(({ id, name, deletedAt, doc }) => {
    const key = `projects:${id}`;
    const project = parsed(doc);
    const updatedAt = (project as { updatedAt?: unknown } | null)?.updatedAt;
    const row = { id, name, updatedAt, project };
    return { key, text: encodeRow({ key, table: 'projects', id, name, deletedAt, row }) };
  });
  // A design's file is its document exactly as stored, readable or not; an imported item's is the text kept at import.
  // The phone's own rows come first, so of two with one key the web restore takes the phone's.
  const files = BACKUP_TABLES.flatMap(([table]) =>
    tableFiles(
      table,
      table === 'designs'
        ? rows.designs.map((r) => ({ key: r.id, text: r.doc }))
        : [
            ...(table === 'recentlyDeleted' ? [...deleted, ...gone] : []),
            ...rows.items.filter((x) => x.table === table),
          ],
    ),
  );
  const enc = new TextEncoder();
  return {
    name: backupName(now),
    bytes: zipStore(
      files.map((f) => ({ name: f.path, data: enc.encode(f.text) })),
      now,
    ),
    items: files.length,
  };
}
