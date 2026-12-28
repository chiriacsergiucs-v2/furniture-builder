import { hasErrors } from '@furniture-builder/core/build';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import type { CutRow } from '@furniture-builder/core/cutlist';
import { withoutRunParts } from '@furniture-builder/core/shopping';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { useView } from '../store/useView';
import { postNestJobs } from './nestRun';

type NestState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; results: NestResult[]; jobs: NestJob[]; rows: CutRow[] }
  | { status: 'error'; error: string };

type Combined =
  | Exclude<NestState, { status: 'done' }>
  | { status: 'done'; results: NestResult[]; jobs: NestJob[] };

/** The layout of one material's job, shared by everything that shows it. */
type Stored =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; result: NestResult }
  | { status: 'error'; error: string };

interface Layout {
  state: Stored;
  listeners: Set<() => void>;
  /** Drops the layout in flight; null when none is. */
  stop: (() => void) | null;
}

const IDLE = { status: 'idle' } as const;
/** By the job's JSON: a material whose job did not change is not laid out again (G-732). */
const layouts = new Map<string, Layout>();
/** Finished materials nobody shows that are kept, so that going back to them lays out nothing. */
const KEPT = 24;
/** The jobs waiting for the one worker, and the one it lays out. */
const queue: string[] = [];
let current: { key: string; id: number } | null = null;
let worker: Worker | null = null;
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

function set(layout: Layout, state: Stored) {
  layout.state = state;
  layout.listeners.forEach((f) => f());
}

function discard() {
  worker?.terminate();
  worker = null;
}

function pump() {
  if (current) return;
  const key = queue.shift();
  if (key === undefined) return;
  const id = ++lastId;
  current = { key, id };
  const finish = (msg: NestResponse) => {
    if (msg.id !== id || current?.id !== id) return;
    current = null;
    const layout = layouts.get(key);
    if (layout) {
      layout.stop = null;
      set(
        layout,
        'results' in msg
          ? { status: 'done', result: msg.results[0] }
          : { status: 'error', error: msg.error },
      );
    }
    pump();
  };
  postNestJobs(
    id,
    [JSON.parse(key) as NestJob],
    () => (worker ??= createNestWorker()),
    discard,
    finish,
  );
}

function start(key: string, layout: Layout, delay: number) {
  const timer = setTimeout(() => {
    set(layout, { status: 'running' });
    queue.push(key);
    pump();
  }, delay);
  layout.stop = () => {
    clearTimeout(timer);
    layout.stop = null;
    layout.state = IDLE;
    const at = queue.indexOf(key);
    if (at >= 0) queue.splice(at, 1);
    if (current?.key === key) {
      // A busy worker would queue the next job behind the dropped one.
      current = null;
      discard();
      pump();
    }
  };
}

/** The materials' layouts as one: an error of any, else done when all are. */
function combine(states: Stored[], jobs: NestJob[]): Combined {
  const failed = states.find((s) => s.status === 'error');
  if (failed) return failed;
  const results = states.flatMap((s) => (s.status === 'done' ? [s.result] : []));
  if (results.length === states.length) return { status: 'done', results, jobs };
  return states.some((s) => s.status === 'running') ? { status: 'running' } : IDLE;
}

/** What `useSyncExternalStore` reads: the same object until a material's layout changes. */
function reader(wanted: { jobs: NestJob[]; keys: string[] } | null): () => Combined {
  let seen: Stored[] | null = null;
  let out: Combined = IDLE;
  return () => {
    if (!wanted) return IDLE;
    const states = wanted.keys.map((k) => layouts.get(k)?.state ?? IDLE);
    if (!seen || states.some((s, i) => s !== seen![i])) {
      seen = states;
      out = combine(states, wanted.jobs);
    }
    return out;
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
    const jobs = view.jobs(rows);
    const keys = jobs.map((j) => JSON.stringify(j));
    return { rows, jobs, keys, key: keys.join('\n') };
  }, [active, blocked, view, without]);
  const key = input?.key;
  // Changes only with the jobs, not with every new view.
  const wanted = useMemo(
    () =>
      key === undefined
        ? null
        : {
            jobs: key ? key.split('\n').map((k) => JSON.parse(k) as NestJob) : [],
            keys: key ? key.split('\n') : [],
          },
    [key],
  );

  const subscribe = useCallback(
    (listener: () => void) => {
      const keys = wanted?.keys ?? [];
      for (const k of keys) {
        const layout = layoutOf(k);
        layout.listeners.add(listener);
        if (!layout.stop && layout.state.status !== 'done') start(k, layout, delay);
      }
      return () => {
        for (const k of keys) layouts.get(k)?.listeners.delete(listener);
        // Later, so that a material the next jobs still hold keeps its layout in flight.
        queueMicrotask(() => {
          for (const k of keys) {
            const layout = layouts.get(k);
            if (layout && !layout.listeners.size) layout.stop?.();
          }
          evict();
        });
      };
    },
    [wanted, delay],
  );
  const read = useMemo(() => reader(wanted), [wanted]);
  const stored = useSyncExternalStore(subscribe, read);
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
