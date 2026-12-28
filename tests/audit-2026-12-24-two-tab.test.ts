import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { newProject } from '@furniture-builder/core/project';
import * as dbm from '../src/persist/db';
import { flushAutosave, startAutosave } from '../src/store/autosave';
import { useDesign } from '../src/store/designStore';

// Audit 2026-12-24, P1-21: two tabs save the same work; keep both, never overwrite or recreate. The other tab is a
// direct write to the table.
const settle = () => new Promise((r) => setTimeout(r, 20));
let stop = () => {};
beforeEach(async () => {
  await dbm.db.designs.clear();
  await dbm.db.projects.clear();
  // The store outlives a test: without this the next saver writes the last test's work again.
  useDesign.getState().load(templates[0].create(), { fromStorage: true });
});
afterEach(() => stop());

const LATER = '2099-01-01T00:00:00.000Z';

/** A saved piece or project, opened in this tab with autosave on. */
async function openPiece() {
  const d = templates[0].create();
  await dbm.saveDesign(d);
  stop = startAutosave();
  await settle();
  useDesign.getState().load((await dbm.loadDesign(d.id))!, { fromStorage: true });
  await settle();
  return d;
}
async function openProject() {
  const p = newProject('Kitchen');
  await dbm.saveProject(p);
  stop = startAutosave();
  await settle();
  useDesign.getState().openProject((await dbm.loadProject(p.id))!);
  await settle();
  return p;
}
async function save() {
  await settle();
  await flushAutosave();
  await settle();
  await flushAutosave();
}
const renamePiece = async (name: string) => {
  useDesign.getState().rename(name);
  await save();
};
const renameProject = async (name: string) => {
  useDesign.getState().updateProject((p) => ({ ...p, name }));
  await save();
};
const pieceNames = async () => (await dbm.db.designs.toArray()).map((r) => r.name).sort();
const projectNames = async () => (await dbm.db.projects.toArray()).map((r) => r.name).sort();

describe('two tabs, one piece (P1-21)', () => {
  it('a row changed in the other tab stays, and the edits go to a copy', async () => {
    const d = await openPiece();
    const theirs = { ...d, name: 'Theirs', updatedAt: LATER };
    await dbm.db.designs.put({ id: d.id, name: theirs.name, updatedAt: LATER, design: theirs });
    await renamePiece('Mine');
    expect(await pieceNames()).toEqual(['Mine (copy)', 'Theirs']);
    expect(useDesign.getState().design.id).not.toBe(d.id);
    // Later edits go on to the same copy.
    await renamePiece('Mine 2');
    expect(await pieceNames()).toEqual(['Mine 2', 'Theirs']);
  });

  it('a row deleted in the other tab is not recreated', async () => {
    const d = await openPiece();
    await dbm.db.designs.delete(d.id);
    await renamePiece('Mine');
    expect(await dbm.db.designs.get(d.id)).toBeUndefined();
    expect(await pieceNames()).toEqual(['Mine (copy)']);
  });

  it('quick edits in one tab make no copy', async () => {
    const d = await openPiece();
    useDesign.getState().rename('One');
    await settle();
    const first = flushAutosave();
    useDesign.getState().rename('Two');
    await settle();
    await Promise.all([first, flushAutosave()]);
    await renamePiece('Three');
    expect(await pieceNames()).toEqual(['Three']);
    expect(useDesign.getState().design.id).toBe(d.id);
  });
});

describe('two tabs, one project (P1-21)', () => {
  it('a row changed in the other tab stays, and the edits go to a copy', async () => {
    const p = await openProject();
    const theirs = { ...p, name: 'Theirs', updatedAt: LATER };
    await dbm.db.projects.put({ id: p.id, name: theirs.name, updatedAt: LATER, project: theirs });
    await renameProject('Mine');
    expect(await projectNames()).toEqual(['Mine (copy)', 'Theirs']);
    expect(useDesign.getState().project!.id).not.toBe(p.id);
  });

  it('a row deleted in the other tab is not recreated', async () => {
    const p = await openProject();
    await dbm.db.projects.delete(p.id);
    await renameProject('Mine');
    expect(await dbm.db.projects.get(p.id)).toBeUndefined();
    expect(await projectNames()).toEqual(['Mine (copy)']);
  });

  it('quick edits in one tab make no copy', async () => {
    const p = await openProject();
    useDesign.getState().updateProject((x) => ({ ...x, name: 'One' }));
    await settle();
    const first = flushAutosave();
    useDesign.getState().updateProject((x) => ({ ...x, name: 'Two' }));
    await settle();
    await Promise.all([first, flushAutosave()]);
    await renameProject('Three');
    expect(await projectNames()).toEqual(['Three']);
    expect(useDesign.getState().project!.id).toBe(p.id);
  });
});
