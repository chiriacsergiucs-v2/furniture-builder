/**
 * MU-03 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-03: Persistence pins", AUD-031):
 * the declared stores of every shipped Dexie version of the database class, against a committed snapshot
 * (`tests/fixtures/dexie-versions-golden.json`). ADR-012 says never edit a shipped version block; this test turns that
 * comment into a failing check. Read from the class's version list without opening a database.
 *
 * Adding a version: `WRITE_GOLDEN=1 pnpm exec vitest run tests/dexie-versions-snapshot.test.ts` appends the new
 * version to the snapshot. The write refuses to change a block already in the snapshot, so a shipped block cannot be
 * rewritten by regenerating the file. The checking run never writes.
 *
 * The snapshot is not the only place a new version edits: about 14 assertions in 11 test files hard-code the current
 * version number (`git grep -n "verno).toBe(13)" -- tests`, e.g. tests/backup.test.ts, tests/band-list.test.ts,
 * tests/history.test.ts). The change that adds version 14 edits those lines too; MU-03 does not touch them.
 */
import 'fake-indexeddb/auto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { db, type Database } from '../src/persist/db';

/** One version block as declared: its number, its stores spec and whether it carries an upgrade function. */
interface VersionBlock {
  version: number;
  stores: Record<string, string | null>;
  upgrade: boolean;
}

/** Dexie's internal version list (`db._versions`, Dexie 4): not in the typings, read-only here. */
interface DexieVersionInternals {
  _versions: {
    _cfg: {
      version: number;
      storesSource: Record<string, string | null> | null;
      contentUpgrade: unknown;
    };
  }[];
}

const FILE = new URL('./fixtures/dexie-versions-golden.json', import.meta.url).pathname;

function declaredBlocks(database: Database): VersionBlock[] {
  const versions = (database as unknown as DexieVersionInternals)._versions;
  return versions
    .map(({ _cfg }) => ({
      version: _cfg.version,
      stores: Object.fromEntries(
        Object.entries(_cfg.storesSource ?? {}).sort(([a], [b]) => a.localeCompare(b)),
      ),
      upgrade: _cfg.contentUpgrade != null,
    }))
    .sort((a, b) => a.version - b.version);
}

const readGolden = (): VersionBlock[] => JSON.parse(readFileSync(FILE, 'utf8')) as VersionBlock[];

describe('shipped Dexie versions (MU-03, ADR-012)', () => {
  const now = declaredBlocks(db);

  it('the version list is readable without opening a database', () => {
    expect(db.isOpen()).toBe(false);
    expect(now.length).toBeGreaterThan(0);
    expect(now.map((b) => b.version)).toEqual(now.map((_, i) => i + 1));
  });

  it('every shipped version block equals the committed snapshot', () => {
    if (process.env.WRITE_GOLDEN) {
      const old = existsSync(FILE) ? readGolden() : [];
      // Only new versions are appended: a block already in the snapshot is shipped and must stay as it is.
      for (const shipped of old)
        expect(now.find((b) => b.version === shipped.version)).toEqual(shipped);
      const added = now.filter((b) => !old.some((o) => o.version === b.version));
      writeFileSync(FILE, `${JSON.stringify([...old, ...added], null, 2)}\n`);
    }
    expect(existsSync(FILE)).toBe(true);
    const golden = readGolden();
    for (const shipped of golden)
      expect(
        now.find((b) => b.version === shipped.version),
        `version ${shipped.version}`,
      ).toEqual(shipped);
  });

  it('a new version is an explicit snapshot addition', () => {
    const golden = readGolden();
    expect(now.map((b) => b.version)).toEqual(golden.map((b) => b.version));
  });

  it('the snapshot pins today: 13 versions, 16 tables in the last, no upgrade functions', () => {
    const golden = readGolden();
    expect(golden).toHaveLength(13);
    expect(Object.keys(golden[golden.length - 1]!.stores)).toHaveLength(16);
    expect(golden.filter((b) => b.upgrade).map((b) => b.version)).toEqual([]);
  });

  describe('a fresh database opens with the last block', () => {
    const name = 'mu03-dexie-versions-snapshot';
    const fresh = new (db.constructor as new (name: string) => Database)(name);
    afterAll(async () => {
      fresh.close();
      await fresh.delete();
    });

    it('the object stores and their indexes are those of the last block', async () => {
      await fresh.open();
      const last = now[now.length - 1]!;
      expect(fresh.verno).toBe(last.version);
      const opened = Object.fromEntries(
        fresh.tables
          .map((t) => [
            t.name,
            [t.schema.primKey.src, ...t.schema.indexes.map((i) => i.src)].join(', '),
          ])
          .sort(([a], [b]) => a!.localeCompare(b!)),
      );
      expect(opened).toEqual(last.stores);
    });
  });
});
