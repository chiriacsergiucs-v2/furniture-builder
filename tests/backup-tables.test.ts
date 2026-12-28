/**
 * MU-03 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-03: Persistence pins", AUD-017):
 * every table of the current Dexie schema is either in `BACKUP_TABLES` (packages/core/src/backup.ts) or in the commented
 * exclusion list below, so a new table cannot be left out of the backup without a word. Decision D8 (user
 * 2026-12-06, G-665, ADR-311): settings, bands, recentlyDeleted and accountLinks moved into the backup, so the
 * exclusion list is empty; a table added to it later needs its reason written here.
 */
import { describe, expect, it } from 'vitest';
import { BACKUP_TABLES } from '@furniture-builder/core/backup';
import { db } from '../src/persist/db';

/** Tables of the current schema that the backup does not write: none since ADR-311 (D8). */
const NOT_IN_BACKUP: Record<string, string> = {};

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

  it('pins the backup list and its order (ADR-311: the four tables left out at the baseline come last)', () => {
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
      ['settings', 'key'],
      ['bands', 'id'],
      ['recentlyDeleted', 'key'],
      ['accountLinks', ['accountId', 'table', 'localId']],
    ]);
    expect(Object.keys(NOT_IN_BACKUP)).toEqual([]);
  });

  it('the key field (or compound key fields) of each backup table is the primary key of its schema table', () => {
    for (const [name, key] of BACKUP_TABLES)
      expect(db.table(name).schema.primKey.keyPath, name).toEqual(key);
  });
});
