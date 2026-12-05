// @vitest-environment jsdom
// Characterization (MU-01, RC-10, AUD-001): what the rendered `SaveStatus` (src/ui/shell/SaveStatus.tsx) reopens,
// writes and remembers today. It pins the behaviour of the unchanged code, also where that looks wrong (AUD-001).
//
// Set-up (testing-audit.md section 6.4). Every case uses the real design store and the fake IndexedDB, with
// `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })` so the 400 ms delay is run by the test while the fake
// IndexedDB still finds a real `setImmediate` (approach 1). `src/store/libraryStore.ts` is mocked as a pass-through
// that records its calls and, only in the cases that say so, lets the test hold or reject a load or a save with its
// own promise (approach 2). Per case: 1, 6 and the failed reopen use approach 2 (a held load, a rejected save or load,
// so they pin the calls made to the library store as well as the stored rows); 2, 3, 4, 5, 7, 8 and 9 use approach 1
// alone (the pass-through only records), and count rows and pointers in the database.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { makeItem, newProject, type Project } from '../src/core/project';
import type { CabinetParams } from '../src/core/types';
import {
  db,
  lastDesignId,
  lastProjectId,
  rememberLast,
  rememberLastProject,
  saveDesign as storeDesign,
  saveProject as storeProject,
} from '../src/persist/db';
import { previewPlan } from '../src/store/assistantRun';
import { useDesign } from '../src/store/designStore';
import { SaveStatus } from '../src/ui/shell/SaveStatus';

type Lib = typeof import('../src/store/libraryStore');
const ctl = vi.hoisted(() => ({
  calls: [] as string[],
  loadProject: null as unknown,
  loadDesign: null as unknown,
  saveDesign: null as unknown,
  saveProject: null as unknown,
}));
vi.mock('../src/store/libraryStore', async (orig) => {
  const real = await orig<Lib>();
  const via =
    <A extends unknown[], R>(
      name: string,
      held: () => unknown,
      fn: (...a: A) => R,
      label: (...a: A) => string,
    ) =>
    (...a: A): R => {
      ctl.calls.push(`${name}(${label(...a)})`);
      const h = held() as ((...x: A) => R) | null;
      return (h ?? fn)(...a);
    };
  return {
    ...real,
    loadProject: via(
      'loadProject',
      () => ctl.loadProject,
      real.loadProject,
      (id: string) => id,
    ),
    loadDesign: via(
      'loadDesign',
      () => ctl.loadDesign,
      real.loadDesign,
      (id: string) => id,
    ),
    saveDesign: via(
      'saveDesign',
      () => ctl.saveDesign,
      real.saveDesign,
      (d: { id: string }) => d.id,
    ),
    saveProject: via(
      'saveProject',
      () => ctl.saveProject,
      real.saveProject,
      (p: { id: string }) => p.id,
    ),
  };
});

const st = () => useDesign.getState();
const tpl = (id: string) => templates.find((x) => x.id === id)!.create();
const width = (d: { product: { params: unknown } }) => (d.product.params as CabinetParams).width;
function project(n = 2, name = 'Saved'): Project {
  let p = newProject(name);
  for (let i = 0; i < n; i++) p = { ...p, items: [...p.items, makeItem(p, tpl('base-door'))] };
  return p;
}

/** Let the fake IndexedDB and the promise chains finish; `setImmediate` stays real. */
async function flush() {
  for (let i = 0; i < 30; i++) await new Promise<void>((r) => setImmediate(r));
}
/** Run `fn` inside `act`, then let storage settle. */
async function run(fn: () => unknown = () => {}) {
  await act(async () => {
    await fn();
    await flush();
  });
}
/** Move the 400 ms clock on by `ms`, then let storage settle. */
const tick = (ms: number) => run(() => void vi.advanceTimersByTime(ms));
const mount = () => run(() => void render(<SaveStatus shown />));
const rows = async () => ({
  designs: await db.designs.count(),
  projects: await db.projects.count(),
  versions: await db.projectVersions.count(),
});
const writes = () => ctl.calls.filter((c) => c.startsWith('save'));
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  ctl.calls = [];
  ctl.loadProject = ctl.loadDesign = ctl.saveDesign = ctl.saveProject = null;
  await Promise.all([db.designs.clear(), db.projects.clear(), db.projectVersions.clear()]);
  localStorage.clear();
  useDesign.setState({ templateEdit: null });
  st().load(tpl('chest'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('SaveStatus autosave characterization (MU-01)', () => {
  it('1. nothing is written before the reopen settles (approach 2: a held load)', async () => {
    const stored = project(1, 'Remembered');
    await storeProject(stored);
    rememberLastProject(stored.id);
    const held = deferred<Project | undefined>();
    ctl.loadProject = () => held.promise;
    ctl.calls = [];
    const placeholder = st().design;
    await mount();
    // The placeholder is edited while the reopen is still pending.
    await run(() => st().updateParams('cabinet', { width: 555 }));
    await tick(2000);
    expect(ctl.calls).toEqual([`loadProject(${stored.id})`]);
    expect(await rows()).toEqual({ designs: 0, projects: 1, versions: 0 });
    expect(lastDesignId()).toBeNull();
    expect(lastProjectId()).toBe(stored.id);
    expect(st().design.id).toBe(placeholder.id);
    // The reopen settles: the stored project opens, and still nothing was written.
    await run(() => held.resolve(stored));
    await tick(2000);
    expect(st().project?.id).toBe(stored.id);
    expect(writes()).toEqual([]);
    expect(await rows()).toEqual({ designs: 0, projects: 1, versions: 0 });
    expect(lastProjectId()).toBe(stored.id);
  });

  it('2. the placeholder is never saved when nothing is remembered, but its id is remembered', async () => {
    const placeholder = st().design;
    await mount();
    await tick(2000);
    expect(await rows()).toEqual({ designs: 0, projects: 0, versions: 0 });
    expect(writes()).toEqual([]);
    expect(st().pristine).toBe(true);
    // Pinned as it is: the pointer names a piece that was never saved (the effect remembers before it checks pristine).
    expect(lastDesignId()).toBe(placeholder.id);
    expect(lastProjectId()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('3. one write per burst of edits, 400 ms after the last', async () => {
    await mount();
    await run(() => st().updateParams('cabinet', { width: 601 }));
    await tick(300);
    await run(() => st().updateParams('cabinet', { width: 602 }));
    await tick(300);
    await run(() => st().updateParams('cabinet', { width: 603 }));
    await tick(399);
    expect(writes()).toEqual([]);
    expect((await rows()).designs).toBe(0);
    await tick(1);
    const id = st().design.id;
    expect(writes()).toEqual([`saveDesign(${id})`]);
    const row = await db.designs.get(id);
    expect(width(row!.design)).toBe(603);
    expect(screen.getByRole('status').textContent).toBe('Saved on this device');
    expect(lastDesignId()).toBe(id);
    await tick(5000);
    expect(writes()).toHaveLength(1);
  });

  it('4. a piece inside a project is not written to the library', async () => {
    const p = project();
    await mount();
    await run(() => st().openProject(p));
    await run(() => st().editItem(p.items[0].id));
    await run(() => st().updateParams('cabinet', { width: 777 }));
    await tick(2000);
    expect(st().project).not.toBeNull();
    expect(ctl.calls.filter((c) => c.startsWith('saveDesign'))).toEqual([]);
    expect((await rows()).designs).toBe(0);
    // The pointer of the library piece is the one remembered at mount; the project's piece did not replace it.
    expect(lastDesignId()).not.toBe(st().design.id);
  });

  it('5. the project write also asks for a session version', async () => {
    const p = project(2, 'Kitchen');
    await mount();
    await run(() => st().openProject(p));
    await tick(2000);
    expect(await rows()).toEqual({ designs: 0, projects: 0, versions: 0 });
    await run(() => st().updateItem(p.items[0].id, { quantity: 4 }));
    await tick(399);
    expect(await rows()).toEqual({ designs: 0, projects: 0, versions: 0 });
    await tick(1);
    expect(writes()).toEqual([`saveProject(${p.id})`]);
    expect(await rows()).toEqual({ designs: 0, projects: 1, versions: 1 });
    const version = (await db.projectVersions.toArray())[0];
    expect(version.projectId).toBe(p.id);
    expect(version.kind).toBe('session');
    expect((await db.projects.get(p.id))!.project.items[0].quantity).toBe(4);
    expect(lastProjectId()).toBe(p.id);
    expect(screen.getByRole('status').textContent).toBe('Saved on this device');
    // A second burst writes the project again but keeps no second session version.
    await run(() => st().updateItem(p.items[0].id, { quantity: 5 }));
    await tick(400);
    expect(writes()).toHaveLength(2);
    expect((await rows()).versions).toBe(1);
  });

  it('6. a failed write gives the failed state (approach 2: a rejected save)', async () => {
    await mount();
    ctl.saveDesign = () => Promise.reject(new Error('QuotaExceededError'));
    await run(() => st().updateParams('cabinet', { width: 650 }));
    await tick(400);
    expect(writes()).toEqual([`saveDesign(${st().design.id})`]);
    expect(screen.getByRole('status').className).toContain('failed');
    expect(screen.getByRole('status').textContent).toBe('Not saved — browser storage unavailable');
    expect((await rows()).designs).toBe(0);
    // A failed project write is shown the same way.
    ctl.saveProject = () => Promise.reject(new Error('QuotaExceededError'));
    const p = project();
    await run(() => st().openProject(p));
    await run(() => st().updateItem(p.items[0].id, { quantity: 2 }));
    await tick(400);
    expect(screen.getByRole('status').className).toContain('failed');
  });

  it('7. the last-project pointer during a template edit', async () => {
    const p = project(2, 'Open');
    await storeProject(p);
    rememberLastProject(p.id);
    await mount();
    expect(st().project?.id).toBe(p.id);
    expect(lastProjectId()).toBe(p.id);
    ctl.calls = [];
    const draft = (await import('../src/core/catalog/local')).shadowOf(
      (await import('../src/core/catalog')).findFamily('bookcase')!,
    );
    await run(() => st().editTemplateVariant(draft, draft.family.variants[0].id));
    await tick(2000);
    expect(st().templateEdit).not.toBeNull();
    expect(st().project).toBeNull();
    // Pinned as it is: the project is closed during the edit, so its pointer is cleared; nothing is written.
    expect(lastProjectId()).toBeNull();
    expect(writes()).toEqual([]);
    expect((await rows()).designs).toBe(0);
    await run(() => st().updateCabinet({ height: 1500 }));
    await tick(2000);
    expect(writes()).toEqual([]);
    expect((await rows()).designs).toBe(0);
    expect(lastProjectId()).toBeNull();
  });

  describe('8. the assistant preview leaves no write and no pointer change', () => {
    const plan = [{ action: 'resizePiece', args: { key: 'width', value: 1000 } }];
    const projectPlan = (id: string) => [
      { action: 'resizeItem', args: { id, key: 'width', value: 900 } },
    ];

    it('on an open piece, untouched since it was opened from storage', async () => {
      const d = tpl('chest');
      await storeDesign(d);
      rememberLast(d.id);
      await mount();
      expect(st().design.id).toBe(d.id);
      expect(st().pristine).toBe(true);
      ctl.calls = [];
      const before = st().design;
      await run(() => expect(previewPlan(plan).ok).toBe(true));
      await tick(2000);
      expect(st().design).toBe(before);
      expect(writes()).toEqual([]);
      expect(await rows()).toEqual({ designs: 1, projects: 0, versions: 0 });
      expect((await db.designs.get(d.id))!.updatedAt).toBe(d.updatedAt);
      expect(lastDesignId()).toBe(d.id);
      expect(lastProjectId()).toBeNull();
    });

    it('on an open piece with unsaved edits: exactly the pre-preview document is written, once', async () => {
      await mount();
      await run(() => st().updateParams('cabinet', { width: 640 }));
      const id = st().design.id;
      await run(() => expect(previewPlan(plan).ok).toBe(true));
      await tick(2000);
      expect(writes()).toEqual([`saveDesign(${id})`]);
      expect(await rows()).toEqual({ designs: 1, projects: 0, versions: 0 });
      expect(width((await db.designs.get(id))!.design)).toBe(640);
      expect(lastDesignId()).toBe(id);
    });

    it('on an open project, untouched since it was opened', async () => {
      const p = project(2, 'Stored');
      await storeProject(p);
      rememberLastProject(p.id);
      await mount();
      expect(st().project?.id).toBe(p.id);
      ctl.calls = [];
      const before = st().project;
      await run(() => expect(previewPlan(projectPlan(p.items[0].id)).ok).toBe(true));
      await tick(2000);
      expect(st().project).toBe(before);
      expect(writes()).toEqual([]);
      expect(await rows()).toEqual({ designs: 0, projects: 1, versions: 0 });
      expect((await db.projects.get(p.id))!.updatedAt).toBe(p.updatedAt);
      expect(lastProjectId()).toBe(p.id);
    });

    it('on an open project with unsaved edits: exactly the pre-preview project is written, once', async () => {
      const p = project(2, 'Edited');
      await mount();
      await run(() => st().openProject(p));
      await run(() => st().updateItem(p.items[0].id, { quantity: 3 }));
      const edited = st().project!;
      await run(() => expect(previewPlan(projectPlan(p.items[0].id)).ok).toBe(true));
      await tick(2000);
      expect(st().project).toBe(edited);
      expect(writes()).toEqual([`saveProject(${p.id})`]);
      const row = (await db.projects.get(p.id))!;
      expect(row.project.items[0].quantity).toBe(3);
      expect(row.project.items[0].design).toEqual(edited.items[0].design);
      expect(lastProjectId()).toBe(p.id);
    });
  });

  it('9. a preview commits on the live store and restores it; the 400 ms delay then writes nothing', async () => {
    const d = tpl('chest');
    await storeDesign(d);
    rememberLast(d.id);
    await mount();
    const seen: { dirtyAt: number; pristine: boolean }[] = [];
    const off = useDesign.subscribe((s) => seen.push({ dirtyAt: s.dirtyAt, pristine: s.pristine }));
    const start = { dirtyAt: st().dirtyAt, pristine: st().pristine };
    expect(start).toEqual({ dirtyAt: 0, pristine: true });
    await run(() => {
      previewPlan([{ action: 'resizePiece', args: { key: 'width', value: 1000 } }]);
    });
    off();
    // In between, the store was dirty and no longer pristine; afterwards it is exactly as before.
    expect(seen.some((s) => s.dirtyAt !== 0 && !s.pristine)).toBe(true);
    expect({ dirtyAt: st().dirtyAt, pristine: st().pristine }).toEqual(start);
    await tick(400);
    await tick(2000);
    expect(writes()).toEqual([]);
    expect(await rows()).toEqual({ designs: 1, projects: 0, versions: 0 });
    expect(lastDesignId()).toBe(d.id);
  });

  it('after a FAILED reopen of a project: placeholder saved, pointers replaced (AUD-001, pinned as it is)', async () => {
    const stored = project(1, 'Remembered');
    await storeProject(stored);
    rememberLastProject(stored.id);
    ctl.loadProject = () => Promise.reject(new Error('read failed'));
    const placeholder = st().design;
    await mount();
    await tick(2000);
    expect(st().project).toBeNull();
    expect(st().pristine).toBe(false);
    expect(writes()).toEqual([`saveDesign(${placeholder.id})`]);
    expect(await rows()).toEqual({ designs: 1, projects: 1, versions: 0 });
    expect(lastProjectId()).toBeNull();
    expect(lastDesignId()).toBe(placeholder.id);
  });

  it('after a FAILED reopen of a piece: placeholder saved, pointer replaced (AUD-001, pinned as it is)', async () => {
    const stored = tpl('chest');
    await storeDesign(stored);
    rememberLast(stored.id);
    ctl.loadDesign = () => Promise.reject(new Error('read failed'));
    const placeholder = st().design;
    await mount();
    await tick(2000);
    expect(placeholder.id).not.toBe(stored.id);
    expect(writes()).toEqual([`saveDesign(${placeholder.id})`]);
    expect(await rows()).toEqual({ designs: 2, projects: 0, versions: 0 });
    expect(lastDesignId()).toBe(placeholder.id);
  });
});
