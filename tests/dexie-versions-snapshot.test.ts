/**
 * MU-03 (architecture audit AUD-031): the stores declared by every shipped version of the database
 * (`src/persist/db.ts`) against a committed snapshot, so "never edit a shipped Dexie version" (ADR-012) is a failing
 * test and not a comment. A new version is an explicit addition to `SHIPPED` below; an edit to a shipped block fails.
 *
 * Adding version 14 touches more than this snapshot: 14 assertions in 11 test files hard-code the current version
 * number (`git grep -n "verno).toBe(13)" -- tests` at the baseline, for example tests/backup.test.ts,
 * tests/band-list.test.ts and tests/history.test.ts). The pull request that adds version 14 edits those lines too; this
 * test does not.
 *
 * It reads Dexie's own record of each version (`db._versions[n]._cfg.storesSource`, Dexie 4): an internal field, so a
 * Dexie upgrade that renames it fails the first test loudly instead of passing without checking.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { db } from '../src/persist/db';

/** The stores of each shipped version exactly as its block declares them (table name to its schema string). */
const SHIPPED: Record<number, Record<string, string>> = {
  1: { designs: 'id, updatedAt, name' },
  2: { designs: 'id, updatedAt, name', projects: 'id, updatedAt, name' },
  3: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
  },
  4: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
  },
  5: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
  },
  6: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
  },
  7: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
  },
  8: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
  },
  9: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
    gapMarks: 'gapId, updatedAt',
  },
  10: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
    gapMarks: 'gapId, updatedAt',
    projectVersions: 'id, projectId, savedAt',
  },
  11: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
    gapMarks: 'gapId, updatedAt',
    projectVersions: 'id, projectId, savedAt',
    settings: 'key',
    accountLinks: '[accountId+table+localId], accountId, remoteId',
  },
  12: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
    gapMarks: 'gapId, updatedAt',
    projectVersions: 'id, projectId, savedAt',
    settings: 'key',
    accountLinks: '[accountId+table+localId], accountId, remoteId',
    bands: 'id',
  },
  13: {
    designs: 'id, updatedAt, name',
    projects: 'id, updatedAt, name',
    templates: 'id, updatedAt',
    researchDocs: 'key, docId',
    researchMarks: 'id, updatedAt',
    images: 'id',
    decors: 'id',
    projectTemplates: 'id, updatedAt, name',
    prices: 'id',
    models: 'id, createdAt',
    gapMarks: 'gapId, updatedAt',
    projectVersions: 'id, projectId, savedAt',
    settings: 'key',
    accountLinks: '[accountId+table+localId], accountId, remoteId',
    bands: 'id',
    recentlyDeleted: 'key, deletedAt',
  },
};

interface Cfg {
  version: number;
  storesSource: Record<string, string | null>;
  contentUpgrade: unknown;
}
const declared = (): Cfg[] => {
  const versions = (db as unknown as { _versions?: { _cfg?: Cfg }[] })._versions;
  if (!Array.isArray(versions) || !versions.every((v) => v._cfg && v._cfg.storesSource))
    throw new Error('Dexie no longer exposes db._versions[n]._cfg.storesSource: update this test');
  return versions.map((v) => v._cfg!);
};

describe('shipped Dexie versions (MU-03, ADR-012)', () => {
  it('the database class declares exactly the shipped versions, in order', () => {
    expect(declared().map((c) => c.version)).toEqual(Object.keys(SHIPPED).map(Number));
  });

  it('every shipped version declares the stores in the snapshot, index for index', () => {
    for (const c of declared())
      expect(c.storesSource, `version ${c.version}`).toEqual(SHIPPED[c.version]);
  });

  it('no shipped version carries an upgrade function (none did at the baseline)', () => {
    for (const c of declared()) expect(c.contentUpgrade, `version ${c.version}`).toBeNull();
  });

  it('the current version is the last one in the snapshot and its stores are the tables of the open database', () => {
    const last = Math.max(...Object.keys(SHIPPED).map(Number));
    expect(db.verno).toBe(last);
    expect(db.tables.map((t) => t.name).sort()).toEqual(Object.keys(SHIPPED[last]).sort());
  });
});
