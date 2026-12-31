// ADR-326 "Done when": a backup .zip from the web app opens in the native app with the same cut list.
import 'fake-indexeddb/auto';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { cutlist } from '@furniture-builder/core/cutlist';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { projectCutlist } from '@furniture-builder/core/projectProfiles';
import { planImport } from '../apps/mobile/src/importBackup';
import { createLibrary } from '../apps/mobile/src/library';
import { outputData } from '../apps/mobile/src/outputData';
import { backupZip } from '../src/persist/backup';
import { saveDesign, saveProject } from '../src/persist/db';

function phone() {
  const db = new DatabaseSync(':memory:');
  return createLibrary(() => ({
    execSync: (sql: string) => db.exec(sql),
    runSync: (sql: string, ...p: string[]) => db.prepare(sql).run(...p),
    getAllSync: <T>(sql: string, ...p: string[]) => db.prepare(sql).all(...p) as T[],
    withTransactionSync: (task: () => void) => {
      db.exec('BEGIN');
      task();
      db.exec('COMMIT');
    },
  }));
}
const template = (id: string) => templates.find((x) => x.id === id)!.create();

describe('a web backup on the phone', () => {
  it('gives the same cut list for a piece and a project', async () => {
    const piece = template('sideboard');
    let project = newProject('Hall');
    for (const id of ['base-door', 'sideboard'])
      project = { ...project, items: [...project.items, makeItem(project, template(id))] };
    await saveDesign(piece);
    await saveProject(project);
    const web = await backupZip();

    const lib = phone();
    const plan = planImport(web.name, new Uint8Array(await web.blob.arrayBuffer()), lib.stored());
    expect(plan.skipped).toEqual([]);
    expect(lib.add(plan.designs, plan.deleted, plan.items, plan.deletedProjects)).toBe(true);
    const { designs } = lib.load();
    const { projects } = lib.stored();
    expect(designs).toHaveLength(1);
    expect(projects).toHaveLength(1);

    const pieceRows = cutlist(buildModel(piece), piece.materials);
    expect(pieceRows.length).toBeGreaterThan(0);
    expect(outputData({ kind: 'piece', design: designs[0]! }).rows).toEqual(pieceRows);
    const projectRows = projectCutlist(project, buildProjectModel(project));
    expect(projectRows.length).toBeGreaterThan(0);
    expect(outputData({ kind: 'project', project: projects[0]! }).rows).toEqual(projectRows);
  });
});
