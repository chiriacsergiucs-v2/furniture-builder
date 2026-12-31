import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { planRestore } from '@furniture-builder/core/backup';
import { unzipStore, zipStore } from '@furniture-builder/core/zip';
import { makeVersion } from '@furniture-builder/core/projectVersion';
import { exportBackup } from '../apps/mobile/src/exportBackup';
import { planImport } from '../apps/mobile/src/importBackup';
import { fastenerOf, saveFastener } from '../apps/mobile/src/savedData';
import { sessionVersions } from '../apps/mobile/src/sessionVersions';
import { copyOf, createLibrary } from '../apps/mobile/src/library';

// ADR-326: what is saved on the phone, on a real SQLite database behind the same calls expo-sqlite has.
function device() {
  const db = new DatabaseSync(':memory:');
  const lib = createLibrary(() => ({
    execSync: (sql: string) => db.exec(sql),
    runSync: (sql: string, ...p: string[]) => db.prepare(sql).run(...p),
    getAllSync: <T>(sql: string, ...p: string[]) => db.prepare(sql).all(...p) as T[],
    withTransactionSync: (task: () => void) => {
      db.exec('BEGIN');
      try {
        task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  }));
  return { db, lib };
}
const piece = () => copyOf(templates.find((x) => x.id === 'sideboard')!.create());
const DAY = 86_400_000;

describe('the phone library', () => {
  it('deletes to Recently deleted and restores the same document', () => {
    const { lib } = device();
    const d = piece();
    lib.save(d);
    expect(lib.remove(d.id)).toBe(true);
    expect(lib.load().designs).toEqual([]);
    expect(lib.load().deleted.map((x) => x.id)).toEqual([d.id]);
    expect(lib.restore(d.id)).toBe('ok');
    expect(lib.load().designs).toEqual([d]);
    expect(lib.load().deleted).toEqual([]);
  });

  it('purges only readable rows deleted more than 30 days ago', () => {
    const { db, lib } = device();
    const [old, fresh, broken] = [piece(), piece(), piece()];
    const now = new Date('2026-12-01T00:00:00Z');
    for (const [d, days] of [
      [old, 31],
      [fresh, 29],
      [broken, 31],
    ] as const) {
      lib.save(d);
      lib.remove(d.id, new Date(now.getTime() - days * DAY));
    }
    db.prepare('UPDATE recently_deleted SET doc = ? WHERE id = ?').run('{}', broken.id);
    lib.purge(now);
    expect(
      lib
        .load()
        .deleted.map((x) => x.id)
        .sort(),
    ).toEqual([fresh.id, broken.id].sort());
  });

  it('counts a row it cannot read and keeps it', () => {
    const { db, lib } = device();
    lib.save(piece());
    db.prepare('INSERT INTO designs (id, doc, updated) VALUES (?, ?, ?)').run('x', '{}', '');
    expect(lib.load().unreadable).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS n FROM designs').get()).toEqual({ n: 2 });
  });

  it('adds all or none, and never over a saved row', () => {
    const { lib } = device();
    const d = piece();
    lib.save(d);
    expect(lib.add([piece(), { ...d, name: 'other' }])).toBe(false);
    expect(lib.load().designs).toEqual([d]);
  });
});

describe('importing a web backup on the phone', () => {
  const zip = (...files: [string, unknown][]) =>
    zipStore(
      files.map(([name, doc]) => ({ name, data: new TextEncoder().encode(JSON.stringify(doc)) })),
    );
  const nothing = { designs: [], ids: new Set<string>() };

  it('takes pieces under new ids with the same product, and counts what it leaves out', () => {
    const d = piece();
    const plan = planImport(
      'b.zip',
      zip([`designs/${d.id}.json`, d], ['projects/p.json', {}]),
      nothing,
    );
    // The invalid project is named; the piece still comes in.
    expect(plan.skipped.map((x) => x.path)).toEqual(['projects/p.json']);
    expect(plan.designs.map((x) => x.product)).toEqual([d.product]);
    expect(plan.designs[0].id).not.toBe(d.id);
    expect(plan.items).toEqual([]);
  });

  it('finds a piece already saved', () => {
    const d = piece();
    const plan = planImport('b.zip', zip([`designs/${d.id}.json`, d]), {
      designs: [d],
      ids: new Set([d.id]),
    });
    expect(plan.designs).toEqual([]);
    expect(plan.identical).toBe(1);
  });

  it('leaves out a piece whose date is not text', () => {
    const d = piece();
    const plan = planImport(
      'b.zip',
      zip([`designs/${d.id}.json`, { ...d, updatedAt: 5 }]),
      nothing,
    );
    expect(plan.designs).toEqual([]);
    expect(plan.skipped).toHaveLength(1);
  });

  it('leaves out an entry whose bytes do not match their checksum', () => {
    const d = piece();
    const bytes = zip([`designs/${d.id}.json`, d]);
    const at = new TextDecoder('latin1').decode(bytes).indexOf('"product"');
    bytes[at + 1] = 'q'.charCodeAt(0);
    const plan = planImport('b.zip', bytes, nothing);
    expect(plan.designs).toEqual([]);
    expect(plan.skipped[0].reason).toMatch(/checksum/);
  });
});

describe('saving a backup .zip on the phone', () => {
  const read = (bytes: Uint8Array) =>
    unzipStore(bytes).files.map((f) => ({ path: f.name, text: new TextDecoder().decode(f.data) }));
  const empty = { designs: [], projects: [], templates: [], keys: {} };

  it('writes pieces and recently deleted ones that the web restore and the phone import take', () => {
    const { lib } = device();
    const [kept, gone] = [piece(), piece()];
    lib.save(kept);
    lib.save(gone);
    lib.remove(gone.id);
    const backup = exportBackup(lib.exportRows(), new Date('2026-12-28T10:00:00Z'));
    expect(backup.name).toBe('furniture-builder-backup-2026-12-28.zip');
    expect(backup.items).toBe(2);
    const plan = planRestore(read(backup.bytes), empty);
    expect(plan.skipped).toEqual([]);
    expect(plan.actions.map((a) => a.table).sort()).toEqual(['designs', 'recentlyDeleted']);
    const there = planImport(backup.name, backup.bytes, { designs: [], ids: new Set() });
    expect(there.designs.map((d) => d.product)).toEqual([kept.product]);
    expect(there.skipped).toEqual([]);
    expect(there.others).toEqual([]);
    expect(there.deleted.map((x) => x.id)).toEqual([gone.id]);

    const other = device().lib;
    expect(other.add(there.designs, there.deleted)).toBe(true);
    expect(other.restore(gone.id)).toBe('ok');
    const again = planImport(backup.name, backup.bytes, other.stored());
    expect(again.deleted).toEqual([]);
  });

  it('leaves out a deleted piece whose row and document disagree on the id', () => {
    const { db, lib } = device();
    const d = piece();
    lib.save(d);
    lib.remove(d.id);
    db.prepare('UPDATE recently_deleted SET id = ?').run('other');
    const backup = exportBackup(lib.exportRows());
    const plan = planImport(backup.name, backup.bytes, { designs: [], ids: new Set() });
    expect(plan.deleted).toEqual([]);
    expect(plan.skipped).toHaveLength(1);
  });

  it('copies a row it cannot read as it is stored', () => {
    const { db, lib } = device();
    lib.save(piece());
    db.prepare('INSERT INTO designs (id, doc, updated) VALUES (?, ?, ?)').run('x', 'not json', '');
    const files = read(exportBackup(lib.exportRows()).bytes);
    expect(files.find((f) => f.path === 'designs/x.json')?.text).toBe('not json');
  });

  it('counts nothing on an empty phone', () => {
    expect(exportBackup(device().lib.exportRows()).items).toBe(0);
  });
});

describe('the rest of a web backup on the phone', () => {
  const project = () => {
    const p = newProject('Hall');
    p.items = [makeItem(p, piece())];
    return p;
  };

  it('keeps projects and other rows and writes them back to the next backup', () => {
    const p = project();
    const price = { id: 'x1', note: 'kept as stored' };
    const bytes = zipStore(
      [
        [`projects/${p.id}.json`, p],
        ['gapMarks/G-1.json', { gapId: 'G-1', decision: 'later', note: '', updatedAt: 'x' }],
        ['researchMarks/x1.json', price],
      ].map(([name, doc]) => ({
        name: name as string,
        data: new TextEncoder().encode(JSON.stringify(doc)),
      })),
    );
    const plan = planImport('b.zip', bytes, { designs: [], ids: new Set() });
    const { lib } = device();
    expect(lib.add(plan.designs, plan.deleted, plan.items)).toBe(true);
    expect(lib.load().projects.map((x) => x.name)).toEqual(['Hall']);
    const out = unzipStore(exportBackup(lib.exportRows()).bytes).names;
    expect(out).toContain(`projects/${p.id}.json`);
    expect(out).toContain('researchMarks/x1.json');
    expect(planImport('again.zip', bytes, lib.stored()).items).toEqual([]);
  });
});

describe('the phone’s import limits', () => {
  const nothing = { designs: [], ids: new Set<string>() };
  const row = (name: string, id: string) => ({
    name,
    data: new TextEncoder().encode(JSON.stringify({ id, name: 'x' })),
  });

  it('reads a repeated file name once', () => {
    const plan = planImport(
      'b.zip',
      zipStore([row('decors/a.json', 'a'), row('decors/a.json', 'b')]),
      nothing,
    );
    expect(plan.skipped.map((s) => s.reason)).toContain(
      'the .zip holds it twice; only the first is read',
    );
  });

  it('leaves out rows past the memory limit and keeps the pieces', () => {
    const d = piece();
    const bytes = zipStore([
      { name: `designs/${d.id}.json`, data: new TextEncoder().encode(JSON.stringify(d)) },
      row('decors/a.json', 'a'),
    ]);
    const plan = planImport('b.zip', bytes, nothing, 1);
    expect(plan.designs).toHaveLength(1);
    expect(plan.items).toEqual([]);
    expect(plan.skipped.map((s) => s.reason)).toContain('too large to import on a phone');
  });
});

describe('what More writes survives a backup', () => {
  it('brings back a deleted project and keeps fasteners as price rows', () => {
    const one = device();
    const project = { ...newProject('Kitchen'), items: [] };
    one.lib.saveProject(project);
    expect(one.lib.removeProject(project.id)).toBe(true);
    expect(saveFastener(one.lib, 'carcass-joint', 'Screw', 2)).toBe(true);
    const backup = exportBackup(one.lib.exportRows());

    const other = device();
    const plan = planImport(backup.name, backup.bytes, other.lib.stored());
    expect(other.lib.add(plan.designs, plan.deleted, plan.items, plan.deletedProjects)).toBe(true);
    expect(other.lib.load().deletedProjects.map((p) => p.id)).toEqual([project.id]);
    expect(fastenerOf(other.lib, 'carcass-joint')?.name).toBe('Screw');
    expect(saveFastener(other.lib, 'carcass-joint', '', 2)).toBe(true);
    expect(fastenerOf(other.lib, 'carcass-joint')).toBeUndefined();
  });
});

describe('what the newer More screens store', () => {
  const mark = { gapId: 'G-001', decision: null, note: 'n', updatedAt: '2026-12-28T00:00:00Z' };

  it('never writes over a gap mark it cannot read', () => {
    const { db, lib } = device();
    expect(lib.saveGapMarks([mark])).toBe(true);
    db.prepare("UPDATE backup_items SET doc = '{}' WHERE tbl = 'gapMarks'").run();
    expect(lib.saveGapMarks([mark])).toBe(false);
    expect(db.prepare("SELECT doc FROM backup_items WHERE tbl = 'gapMarks'").get()).toEqual({
      doc: '{}',
    });
  });

  it('keeps a project version through a backup', () => {
    const one = device();
    const version = makeVersion({ ...newProject('Kitchen'), items: [] }, 'session');
    expect(one.lib.saveProjectVersion(version)).toBe(true);
    const backup = exportBackup(one.lib.exportRows());
    const other = device();
    const plan = planImport(backup.name, backup.bytes, other.lib.stored());
    expect(other.lib.add(plan.designs, plan.deleted, plan.items, plan.deletedProjects)).toBe(true);
    expect(other.lib.projectVersions().map((v) => v.id)).toEqual([version.id]);
  });
});

// The phone's Catalog and project screens keep a project as it was before their first change (ADR-123, ADR-326).
describe('the session version on the phone', () => {
  const full = () => {
    const p = newProject('Kitchen');
    return { ...p, items: [makeItem(p, piece())] };
  };

  it('keeps the project once, before the first change', () => {
    const { lib } = device();
    const keep = sessionVersions(lib.saveProjectVersion);
    const save = vi.fn(lib.saveProjectVersion);
    const counted = sessionVersions(save);
    const p = full();
    expect(keep(p)).toBe(true);
    expect(counted(p)).toBe(true);
    expect(counted({ ...p, name: 'Changed' })).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0]).toMatchObject({ projectId: p.id, kind: 'session' });
  });

  it('keeps no empty project, and tries again after a failed save', () => {
    const save = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const keep = sessionVersions(save);
    expect(keep(newProject('Empty'))).toBe(true);
    expect(save).not.toHaveBeenCalled();
    const p = full();
    expect(keep(p)).toBe(false);
    expect(keep(p)).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
