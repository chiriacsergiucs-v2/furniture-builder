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
import { useDesign, type State } from './designStore';
import { keepSessionVersion } from './versions';
import { useUi } from './uiStore';
import type { Design } from '../core/types';

/** How the last autosave went, shown by the bar's badge (`src/ui/shell/SaveStatus.tsx`). */
export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';
export const useSaveState = create<{ save: SaveState }>(() => ({ save: 'idle' }));
const setSave = (save: SaveState) => useSaveState.setState({ save });

type Timer = ReturnType<typeof setTimeout> | undefined;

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
  let pieceTimer: Timer;
  let projectTimer: Timer;
  let pieceDeps: readonly unknown[] | null = null;
  let projectDeps: readonly unknown[] | null = null;
  let queued = false;
  /**
   * After a failed reopen (MU-13, decision D1): the start-up placeholder held untouched. While it stays open and
   * unedited, neither last-open pointer is written, so the next start tries the same work again.
   */
  let held: Design | null = null;
  setSave('idle');

  /** Autosave the open piece shortly after each change; also save a freshly opened template. */
  function piece(s: State): Timer {
    if (!started) return undefined;
    // Pieces inside a project are saved with the project, never into the library; template edits go to the template.
    if (s.project || s.templateEdit) return undefined;
    rememberLast(s.design.id);
    // Opened from storage and untouched: nothing to write (an old file is upgraded only when edited).
    if (s.pristine) return undefined;
    const design = s.design;
    return setTimeout(
      () => {
        setSave('saving');
        saveDesign(design)
          .then(() => setSave('saved'))
          .catch(() => setSave('failed'));
      },
      s.dirtyAt ? 400 : 0,
    );
  }

  /** Projects autosave too, and are reopened next time. */
  function project(s: State): Timer {
    if (!started) return undefined;
    rememberLastProject(s.project?.id ?? null);
    const p = s.project;
    if (!p || !s.projectDirtyAt) return undefined;
    return setTimeout(() => {
      setSave('saving');
      // The project as it was opened is kept as a version at its first change (ADR-123, G-155).
      void keepSessionVersion().catch(() => {});
      saveProject(p)
        .then(() => setSave('saved'))
        .catch(() => setSave('failed'));
    }, 400);
  }

  function run() {
    queued = false;
    if (stopped) return;
    const s = useDesign.getState();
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
      clearTimeout(pieceTimer);
      pieceTimer = piece(s);
    }
    if (changed(projectDeps, jd)) {
      projectDeps = jd;
      clearTimeout(projectTimer);
      projectTimer = project(s);
    }
  }
  const schedule = () => {
    if (queued || stopped) return;
    queued = true;
    queueMicrotask(run);
  };
  const off = useDesign.subscribe(schedule);
  schedule();

  // Reopen the last piece or project on this device.
  const done = () => {
    started = true;
    schedule();
  };
  // The reopen failed (MU-13): keep both pointers, treat the placeholder as untouched, write nothing and say so.
  const failed = () => {
    if (stopped) return;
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
        if (p && !stopped) useDesign.getState().openProject(p);
      }, failed)
      .catch(() => {})
      .finally(done);
  } else {
    const id = lastDesignId();
    if (id)
      loadDesign(id)
        .then((d) => {
          if (d && !stopped) useDesign.getState().load(d, { fromStorage: true });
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
    clearTimeout(pieceTimer);
    clearTimeout(projectTimer);
  };
}
