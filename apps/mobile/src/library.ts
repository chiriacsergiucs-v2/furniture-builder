// ADR-326: the designs saved on the phone. Rows hold the same design documents as the web app (ADR-011). A row this
// app cannot read is counted and left as it is, never deleted (ADR-012).
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { newId, upgradeDesign, validateDesign } from '../../../src/core/design';
import type { Design } from '../../../src/core/types';

let opened: SQLiteDatabase | undefined;

/** The database, opened on first use; a failed open is tried again next time. */
function database(): SQLiteDatabase {
  if (!opened) {
    const db = openDatabaseSync('designs.db');
    db.execSync(
      'CREATE TABLE IF NOT EXISTS designs (id TEXT PRIMARY KEY, doc TEXT NOT NULL, updated TEXT NOT NULL)',
    );
    opened = db;
  }
  return opened;
}

/** Edits the database has not taken yet. They stay in memory and are written again with the next save. */
const unsaved = new Map<string, Design>();

/** The saved designs, newest first. `failed`: the database cannot be read, or an edit is not written yet. */
export function loadDesigns(): { designs: Design[]; unreadable: number; failed: boolean } {
  let rows: { doc: string }[] = [];
  let failed = unsaved.size > 0;
  try {
    rows = database().getAllSync<{ doc: string }>('SELECT doc FROM designs ORDER BY updated DESC');
  } catch {
    failed = true;
  }
  const designs: Design[] = [];
  for (const row of rows) {
    try {
      const doc: unknown = JSON.parse(row.doc);
      if (validateDesign(doc).length === 0) designs.push(upgradeDesign(doc as Design));
    } catch {
      // Counted below; the row stays.
    }
  }
  const unreadable = rows.length - designs.length;
  const kept = [...unsaved.values(), ...designs.filter((d) => !unsaved.has(d.id))];
  return {
    designs: kept.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    unreadable,
    failed,
  };
}

/** Never throws: what cannot be written is kept in memory and reported by `loadDesigns`. */
export function saveDesign(design: Design): void {
  unsaved.set(design.id, design);
  try {
    for (const [id, d] of unsaved) {
      database().runSync(
        'INSERT OR REPLACE INTO designs (id, doc, updated) VALUES (?, ?, ?)',
        id,
        JSON.stringify(d),
        d.updatedAt,
      );
      unsaved.delete(id);
    }
  } catch {
    // Still in `unsaved`.
  }
}

/** A new saved design from a template. */
export function copyOf(design: Design): Design {
  const now = new Date().toISOString();
  return { ...design, id: newId(), createdAt: now, updatedAt: now };
}
