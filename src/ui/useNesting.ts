import { hasErrors } from '../core/build';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { CutRow } from '../core/cutlist';
import { t } from '@furniture-builder/i18n';
import { nest } from '../core/nesting';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { useView, type ViewData } from '../store/useView';

type NestState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; results: NestResult[]; jobs: NestJob[]; rows: CutRow[] }
  | { status: 'error'; error: string };

/** One view's layout, shared by everything that shows it. */
interface Layout {
  state: NestState;
  listeners: Set<() => void>;
  /** Drops the layout in flight; null when none is. */
  stop: (() => void) | null;
}

const IDLE: NestState = { status: 'idle' };
const layouts = new WeakMap<ViewData, Layout>();
/** The idle worker, reused by the next layout. A busy one is never reused: it would queue the new job. */
let spare: Worker | null = null;
let lastId = 0;

function layoutOf(view: ViewData): Layout {
  let layout = layouts.get(view);
  if (!layout) layouts.set(view, (layout = { state: IDLE, listeners: new Set(), stop: null }));
  return layout;
}

function start(view: ViewData, layout: Layout) {
  let worker: Worker | null = null;
  const set = (state: NestState) => {
    layout.state = state;
    layout.listeners.forEach((f) => f());
  };
  const timer = setTimeout(() => {
    const jobs = view.jobs(),
      rows = view.cutRows;
    const id = ++lastId;
    set({ status: 'running' });
    const finish = (msg: NestResponse) => {
      if (msg.id !== id) return;
      if (worker) {
        if (spare) worker.terminate();
        else spare = worker;
        worker = null;
      }
      layout.stop = null;
      set(
        'results' in msg
          ? { status: 'done', results: msg.results, jobs, rows }
          : { status: 'error', error: msg.error },
      );
    };
    try {
      worker = spare ?? createNestWorker();
      spare = null;
      worker.onmessage = (e: MessageEvent<NestResponse>) => finish(e.data);
      worker.onerror = () => {
        // A worker that failed answers nothing more: the next layout starts a new one.
        worker?.terminate();
        worker = null;
        finish({ id, error: t('The sheet layout could not run in this browser.') });
      };
      worker.postMessage({ id, jobs });
    } catch {
      try {
        finish({ id, results: jobs.map((j) => nest(j)) });
      } catch (err) {
        finish({ id, error: String(err) });
      }
    }
  }, 250);
  layout.stop = () => {
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    layout.stop = null;
    layout.state = IDLE;
  };
}

/**
 * Lay out sheets in a Web Worker whenever the design changes while the Sheets tab is open (ADR-018).
 * Falls back to the main thread if workers are unavailable. Designs with errors are never laid out.
 * Every caller showing the same view shares one worker and one result.
 */
export function useNesting(active: boolean): NestState & { blocked: boolean } {
  const view = useView();
  const blocked = hasErrors(view);
  const on = active && !blocked;

  const subscribe = useCallback(
    (listener: () => void) => {
      if (!on) return () => {};
      const layout = layoutOf(view);
      layout.listeners.add(listener);
      if (!layout.stop && layout.state.status !== 'done') start(view, layout);
      return () => {
        layout.listeners.delete(listener);
        if (!layout.listeners.size) layout.stop?.();
      };
    },
    [on, view],
  );
  const state = useSyncExternalStore(subscribe, () => (on ? layoutOf(view).state : IDLE));
  // The same object until the layout changes, so what is derived from it is not recomputed on every render.
  return useMemo(() => ({ ...state, blocked }), [state, blocked]);
}
