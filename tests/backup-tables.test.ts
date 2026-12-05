/**
 * MU-03 (architecture audit AUD-017): every table of the current Dexie schema is either in `BACKUP_TABLES`
 * (`src/core/backup.ts`) or in the exclusion list below, so a new table cannot be added without someone deciding
 * whether the backup holds it. Pins today's list (the user's decision D8, 2026-12-05, `goals/architecture-migration.md`).
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BACKUP_TABLES, keyOf } from '../src/core/backup';
import { db } from '../src/persist/db';

/**
 * Not in the backup, kept out by the user (AUD-017, decision D8, 2026-12-05: "Leave backup as is"). Moving a table to
 * `BACKUP_TABLES` is a backup-format change (ADR-011) and needs a new decision.
 */
const NOT_IN_BACKUP = ['settings', 'accountLinks', 'bands', 'recentlyDeleted'];

const schema = db.tables.map((t) => t.name);

describe('backup tables against the Dexie schema (MU-03)', () => {
  it('the backup names these tables in this order, with these key fields', () => {
    expect([...BACKUP_TABLES]).toEqual([
      ['designs', 'id'],
      ['projects', 'id'],
      ['templates', 'id'],
      ['projectTemplates', 'id'],
      ['projectVersions', 'id'],
      ['images', 'id'],
      ['models', 'id'],
      ['decors', 'id'],
      ['prices', 'id'],
      ['gapMarks', 'gapId'],
      ['researchMarks', 'id'],
      ['researchDocs', 'key'],
    ]);
  });

  it('every table of the schema is in the backup or in the exclusion list, never both', () => {
    const backed = BACKUP_TABLES.map(([n]) => n as string);
    for (const name of schema) {
      const inBackup = backed.includes(name);
      const excluded = NOT_IN_BACKUP.includes(name);
      expect(inBackup || excluded, `${name} is in neither the backup nor the exclusion list`).toBe(
        true,
      );
      expect(inBackup && excluded, `${name} is in both`).toBe(false);
    }
  });

  it('every table the backup or the exclusion list names exists in the schema', () => {
    for (const [name] of BACKUP_TABLES) expect(schema, `backup names ${name}`).toContain(name);
    for (const name of NOT_IN_BACKUP) expect(schema, `exclusion names ${name}`).toContain(name);
  });

  it('the key field of each backed-up table is the primary key of the table', () => {
    for (const [name] of BACKUP_TABLES)
      expect(db.table(name).schema.primKey.keyPath, name).toBe(keyOf(name));
  });

  it('the four tables outside the backup are the ones listed, and there are 16 tables in all', () => {
    expect(schema.filter((n) => !BACKUP_TABLES.some(([b]) => b === n)).sort()).toEqual(
      [...NOT_IN_BACKUP].sort(),
    );
    expect(schema).toHaveLength(BACKUP_TABLES.length + NOT_IN_BACKUP.length);
    expect(schema).toHaveLength(16);
  });
});
