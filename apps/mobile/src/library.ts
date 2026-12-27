// ADR-326: the designs saved on the phone. Rows hold the same design documents as the web app (ADR-011). A row this
// app cannot read is counted and left as it is, never deleted (ADR-012).
import { openDatabaseSync } from 'expo-sqlite';
import { newId, upgradeDesign, validateDesign } from '../../../src/core/design';
import type { Design } from '../../../src/core/types';

const db = openDatabaseSync('designs.db');
db.execSync(
  'CREATE TABLE IF NOT EXISTS designs (id TEXT PRIMARY KEY, doc TEXT NOT NULL, updated TEXT NOT NULL)',
);

export function loadDesigns(): { designs: Design[]; unreadable: number } {
  const rows = db.getAllSync<{ doc: string }>('SELECT doc FROM designs ORDER BY updated DESC');
  const designs: Design[] = [];
  for (const row of rows) {
    try {
      const doc: unknown = JSON.parse(row.doc);
      if (validateDesign(doc).length === 0) designs.push(upgradeDesign(doc as Design));
    } catch {
      // Counted below; the row stays.
    }
  }
  return { designs, unreadable: rows.length - designs.length };
}

export function saveDesign(design: Design): void {
  db.runSync(
    'INSERT OR REPLACE INTO designs (id, doc, updated) VALUES (?, ?, ?)',
    design.id,
    JSON.stringify(design),
    design.updatedAt,
  );
}

/** A new saved design from a template. */
export function copyOf(design: Design): Design {
  const now = new Date().toISOString();
  return { ...design, id: newId(), createdAt: now, updatedAt: now };
}
