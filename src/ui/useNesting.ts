import { hasErrors } from '../core/build';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { CutRow } from '../core/cutlist';
import { t } from '@furniture-builder/i18n';
import { nest } from '../core/nesting';
import { withoutRunParts } from '../core/shopping';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { useView } from '../store/useView';

type NestState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; results: NestResult[]; jobs: NestJob[]; rows: CutRow[] }
  | { status: 'error'; error: string };

type Stored =
  | Exclude<NestState, { status: 'done' }>
  | { status: 'done'; results: NestResult[]; jobs: NestJob[] };

/** The layout of one set of jobs, shared by everything that shows it. */
interface Layout {
  state: Stored;
  listeners: Set<() => void>;
  /** Drops the layout in flight; null when none is. */
  stop: (() => void) | null;
}

const IDLE: Stored = { status: 'idle' };
const layouts = new Map<string, Layout>();
/** Finished layouts nobody shows that are kept, so that going back to them lays out nothing. */
const KEPT = 4;
/** The idle worker, reused by the next layout. A busy one is never reused: it would queue the new job. */
let spare: Worker | null = null;
let lastId = 0;

function layoutOf(key: string): Layout {
  let layout = layouts.get(key);
  if (!layout) layouts.set(key, (layout = { state: IDLE, listeners: new Set(), stop: null }));
  return layout;
}

function evict() {
  const unused = [...layouts].filter(([, l]) => !l.listeners.size && !l.stop);
  for (const [key] of unused.slice(0, Math.max(0, unused.length - KEPT))) layouts.delete(key);
}

function start(key: string, layout: Layout, delay: number) {
  let worker: Worker | null = null;
  const set = (state: Stored) => {
    layout.state = state;
    layout.listeners.forEach((f) => f());
  };
  const timer = setTimeout(() => {
    const jobs = JSON.parse(key) as NestJob[];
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
          ? { status: 'done', results: msg.results, jobs }
          : { status: 'error', error: msg.error },
      );
    };
    // The raw exception is for the console; the page says what to do.
    const fail = (err: unknown) => {
      console.error('sheet layout failed', err);
      finish({
        id,
        error: t(
          'The sheet layout failed. Check the sheet and part sizes, then change one to run it again.',
        ),
      });
    };
    try {
      worker = spare ?? createNestWorker();
      spare = null;
      worker.onmessage = (e: MessageEvent<NestResponse>) =>
        'results' in e.data ? finish(e.data) : fail(e.data.error);
      worker.onerror = () => {
        // A worker that failed answers nothing more: the next layout starts a new one.
        worker?.terminate();
        worker = null;
        finish({
          id,
          error: t(
            'The sheet layout could not run in this browser. Update the browser or try another one.',
          ),
        });
      };
      worker.postMessage({ id, jobs });
    } catch {
      try {
        finish({ id, results: jobs.map((j) => nest(j)) });
      } catch (err) {
        fail(err);
      }
    }
  }, delay);
  layout.stop = () => {
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    layout.stop = null;
    layout.state = IDLE;
  };
}

/**
 * Lay out sheets in a Web Worker while the Sheets tab is open, whenever what is to be laid out changes (ADR-018): an
 * edit that changes no part lays out nothing (audit P6-14). Falls back to the main thread if workers are unavailable.
 * Designs with errors are never laid out. Every caller with the same jobs shares one worker and one result.
 */
export function useNesting(
  active: boolean,
  /** Panel ids that take no sheet: run parts bought as products (audit P1-10). */
  without?: ReadonlySet<string>,
  /** How long the parts must rest before they are laid out, ms. */
  delay = 250,
): NestState & { blocked: boolean; fresh: boolean } {
  const view = useView();
  const blocked = hasErrors(view);
  const input = useMemo(() => {
    if (!active || blocked) return null;
    const rows = without?.size ? withoutRunParts(view.cutRows, without) : view.cutRows;
    return { rows, key: JSON.stringify(view.jobs(rows)) };
  }, [active, blocked, view, without]);
  const key = input?.key;

  const subscribe = useCallback(
    (listener: () => void) => {
      if (key === undefined) return () => {};
      const layout = layoutOf(key);
      layout.listeners.add(listener);
      if (!layout.stop && layout.state.status !== 'done') start(key, layout, delay);
      return () => {
        layout.listeners.delete(listener);
        if (!layout.listeners.size) layout.stop?.();
        evict();
      };
    },
    [key, delay],
  );
  const stored = useSyncExternalStore(subscribe, () =>
    key === undefined ? IDLE : (layouts.get(key)?.state ?? IDLE),
  );
  // A layout of the same jobs is shown with the rows of this view.
  const current = useMemo<NestState>(
    () => (stored.status === 'done' ? { ...stored, rows: input?.rows ?? [] } : stored),
    [stored, input],
  );
  // Until the next layout starts, the last one stays on the page.
  const [last, setLast] = useState<NestState>(current);
  if (current.status !== 'idle' && current !== last) setLast(current);
  const shown = current.status === 'idle' ? last : current;
  const fresh = current.status === 'done';
  // The same object until the layout changes, so what is derived from it is not recomputed on every render.
  return useMemo(() => ({ ...shown, blocked, fresh }), [shown, blocked, fresh]);
}
