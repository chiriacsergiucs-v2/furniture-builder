import { hasErrors } from '../core/build';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CutRow } from '../core/cutlist';
import { t } from '@furniture-builder/i18n';
import { nest } from '../core/nesting';
import { withoutRunParts } from '../core/shopping';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { useView } from '../store/useView';

type Done = { status: 'done'; results: NestResult[]; jobs: NestJob[]; rows: CutRow[] };

type NestState =
  | { status: 'idle' }
  | { status: 'running' }
  | Done
  | { status: 'error'; error: string };

/** The stored layout, with what it was laid out from. */
type Layout = Exclude<NestState, { status: 'done' }> | (Done & { key: string });

/**
 * Lay out sheets in a Web Worker while the Sheets tab is open, whenever what is to be laid out changes (ADR-018): an
 * edit that changes no part lays out nothing (audit P6-14). Falls back to the main thread if workers are unavailable.
 * Designs with errors are never laid out.
 */
export function useNesting(
  active: boolean,
  /** Panel ids that take no sheet: run parts bought as products (audit P1-10). */
  without?: ReadonlySet<string>,
  /** How long the parts must rest before they are laid out, ms. */
  delay = 250,
): NestState & { blocked: boolean; fresh: boolean } {
  const view = useView();
  const [state, setState] = useState<Layout>({ status: 'idle' });
  const worker = useRef<Worker | null>(null);
  const req = useRef(0);
  const blocked = hasErrors(view);
  const input = useMemo(() => {
    if (!active || blocked) return null;
    const rows = without?.size ? withoutRunParts(view.cutRows, without) : view.cutRows;
    const jobs = view.jobs(rows);
    return { jobs, rows, key: JSON.stringify(jobs) };
  }, [active, blocked, view, without]);
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  }, [input]);
  const key = input?.key;

  useEffect(() => {
    if (key === undefined) return;
    const timer = setTimeout(() => {
      const { jobs, rows } = latest.current!;
      const id = ++req.current;
      setState({ status: 'running' });
      const finish = (msg: NestResponse) => {
        if (msg.id !== id) return;
        setState(
          'results' in msg
            ? { status: 'done', results: msg.results, jobs, rows, key }
            : { status: 'error', error: msg.error },
        );
      };
      try {
        worker.current ??= createNestWorker();
        worker.current.onmessage = (e: MessageEvent<NestResponse>) => finish(e.data);
        worker.current.onerror = () => {
          // A worker that failed answers nothing more: the next layout starts a new one.
          worker.current?.terminate();
          worker.current = null;
          finish({ id, error: t('The sheet layout could not run in this browser.') });
        };
        worker.current.postMessage({ id, jobs });
      } catch {
        try {
          finish({ id, results: jobs.map((j) => nest(j)) });
        } catch (err) {
          finish({ id, error: String(err) });
        }
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [key, delay]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );
  // The same object until the layout changes, so what is derived from it is not recomputed on every render. A layout
  // of the same jobs is shown with the rows of this view.
  return useMemo(() => {
    const fresh = state.status === 'done' && !!input && state.key === input.key;
    return { ...state, ...(fresh && { rows: input.rows }), blocked, fresh };
  }, [state, input, blocked]);
}
