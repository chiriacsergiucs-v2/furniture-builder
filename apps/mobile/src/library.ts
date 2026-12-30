// ADR-326: what is saved on the phone. Rows hold the same design documents as the web app (ADR-011). A row this app
// cannot read is counted and left as it is, never deleted (ADR-012). Deleting moves the row to Recently deleted, as in
// the web app (ADR-305). No screen code and no phone module, so the root tests can cover it; `device.ts` opens it.
import { decodeRow, encodeRow, purgeDue, type BackupTable } from '@furniture-builder/core/backup';
import { validateLocalTemplate, type LocalTemplate } from '@furniture-builder/core/catalog/local';
import { newId, upgradeDesign, validateDesign } from '@furniture-builder/core/design';
import { imageRowProblems } from '@furniture-builder/core/surface';
import { isObj } from '@furniture-builder/core/guards';
import {
  validateBand,
  validateDecor,
  type Band,
  type Decor,
} from '@furniture-builder/core/materials';
import type { GapMark } from '@furniture-builder/core/gaps';
import { readGapMarks } from './gapMarks';
import type { PriceEntry } from '@furniture-builder/core/prices';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  validateProjectTemplate,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { validateVersion, type ProjectVersion } from '@furniture-builder/core/projectVersion';
import { validateProject } from '@furniture-builder/core/projectValidate';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { parseLang, type Lang } from '@furniture-builder/i18n';

/** The part of expo-sqlite's database that is used here. */
interface Db {
  execSync(sql: string): void;
  runSync(sql: string, ...params: string[]): unknown;
  getAllSync<T>(sql: string, ...params: string[]): T[];
  withTransactionSync(task: () => void): void;
}

export interface Deleted {
  id: string;
  name: string;
  deletedAt: string;
}

/** One file of a web backup other than a piece, kept as its text so the phone's backup writes it back. */
export interface BackupItem {
  table: Exclude<BackupTable, 'designs' | 'accountLinks'>;
  /** The row's key in its web table (`rowKey`). */
  key: string;
  text: string;
}

/** An imported project: `project` when this app can read it; `name` as stored either way. */
export interface ListedProject {
  key: string;
  name: string;
  project?: Project;
}

/** The stored rows as written, for a backup. */
export interface StoredRows {
  designs: { id: string; doc: string }[];
  deleted: (Deleted & { doc: string; updated: string })[];
  items: BackupItem[];
  deletedProjects?: (Deleted & { doc: string })[];
}

// Tables are only ever added here; a shipped one is not changed (ADR-012).
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS designs (id TEXT PRIMARY KEY, doc TEXT NOT NULL, updated TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS recently_deleted (id TEXT PRIMARY KEY, name TEXT NOT NULL, deleted TEXT NOT NULL, doc TEXT NOT NULL, updated TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
  // What a web backup holds besides pieces. Only a readable template row is ever changed or removed (own templates).
  'CREATE TABLE IF NOT EXISTS backup_items (tbl TEXT NOT NULL, key TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (tbl, key))',
  // Recently deleted projects (the projects themselves stay rows of `backup_items`, so a backup takes them as before).
  'CREATE TABLE IF NOT EXISTS deleted_projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, deleted TEXT NOT NULL, doc TEXT NOT NULL)',
];

/** The stored document, as written, when it is a valid design. */
function readDoc(text: string): Design | undefined {
  try {
    const doc: unknown = repairTwoFaced(JSON.parse(text));
    return validateDesign(doc).length === 0 ? (doc as Design) : undefined;
  } catch {
    return undefined;
  }
}

/** A stored row's JSON; undefined when it cannot be read. */
function readRow(text: string): unknown {
  try {
    return repairTwoFaced(decodeRow(text));
  } catch {
    return undefined;
  }
}

function listedProject(key: string, text: string): ListedProject {
  const doc = readRow(text);
  if (isObj(doc) && validateProject(doc).length === 0) {
    const project = doc as unknown as Project;
    return { key, name: project.name, project };
  }
  return { key, name: isObj(doc) && typeof doc.name === 'string' ? doc.name : key };
}

/** The template of a stored template row, when it is valid. */
function readTemplate(text: string): LocalTemplate | undefined {
  const row = readRow(text);
  const template = isObj(row) && isObj(row.template) ? row.template : row;
  return template !== undefined && validateLocalTemplate(template).length === 0
    ? (template as LocalTemplate)
    : undefined;
}

/** A stored project template row: `template` when this app can read it. */
export interface ListedProjectTemplate {
  key: string;
  name: string;
  template?: ProjectTemplate;
}

/** A row in the web's `projectTemplates` shape; a template that cannot be read keeps its stored name. */
function listedTemplate(key: string, text: string): ListedProjectTemplate {
  const row = readRow(text);
  try {
    if (
      isObj(row) &&
      typeof row.name === 'string' &&
      typeof row.updatedAt === 'string' &&
      validateProjectTemplate(row.template).length === 0
    )
      return { key, name: row.name, template: row.template as unknown as ProjectTemplate };
  } catch {
    // Listed as unreadable.
  }
  return { key, name: isObj(row) && typeof row.name === 'string' ? row.name : key };
}

function readVersion(text: string): ProjectVersion | undefined {
  const row = readRow(text);
  try {
    return validateVersion(row).length === 0 ? (row as ProjectVersion) : undefined;
  } catch {
    return undefined;
  }
}

const newestFirst = (a: ListedProject, b: ListedProject) =>
  String(b.project?.updatedAt ?? '').localeCompare(String(a.project?.updatedAt ?? ''));

export function createLibrary(open: () => Db) {
  let opened: Db | undefined;
  /** The database, opened on first use; a failed open is tried again next time. */
  function database(): Db {
    if (!opened) {
      const db = open();
      for (const sql of SCHEMA) db.execSync(sql);
      opened = db;
    }
    return opened;
  }

  const docs = (table: 'projects' | 'templates') =>
    database().getAllSync<{ key: string; doc: string }>(
      'SELECT key, doc FROM backup_items WHERE tbl = ?',
      table,
    );

  /** The projects and templates, read once; every write here updates or drops it. */
  let imported: { projects: ListedProject[]; templates: LocalTemplate[] } | undefined;
  const readImported = () =>
    (imported ??= {
      projects: docs('projects')
        .map((r) => listedProject(r.key, r.doc))
        .sort(newestFirst),
      templates: docs('templates').flatMap((r) => readTemplate(r.doc) ?? []),
    });

  /** The readable versions, newest first, read once (ADR-123); every write here updates or drops it. */
  let versions: ProjectVersion[] | undefined;
  const byDate = (a: ProjectVersion, b: ProjectVersion) => b.savedAt.localeCompare(a.savedAt);

  const rowsOf = (table: 'projectTemplates' | 'projectVersions') =>
    database().getAllSync<{ key: string; doc: string }>(
      'SELECT key, doc FROM backup_items WHERE tbl = ?',
      table,
    );

  const rowText = (table: 'gapMarks' | 'projectTemplates' | 'projectVersions', key: string) =>
    database().getAllSync<{ doc: string }>(
      'SELECT doc FROM backup_items WHERE tbl = ? AND key = ?',
      table,
      key,
    )[0]?.doc;

  const removeRow = (table: 'projectTemplates' | 'projectVersions', key: string) =>
    database().runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', table, key);

  /** A template row may be written over or removed only when it is absent or readable (ADR-012). */
  function mayChange(id: string): boolean {
    return database()
      .getAllSync<{ doc: string }>(
        'SELECT doc FROM backup_items WHERE tbl = ? AND key = ?',
        'templates',
        id,
      )
      .every((r) => readTemplate(r.doc) !== undefined);
  }

  /** Edits the database has not taken yet. They stay in memory and are written again with the next save. */
  const unsaved = new Map<string, Design>();

  /** Never throws: what cannot be written stays in `unsaved`. */
  function flush(): void {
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

  /** Project edits not written yet, as `unsaved`. */
  const unsavedProjects = new Map<string, Project>();

  const projectRow = (id: string) =>
    database().getAllSync<{ doc: string }>(
      "SELECT doc FROM backup_items WHERE tbl = 'projects' AND key = ?",
      id,
    )[0];

  /** `list` with the edits not written yet. */
  const withUnsaved = (list: ListedProject[]): ListedProject[] =>
    unsavedProjects.size
      ? [
          ...[...unsavedProjects.values()].map((project) => ({
            key: project.id,
            name: project.name,
            project,
          })),
          ...list.filter((x) => !unsavedProjects.has(x.key)),
        ].sort(newestFirst)
      : list;

  function flushProjects(): void {
    try {
      for (const [id, project] of unsavedProjects) {
        const row = projectRow(id);
        // A row this app cannot read is never written over (ADR-012).
        if (row && !listedProject(id, row.doc).project) continue;
        database().runSync(
          "INSERT OR REPLACE INTO backup_items (tbl, key, doc) VALUES ('projects', ?, ?)",
          id,
          encodeRow(project),
        );
        unsavedProjects.delete(id);
        if (imported)
          imported.projects = [
            { key: id, name: project.name, project },
            ...imported.projects.filter((x) => x.key !== id),
          ].sort(newestFirst);
      }
    } catch {
      // Still in `unsavedProjects`.
    }
  }

  return {
    /** Save a new or edited project; the caller has validated it. Never throws, as `save`. False: kept in memory only. */
    saveProject(project: Project): boolean {
      unsavedProjects.set(project.id, project);
      flushProjects();
      return !unsavedProjects.has(project.id);
    },

    /** Move a project to Recently deleted. False: nothing was moved. */
    removeProject(id: string, now = new Date()): boolean {
      flushProjects();
      if (unsavedProjects.has(id)) return false;
      try {
        const db = database();
        db.withTransactionSync(() => {
          const row = projectRow(id);
          if (!row) throw new Error('missing');
          db.runSync(
            'INSERT INTO deleted_projects (id, name, deleted, doc) VALUES (?, ?, ?, ?)',
            id,
            listedProject(id, row.doc).name,
            now.toISOString(),
            row.doc,
          );
          db.runSync("DELETE FROM backup_items WHERE tbl = 'projects' AND key = ?", id);
        });
        imported = undefined;
        return true;
      } catch {
        return false;
      }
    },

    restoreProject(id: string): 'ok' | 'taken' | 'failed' {
      try {
        const db = database();
        if (unsavedProjects.has(id) || projectRow(id)) return 'taken';
        db.withTransactionSync(() => {
          db.runSync(
            "INSERT INTO backup_items (tbl, key, doc) SELECT 'projects', id, doc FROM deleted_projects WHERE id = ?",
            id,
          );
          db.runSync('DELETE FROM deleted_projects WHERE id = ?', id);
        });
        imported = undefined;
        return 'ok';
      } catch {
        return 'failed';
      }
    },

    /** Only on the person's confirm. */
    deleteProjectForever(id: string): boolean {
      try {
        database().runSync('DELETE FROM deleted_projects WHERE id = ?', id);
        return true;
      } catch {
        return false;
      }
    },

    /** The saved designs, newest first. `failed`: the database cannot be read, or an edit is not written yet. */
    load(): {
      designs: Design[];
      deleted: Deleted[];
      projects: ListedProject[];
      templates: LocalTemplate[];
      deletedProjects: Deleted[];
      unreadable: number;
      failed: boolean;
    } {
      let rows: { doc: string }[] = [];
      let deleted: Deleted[] = [];
      let failed = unsaved.size > 0 || unsavedProjects.size > 0;
      let deletedProjects: Deleted[] = [];
      try {
        rows = database().getAllSync<{ doc: string }>(
          'SELECT doc FROM designs ORDER BY updated DESC',
        );
        deleted = database().getAllSync<Deleted>(
          'SELECT id, name, deleted AS deletedAt FROM recently_deleted ORDER BY deleted DESC',
        );
        deletedProjects = database().getAllSync<Deleted>(
          'SELECT id, name, deleted AS deletedAt FROM deleted_projects ORDER BY deleted DESC',
        );
      } catch {
        failed = true;
      }
      let others: ReturnType<typeof readImported> = { projects: [], templates: [] };
      try {
        others = readImported();
      } catch {
        failed = true;
      }
      const designs: Design[] = [];
      for (const row of rows) {
        const doc = readDoc(row.doc);
        // Unreadable ones are counted below; the row stays.
        if (doc) designs.push(upgradeDesign(doc));
      }
      const unreadable = rows.length - designs.length;
      const kept = [...unsaved.values(), ...designs.filter((d) => !unsaved.has(d.id))];
      // A stored date that is not text sorts last; its row is kept.
      const at = (d: Design) => (typeof d.updatedAt === 'string' ? d.updatedAt : '');
      return {
        designs: kept.sort((a, b) => at(b).localeCompare(at(a))),
        deleted,
        ...others,
        projects: withUnsaved(others.projects),
        deletedProjects,
        unreadable,
        failed,
      };
    },

    /** Never throws: what cannot be written is kept in memory and reported by `load`. */
    save(design: Design): void {
      unsaved.set(design.id, design);
      flush();
    },

    /** Move a saved design to Recently deleted. False: nothing was moved. */
    remove(id: string, now = new Date()): boolean {
      flush();
      // A row that lacks the latest edits is not moved over them.
      if (unsaved.has(id)) return false;
      try {
        const db = database();
        db.withTransactionSync(() => {
          const [row] = db.getAllSync<{ doc: string; updated: string }>(
            'SELECT doc, updated FROM designs WHERE id = ?',
            id,
          );
          if (!row) throw new Error('missing');
          // A plain INSERT: a row already in Recently deleted is never overwritten.
          db.runSync(
            'INSERT INTO recently_deleted (id, name, deleted, doc, updated) VALUES (?, ?, ?, ?, ?)',
            id,
            readDoc(row.doc)?.name ?? '',
            now.toISOString(),
            row.doc,
            row.updated,
          );
          db.runSync('DELETE FROM designs WHERE id = ?', id);
        });
        return true;
      } catch {
        return false;
      }
    },

    /** Put a deleted row back under its own id, unchanged; refused when the id is saved again. */
    restore(id: string): 'ok' | 'taken' | 'failed' {
      try {
        const db = database();
        if (unsaved.has(id) || db.getAllSync('SELECT id FROM designs WHERE id = ?', id).length)
          return 'taken';
        db.withTransactionSync(() => {
          db.runSync(
            'INSERT INTO designs (id, doc, updated) SELECT id, doc, updated FROM recently_deleted WHERE id = ?',
            id,
          );
          db.runSync('DELETE FROM recently_deleted WHERE id = ?', id);
        });
        return 'ok';
      } catch {
        return 'failed';
      }
    },

    /** Only on the person's confirm. */
    deleteForever(id: string): boolean {
      try {
        database().runSync('DELETE FROM recently_deleted WHERE id = ?', id);
        return true;
      } catch {
        return false;
      }
    },

    /** At app start: remove rows deleted more than 30 days ago that can be read; the others are kept. */
    purge(now = new Date()): void {
      try {
        const db = database();
        const rows = db.getAllSync<{ id: string; deleted: string; doc: string }>(
          'SELECT id, deleted, doc FROM recently_deleted',
        );
        for (const row of rows) {
          if (purgeDue(row.deleted, now) && readDoc(row.doc))
            db.runSync('DELETE FROM recently_deleted WHERE id = ?', row.id);
        }
        for (const row of db.getAllSync<{ id: string; deleted: string; doc: string }>(
          'SELECT id, deleted, doc FROM deleted_projects',
        )) {
          if (purgeDue(row.deleted, now) && listedProject(row.id, row.doc).project)
            db.runSync('DELETE FROM deleted_projects WHERE id = ?', row.id);
        }
      } catch {
        // Tried again at the next start.
      }
    },

    /**
     * What an import compares with: every readable stored document, and every id and key in use. Throws when
     * unreadable.
     */
    stored(): {
      designs: Design[];
      ids: Set<string>;
      projects: Project[];
      templates: LocalTemplate[];
      keys: Partial<Record<BackupTable, Set<string>>>;
    } {
      const rows = database().getAllSync<{ id: string; doc: string }>(
        'SELECT id, doc FROM designs',
      );
      const gone = database().getAllSync<{ id: string }>('SELECT id FROM recently_deleted');
      const designs = rows.flatMap((r) => readDoc(r.doc) ?? []);
      const keys: Partial<Record<BackupTable, Set<string>>> = {
        recentlyDeleted: new Set(gone.map((r) => `designs:${r.id}`)),
      };
      for (const r of database().getAllSync<{ tbl: BackupTable; key: string }>(
        'SELECT tbl, key FROM backup_items',
      ))
        (keys[r.tbl] ??= new Set()).add(r.key);
      // A deleted project keeps its id and its Recently deleted key, so an import takes neither.
      for (const r of database().getAllSync<{ id: string }>('SELECT id FROM deleted_projects')) {
        (keys.projects ??= new Set()).add(r.id);
        keys.recentlyDeleted!.add(`projects:${r.id}`);
      }
      for (const id of unsavedProjects.keys()) (keys.projects ??= new Set()).add(id);
      return {
        projects: withUnsaved(docs('projects').map((r) => listedProject(r.key, r.doc))).flatMap(
          (x) => x.project ?? [],
        ),
        templates: docs('templates').flatMap((r) => readTemplate(r.doc) ?? []),
        keys,
        designs: [...designs, ...unsaved.values()],
        ids: new Set([...rows, ...gone].map((r) => r.id).concat([...unsaved.keys()])),
      };
    },

    /** Every stored row, unreadable ones too; an edit not written yet wins over its row. Throws when unreadable. */
    exportRows(): StoredRows {
      flush();
      flushProjects();
      const db = database();
      const designs = new Map(
        db
          .getAllSync<{ id: string; doc: string }>('SELECT id, doc FROM designs')
          .map((r) => [r.id, r.doc]),
      );
      for (const [id, d] of unsaved) designs.set(id, JSON.stringify(d));
      return {
        designs: [...designs].map(([id, doc]) => ({ id, doc })),
        deleted: db.getAllSync<StoredRows['deleted'][number]>(
          'SELECT id, name, deleted AS deletedAt, doc, updated FROM recently_deleted',
        ),
        items: [
          ...db
            .getAllSync<BackupItem>('SELECT tbl AS "table", key, doc AS text FROM backup_items')
            .filter((x) => x.table !== 'projects' || !unsavedProjects.has(x.key)),
          ...[...unsavedProjects].map(([key, p]) => ({
            table: 'projects' as const,
            key,
            text: encodeRow(p),
          })),
        ],
        deletedProjects: db.getAllSync<Deleted & { doc: string }>(
          'SELECT id, name, deleted AS deletedAt, doc FROM deleted_projects',
        ),
      };
    },

    /** Add what was imported, all or none; a saved row is never overwritten. */
    add(
      designs: Design[],
      deleted: StoredRows['deleted'] = [],
      items: BackupItem[] = [],
      deletedProjects: NonNullable<StoredRows['deletedProjects']> = [],
    ): boolean {
      try {
        const db = database();
        db.withTransactionSync(() => {
          for (const d of designs)
            db.runSync(
              'INSERT INTO designs (id, doc, updated) VALUES (?, ?, ?)',
              d.id,
              JSON.stringify(d),
              d.updatedAt,
            );
          for (const d of deleted)
            db.runSync(
              'INSERT INTO recently_deleted (id, name, deleted, doc, updated) VALUES (?, ?, ?, ?, ?)',
              d.id,
              d.name,
              d.deletedAt,
              d.doc,
              d.updated,
            );
          for (const p of deletedProjects)
            db.runSync(
              'INSERT INTO deleted_projects (id, name, deleted, doc) VALUES (?, ?, ?, ?)',
              p.id,
              p.name,
              p.deletedAt,
              p.doc,
            );
          for (const x of items)
            db.runSync(
              'INSERT INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
              x.table,
              x.key,
              x.text,
            );
        });
        imported = undefined;
        versions = undefined;
        return true;
      } catch {
        return false;
      }
    },

    /** The stored 3D model rows, as text. */
    modelRows(): string[] {
      return database()
        .getAllSync<{ doc: string }>('SELECT doc FROM backup_items WHERE tbl = ?', 'models')
        .map((r) => r.doc);
    },

    /**
     * The readable pictures no saved row names, as the web app's clean-up finds them: pieces, projects, templates, kept
     * versions and Recently deleted, unreadable rows too. `keep` holds ids undo can bring back. Throws when unreadable.
     */
    unusedImages(keep: Iterable<string> = []): string[] {
      const db = database();
      const images = db.getAllSync<{ key: string; doc: string }>(
        'SELECT key, doc FROM backup_items WHERE tbl = ?',
        'images',
      );
      const docs = [
        'SELECT doc FROM designs',
        'SELECT doc FROM recently_deleted',
        'SELECT doc FROM deleted_projects',
        "SELECT doc FROM backup_items WHERE tbl != 'images'",
      ].flatMap((sql) => db.getAllSync<{ doc: string }>(sql).map((r) => r.doc));
      for (const d of [...unsaved.values(), ...unsavedProjects.values()])
        docs.push(JSON.stringify(d));
      const text = docs.join('\n');
      const kept = new Set(keep);
      return images
        .filter((r) => {
          const row = readRow(r.doc);
          // A picture this app cannot read is never deleted (ADR-012).
          return (
            imageRowProblems(row).length === 0 && !kept.has(r.key) && !text.includes(`"${r.key}"`)
          );
        })
        .map((r) => r.key);
    },

    /** Only on the person's confirm. All or none. */
    removeImages(ids: string[]): boolean {
      try {
        const db = database();
        db.withTransactionSync(() => {
          for (const id of ids)
            db.runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', 'images', id);
        });
        return true;
      } catch {
        return false;
      }
    },

    /** The rows of the pictures or 3D models kept here (media.ts reads them). Throws when unreadable. */
    mediaKeys(table: 'images' | 'models'): string[] {
      return database()
        .getAllSync<{ key: string }>('SELECT key FROM backup_items WHERE tbl = ?', table)
        .map((r) => r.key);
    },

    /** One picture or model row as stored; undefined when there is none or the storage cannot be read. */
    media(table: 'images' | 'models', key: string): string | undefined {
      try {
        return database().getAllSync<{ doc: string }>(
          'SELECT doc FROM backup_items WHERE tbl = ? AND key = ?',
          table,
          key,
        )[0]?.doc;
      } catch {
        return undefined;
      }
    },

    /** A new picture or model row; one already stored is never written over. */
    addMedia(table: 'images' | 'models', key: string, text: string): boolean {
      try {
        database().runSync(
          'INSERT INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
          table,
          key,
          text,
        );
        return true;
      } catch {
        return false;
      }
    },

    /** Only on the person's confirm, after `mentions` says nothing uses it. */
    removeModel(key: string): boolean {
      try {
        database().runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', 'models', key);
        return true;
      } catch {
        return false;
      }
    },

    /** Whether any saved, deleted or kept document other than a model row holds `id`. Throws when unreadable. */
    mentions(id: string): boolean {
      const rows = this.exportRows();
      const needle = `"${id}"`;
      return [
        ...rows.designs.map((r) => r.doc),
        ...rows.deleted.map((r) => r.doc),
        ...(rows.deletedProjects ?? []).map((r) => r.doc),
        ...rows.items.filter((x) => x.table !== 'models').map((x) => x.text),
      ].some((text) => text.includes(needle));
    },

    /** The templates saved on this phone, made here or imported. Throws when unreadable. */
    templates(): LocalTemplate[] {
      return readImported().templates;
    },

    /** Add a template, or replace the readable one of its id. Stored as the web app stores it, so a backup holds it. */
    saveTemplate(template: LocalTemplate): boolean {
      try {
        if (validateLocalTemplate(template).length || !mayChange(template.id)) return false;
        const { id, updatedAt } = template;
        database().runSync(
          'INSERT OR REPLACE INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
          'templates',
          id,
          encodeRow({ id, updatedAt, template }),
        );
        imported = undefined;
        return true;
      } catch {
        return false;
      }
    },

    /** Only on the person's confirm. A row this app cannot read is kept. */
    removeTemplate(id: string): boolean {
      try {
        if (!mayChange(id)) return false;
        database().runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', 'templates', id);
        imported = undefined;
        return true;
      } catch {
        return false;
      }
    },

    /** The project templates, newest first; a row that cannot be read is named and kept. Throws when unreadable. */
    projectTemplates(): ListedProjectTemplate[] {
      return rowsOf('projectTemplates')
        .map((r) => listedTemplate(r.key, r.doc))
        .sort((a, b) =>
          // A restored row may carry a date that is not text.
          String(b.template?.updatedAt ?? '').localeCompare(String(a.template?.updatedAt ?? '')),
        );
    },

    /** Add a project template, or replace the readable one of its id, in the web app's row shape. */
    saveProjectTemplate(template: ProjectTemplate): boolean {
      try {
        const { id, name, updatedAt } = template;
        const old = rowText('projectTemplates', id);
        if (validateProjectTemplate(template).length) return false;
        if (old !== undefined && !listedTemplate(id, old).template) return false;
        database().runSync(
          "INSERT OR REPLACE INTO backup_items (tbl, key, doc) VALUES ('projectTemplates', ?, ?)",
          id,
          encodeRow({ id, name, updatedAt, template }),
        );
        return true;
      } catch {
        return false;
      }
    },

    /** Only on the person's confirm. A row this app cannot read is kept. */
    removeProjectTemplate(id: string): boolean {
      try {
        const old = rowText('projectTemplates', id);
        if (old === undefined || !listedTemplate(id, old).template) return false;
        removeRow('projectTemplates', id);
        return true;
      } catch {
        return false;
      }
    },

    /** Every readable kept version, newest first; the others stay stored (ADR-012). Throws when unreadable. */
    projectVersions(): ProjectVersion[] {
      versions ??= rowsOf('projectVersions')
        .flatMap((r) => readVersion(r.doc) ?? [])
        .sort(byDate);
      return [...versions];
    },

    /** A new version row; one already stored is never written over. */
    saveProjectVersion(version: ProjectVersion): boolean {
      try {
        database().runSync(
          "INSERT INTO backup_items (tbl, key, doc) VALUES ('projectVersions', ?, ?)",
          version.id,
          encodeRow(version),
        );
        const saved = readVersion(encodeRow(version));
        if (versions && saved) versions = [saved, ...versions].sort(byDate);
        return true;
      } catch {
        return false;
      }
    },

    /** Only on the person's confirm. */
    removeProjectVersion(id: string): boolean {
      try {
        const old = rowText('projectVersions', id);
        if (old === undefined || !readVersion(old)) return false;
        removeRow('projectVersions', id);
        versions = versions?.filter((v) => v.id !== id);
        return true;
      } catch {
        return false;
      }
    },

    /** A stored picture (the web app's `images` row); undefined when absent or unreadable. */
    imageRow(id: string): { type: string; bytes: ArrayBuffer } | undefined {
      try {
        const [stored] = database().getAllSync<{ doc: string }>(
          "SELECT doc FROM backup_items WHERE tbl = 'images' AND key = ?",
          id,
        );
        const row = stored && readRow(stored.doc);
        return isObj(row) && !imageRowProblems(row).length
          ? (row as unknown as { type: string; bytes: ArrayBuffer })
          : undefined;
      } catch {
        return undefined;
      }
    },

    /** A new picture; one already stored is never written over. */
    saveImageRow(row: { id: string; bytes: ArrayBuffer } & Record<string, unknown>): boolean {
      try {
        if (imageRowProblems(row).length) return false;
        database().runSync(
          "INSERT INTO backup_items (tbl, key, doc) VALUES ('images', ?, ?)",
          row.id,
          encodeRow(row),
        );
        return true;
      } catch {
        return false;
      }
    },

    /** The decor list a backup brought; rows that cannot be read are left out and kept. */
    decors(): Decor[] {
      try {
        return database()
          .getAllSync<{ doc: string }>('SELECT doc FROM backup_items WHERE tbl = ?', 'decors')
          .flatMap((r) => {
            const row = readRow(r.doc);
            return validateDecor(row) ? [row] : [];
          });
      } catch {
        return [];
      }
    },

    /** The band list a backup or an import brought; rows that cannot be read are left out and kept. */
    bands(): Band[] {
      try {
        return database()
          .getAllSync<{ doc: string }>('SELECT doc FROM backup_items WHERE tbl = ?', 'bands')
          .flatMap((r) => {
            const row = readRow(r.doc);
            return validateBand(row) ? [row] : [];
          });
      } catch {
        return [];
      }
    },

    /**
     * Puts the person's decor or band list in place of the one kept, as the web app does; empty removes it. Only on
     * their choice of a file or their confirm. Rows this app cannot read are kept (ADR-012). All or nothing.
     */
    replaceList(table: 'decors' | 'bands', rows: (Decor | Band)[]): boolean {
      try {
        const db = database();
        const valid = table === 'decors' ? validateDecor : validateBand;
        if (!rows.every(valid)) return false;
        db.withTransactionSync(() => {
          for (const r of db.getAllSync<{ key: string; doc: string }>(
            'SELECT key, doc FROM backup_items WHERE tbl = ?',
            table,
          ))
            if (valid(readRow(r.doc)))
              db.runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', table, r.key);
          for (const row of rows)
            db.runSync(
              'INSERT INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
              table,
              row.id,
              encodeRow(row),
            );
        });
        return true;
      } catch {
        return false;
      }
    },

    /** A stored device setting; undefined when there is none or the storage cannot be read. */
    setting(key: string): string | undefined {
      try {
        const [row] = database().getAllSync<{ value: string }>(
          'SELECT value FROM settings WHERE key = ?',
          key,
        );
        return row?.value;
      } catch {
        return undefined;
      }
    },

    /** Stores a device setting; `null` removes it. False: nothing was written. */
    saveSetting(key: string, value: string | null): boolean {
      try {
        if (value === null) database().runSync('DELETE FROM settings WHERE key = ?', key);
        else
          database().runSync(
            'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            key,
            value,
          );
        return true;
      } catch {
        return false;
      }
    },

    /** The chosen language; English until one is stored. */
    lang(): Lang {
      try {
        const [row] = database().getAllSync<{ value: string }>(
          'SELECT value FROM settings WHERE key = ?',
          'lang',
        );
        return parseLang(row?.value);
      } catch {
        return 'en';
      }
    },

    /** The stored price and fastener rows, as text (`readPriceRows`). */
    priceRows(): string[] {
      try {
        return database()
          .getAllSync<{ doc: string }>('SELECT doc FROM backup_items WHERE tbl = ?', 'prices')
          .map((r) => r.doc);
      } catch {
        return [];
      }
    },

    /** The person's own edit, so the row of the same id is replaced; all or none. */
    savePrices(entries: PriceEntry[]): boolean {
      try {
        const db = database();
        db.withTransactionSync(() => {
          for (const e of entries)
            db.runSync(
              'INSERT OR REPLACE INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
              'prices',
              e.id,
              encodeRow(e),
            );
        });
        return true;
      } catch {
        return false;
      }
    },

    /** Only when the person empties a price. */
    removePrice(id: string): boolean {
      try {
        database().runSync('DELETE FROM backup_items WHERE tbl = ? AND key = ?', 'prices', id);
        return true;
      } catch {
        return false;
      }
    },

    /** The Gaps page's marks as stored (ADR-101), the web app's `gapMarks` rows, so a backup carries them. */
    gapMarkRows(): string[] {
      return database()
        .getAllSync<{ doc: string }>('SELECT doc FROM backup_items WHERE tbl = ?', 'gapMarks')
        .map((r) => r.doc);
    },

    /** All or none. */
    saveGapMarks(marks: GapMark[]): boolean {
      try {
        // A stored mark that cannot be read is never written over (ADR-012).
        for (const m of marks) {
          const old = rowText('gapMarks', m.gapId);
          if (old !== undefined && !readGapMarks([old])[m.gapId]) return false;
        }
        const db = database();
        db.withTransactionSync(() => {
          for (const m of marks)
            db.runSync(
              'INSERT OR REPLACE INTO backup_items (tbl, key, doc) VALUES (?, ?, ?)',
              'gapMarks',
              m.gapId,
              encodeRow(m),
            );
        });
        return true;
      } catch {
        return false;
      }
    },

    saveLang(lang: Lang): boolean {
      try {
        database().runSync(
          'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
          'lang',
          lang,
        );
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** A new saved design from a template. */
export function copyOf(design: Design): Design {
  const now = new Date().toISOString();
  return { ...design, id: newId(), createdAt: now, updatedAt: now };
}
