/**
 * MU-03 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-03: Persistence pins", AUD-017):
 * every table of the current Dexie schema is either in `BACKUP_TABLES` (src/core/backup.ts) or in the commented
 * exclusion list below, so a new table cannot be left out of the backup without a word. Pins today's list; which of
 * the excluded tables belong in a backup is an open decision (D8), not answered here.
 */
import { describe, expect, it } from 'vitest';
import { BACKUP_TABLES } from '../src/core/backup';
import { db } from '../src/persist/db';

/** Tables of the current schema that the backup does not write. */
const NOT_IN_BACKUP: Record<string, string> = {
  settings: 'not in the backup at the baseline, decision open (D8)',
  accountLinks: 'not in the backup at the baseline, decision open (D8)',
  bands: 'not in the backup at the baseline, decision open (D8)',
  recentlyDeleted: 'not in the backup at the baseline, decision open (D8)',
};

const schemaTables = (): string[] => db.tables.map((t) => t.name).sort();
const backupNames = (): string[] => BACKUP_TABLES.map(([name]) => name as string);

describe('backup table list against the schema (MU-03, AUD-017)', () => {
  it('reads the schema without opening a database', () => {
    expect(db.isOpen()).toBe(false);
    expect(schemaTables()).toHaveLength(16);
  });

  it('every schema table is in the backup or in the exclusion list', () => {
    const listed = new Set([...backupNames(), ...Object.keys(NOT_IN_BACKUP)]);
    expect(schemaTables().filter((t) => !listed.has(t))).toEqual([]);
  });

  it('the backup and the exclusion list name only schema tables, each once', () => {
    const schema = new Set(schemaTables());
    const all = [...backupNames(), ...Object.keys(NOT_IN_BACKUP)];
    expect(all.filter((t) => !schema.has(t))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });

  it('pins the backup list and its order at the baseline', () => {
    expect(BACKUP_TABLES).toEqual([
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

  it('the key field of each backup table is the primary key of its schema table', () => {
    for (const [name, key] of BACKUP_TABLES)
      expect(db.table(name).schema.primKey.keyPath, name).toBe(key);
  });
});
