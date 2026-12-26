import { create } from 'zustand';
import { t } from '@furniture-builder/i18n';
import {
  lastDesignId,
  lastProjectId,
  loadDesign,
  loadProject,
  rememberLast,
  rememberLastProject,
  saveDesign,
  saveProject,
} from './libraryStore';
import { projectToSave, useDesign, type State } from './designStore';
import { sessionVersion, storeVersion } from './versions';
import { useUi } from './uiStore';
import type { Design } from '../core/types';

/** How the last autosave went, shown by the bar's badge (`src/ui/shell/SaveStatus.tsx`). */
export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';
export const useSaveState = create<{ save: SaveState }>(() => ({ save: 'idle' }));
const setSave = (save: SaveState) => useSaveState.setState({ save });

/** A save that waits for the next edit: the document it will write, and the write itself. */
interface Pending {
  id: string;
  /** The user changed it: opening something else writes it at once instead of dropping it. */
  edited: boolean;
  timer: ReturnType<typeof setTimeout>;
  write: () => Promise<void>;
}
type Slot = Pending | undefined;

type Kind = 'designs' | 'projects' | 'versions';
/** A document whose write failed: it is kept here and written again until it is stored (audit 2026-12-24, P1-05). */
interface Unsaved {
  id: string;
  kind: Kind;
  doc: unknown;
  write: () => Promise<void>;
}
const RETRY_MS = 5000;
const unsaved = new Map<string, Unsaved>();
/** The open piece or project of this id has edits storage refused: the stored row is older than the screen. */
export const hasUnsaved = (id: string): boolean => [...unsaved.values()].some((u) => u.id === id);

let flush: () => Promise<void> = async () => {};
/** Write the waiting edits now; settles when they are stored (or the write failed, which the badge says). */
export const flushAutosave = (): Promise<void> => flush();

/** Saves on their way to storage: a flush waits for these too. */
const underWay = new Set<Promise<void>>();
const tracked = (p: Promise<void>): Promise<void> => {
  underWay.add(p);
  return p.finally(() => underWay.delete(p));
};

/** Whether any of the values differs from the last run's (`Object.is`, as React compares effect dependencies). */
const changed = (prev: readonly unknown[] | null, next: readonly unknown[]) =>
  !prev || prev.some((v, i) => !Object.is(v, next[i]));

/**
 * Reopens the last piece or project, then autosaves the open piece and project shortly after each change (MU-12,
 * AD-07: moved out of the bar's badge, which now only shows `useSaveState`). Started once by the entry
 * (`src/main.tsx`) after the app is imported; returns a stop function.
 *
 * Guard (a) of the audit (architecture-target.md section 10.1): a store notification never acts by itself. It only
 * schedules one run after the current synchronous work (a microtask), which reads the store as it is then and compares
 * it with the last run, as the bar's effects did after a render. The assistant preview (src/store/assistantRun.ts)
 * changes the live store and restores it in one synchronous call, so its intermediate states are never seen and
 * nothing is written or remembered for them.
 */
export function startAutosave(): () => void {
  let stopped = false;
  // Until the reopen has settled nothing is autosaved, so the placeholder piece shown during start-up never lands in
  // the library or replaces the remembered piece.
  let started = false;
  let pieceSlot: Slot;
  let projectSlot: Slot;
  let pieceDeps: readonly unknown[] | null = null;
  let projectDeps: readonly unknown[] | null = null;
  let queued = false;
  /**
   * After a failed reopen (MU-13, decision D1): the start-up placeholder held untouched. While it stays open and
   * unedited, neither last-open pointer is written, so the next start tries the same work again.
   */
  let held: Design | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  /** The newest write per document: an older one that fails late is not kept over it. */
  const newest = new Map<string, number>();
  let writes = 0;
  /** Documents already put back on screen from `unsaved`. */
  const restored = new WeakSet<object>();
  unsaved.clear();
  setSave('idle');

  const retryAll = () => Promise.all([...unsaved.values()].map((u) => u.write()));

  function store(kind: Kind, id: string, doc: unknown, save: () => Promise<void>): Promise<void> {
    const key = `${kind}:${id}`;
    const seq = ++writes;
    newest.set(key, seq);
    unsaved.delete(key);
    setSave('saving');
    const saving = save().then(
      () => setSave(unsaved.size ? 'failed' : 'saved'),
      () => {
        if (newest.get(key) !== seq) return;
        unsaved.set(key, { id, kind, doc, write: () => store(kind, id, doc, save) });
        setSave('failed');
        clearTimeout(retry);
        if (!stopped) retry = setTimeout(() => void retryAll(), RETRY_MS);
      },
    );
    return tracked(saving);
  }

  /**
   * Work with a failed write was opened again from storage, which holds the older row: put the kept edits back on
   * screen. True when it did.
   */
  function restore(s: State): boolean {
    const open = s.project ?? s.design;
    if (restored.has(open) || s.templateEdit || (s.project ? s.projectDirtyAt : !s.pristine))
      return false;
    const u = unsaved.get(`${s.project ? 'projects' : 'designs'}:${open.id}`);
    if (!u || u.doc === open) return false;
    if (s.project) s.openProject(u.doc as NonNullable<State['project']>);
    else s.load(u.doc as Design, { fromStorage: true });
    const now = useDesign.getState();
    restored.add(now.project ?? now.design);
    return true;
  }

  /** Write a waiting save now; it is no longer waiting. */
  function writeNow(slot: Slot): Promise<void> {
    if (!slot) return Promise.resolve();
    clearTimeout(slot.timer);
    return slot.write();
  }

  /** Autosave the open piece shortly after each change; also save a freshly opened template. */
  function piece(s: State): Slot {
    if (!started) return undefined;
    // Pieces inside a project are saved with the project, never into the library; template edits go to the template.
    if (s.project || s.templateEdit) return undefined;
    rememberLast(s.design.id);
    // Opened from storage and untouched: nothing to write (an old file is upgraded only when edited).
    if (s.pristine) return undefined;
    const design = s.design;
    const write = () => {
      pieceSlot = undefined;
      return store('designs', design.id, design, () => saveDesign(design));
    };
    const edited = !!s.dirtyAt;
    return { id: design.id, edited, timer: setTimeout(write, edited ? 400 : 0), write };
  }

  /** Session bases already handed to storage; a failed write stays in `unsaved` and is written again. */
  const keptBases = new WeakSet<object>();
  function keepBase(base: NonNullable<State['sessionBase']>): Promise<void> {
    if (keptBases.has(base)) return Promise.resolve();
    keptBases.add(base);
    if (useDesign.getState().sessionBase === base) useDesign.setState({ sessionBase: null });
    const v = sessionVersion(base);
    return v ? store('versions', v.id, v, () => storeVersion(v)) : Promise.resolve();
  }

  /** Projects autosave too, and are reopened next time. */
  function project(s: State): Slot {
    // A template being edited has no project on screen; the last-open pointer stays (audit 2026-12-24, P1-68).
    if (!started || s.templateEdit) return undefined;
    rememberLastProject(s.project?.id ?? null);
    const p = s.project;
    if (!p || !s.projectDirtyAt) return undefined;
    // The project as it was opened is kept as a version at its first change (ADR-123, G-155). Taken now, so a quick
    // switch to another project cannot lose it.
    const base =
      s.sessionBase && s.sessionBase !== p && s.sessionBase.id === p.id ? s.sessionBase : null;
    const toSave = projectToSave(s);
    const write = async () => {
      projectSlot = undefined;
      const doc = toSave();
      await Promise.all([
        base ? keepBase(base) : undefined,
        store('projects', p.id, doc, () => saveProject(doc)),
      ]);
    };
    return { id: p.id, edited: true, timer: setTimeout(write, 400), write };
  }

  function run() {
    queued = false;
    if (stopped) return;
    const s = useDesign.getState();
    // The store change schedules the next run, which sees the restored work.
    if (restore(s)) return;
    const pd = [s.design, s.dirtyAt, started];
    const jd = [s.project, s.projectDirtyAt, started];
    if (held) {
      if (s.design === held && s.pristine && !s.project && !s.templateEdit) {
        pieceDeps = pd;
        projectDeps = jd;
        return;
      }
      // Something else was opened or the placeholder was edited: both pointers follow the open work again.
      held = null;
      pieceDeps = null;
      projectDeps = null;
    }
    if (changed(pieceDeps, pd)) {
      pieceDeps = pd;
      // Another piece or a project was opened before the last edit was written: write it now, never drop it.
      const waiting = pieceSlot;
      pieceSlot = undefined;
      if (waiting?.edited && (s.project || s.design.id !== waiting.id)) void writeNow(waiting);
      clearTimeout(waiting?.timer);
      pieceSlot = piece(s);
    }
    if (changed(projectDeps, jd)) {
      projectDeps = jd;
      const waiting = projectSlot;
      projectSlot = undefined;
      if (waiting && s.project?.id !== waiting.id) void writeNow(waiting);
      clearTimeout(waiting?.timer);
      projectSlot = project(s);
    }
  }
  const schedule = () => {
    if (queued || stopped) return;
    queued = true;
    queueMicrotask(run);
  };
  const off = useDesign.subscribe(schedule);
  // The page may be ended while it is hidden (a closed tab, a phone short of memory): the waiting edit is written now.
  const onHide = () => {
    if (document.visibilityState === 'hidden') void flush();
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onHide);
  flush = async () => {
    if (stopped) return;
    if (queued) run();
    await Promise.all([writeNow(pieceSlot), writeNow(projectSlot)]);
    await retryAll();
    await Promise.all(underWay);
  };
  // A hidden or closing page may never run the timer: write the waiting edits at once (audit 2026-12-24, P1-17).
  const onPageHide = () => void flush();
  if (typeof window !== 'undefined') window.addEventListener?.('pagehide', onPageHide);
  schedule();

  // Reopen the last piece or project on this device.
  const done = () => {
    started = true;
    schedule();
  };
  // Work opened or edited while the reopen was pending stays on screen (audit 2026-12-24, P1-70).
  const first = useDesign.getState();
  const untouched = () => {
    const s = useDesign.getState();
    return s.design === first.design && s.project === first.project && !s.templateEdit;
  };
  // The reopen failed (MU-13): keep both pointers, treat the placeholder as untouched, write nothing and say so.
  const failed = () => {
    if (stopped || !untouched()) return;
    useDesign.getState().markPristine();
    held = useDesign.getState().design;
    useUi.getState().setNotice({
      ok: false,
      text: t('Could not reopen your last work. Nothing was overwritten.'),
    });
  };
  const pid = lastProjectId();
  if (pid) {
    loadProject(pid)
      .then((p) => {
        // Missing or unreadable is a failed reopen too (audit 2026-12-24, P1-20).
        if (!p) failed();
        else if (!stopped && untouched()) useDesign.getState().openProject(p);
      }, failed)
      .catch(() => {})
      .finally(done);
  } else {
    const id = lastDesignId();
    if (id)
      loadDesign(id)
        .then((d) => {
          if (!d) failed();
          else if (!stopped && untouched()) useDesign.getState().load(d, { fromStorage: true });
        }, failed)
        .catch(() => {})
        .finally(done);
    // Nothing to reopen: the start-up placeholder is saved only once it is edited, so a fresh device lists nothing.
    else {
      useDesign.getState().markPristine();
      done();
    }
  }

  return () => {
    stopped = true;
    off();
    if (typeof window !== 'undefined') window.removeEventListener?.('pagehide', onPageHide);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onHide);
    clearTimeout(pieceSlot?.timer);
    clearTimeout(projectSlot?.timer);
    clearTimeout(retry);
  };
}
