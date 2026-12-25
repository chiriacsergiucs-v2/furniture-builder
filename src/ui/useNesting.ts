import { hasErrors } from '../core/build';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CutRow } from '../core/cutlist';
import { t } from '@furniture-builder/i18n';
import { nest } from '../core/nesting';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { useView } from '../store/useView';

type NestState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; results: NestResult[]; jobs: NestJob[]; rows: CutRow[] }
  | { status: 'error'; error: string };

/**
 * Lay out sheets in a Web Worker whenever the design changes while the Sheets tab is open (ADR-018).
 * Falls back to the main thread if workers are unavailable. Designs with errors are never laid out.
 */
export function useNesting(active: boolean): NestState & { blocked: boolean } {
  const view = useView();
  const [state, setState] = useState<NestState>({ status: 'idle' });
  const worker = useRef<Worker | null>(null);
  const req = useRef(0);
  const blocked = hasErrors(view);

  useEffect(() => {
    if (!active || blocked) return;
    const timer = setTimeout(() => {
      const jobs = view.jobs(),
        rows = view.cutRows;
      const id = ++req.current;
      setState({ status: 'running' });
      const finish = (msg: NestResponse) => {
        if (msg.id !== id) return;
        setState(
          'results' in msg
            ? { status: 'done', results: msg.results, jobs, rows }
            : { status: 'error', error: msg.error },
        );
      };
      // The raw exception is for the console; the page says what to do.
      const fail = (of: number, err: unknown) => {
        console.error('sheet layout failed', err);
        finish({ id: of, error: t('The sheet layout failed. Check the sheet and part sizes, then change one to run it again.') });
      };
      try {
        worker.current ??= createNestWorker();
        worker.current.onmessage = (e: MessageEvent<NestResponse>) =>
          'results' in e.data ? finish(e.data) : fail(e.data.id, e.data.error);
        worker.current.onerror = () => {
          // A worker that failed answers nothing more: the next layout starts a new one.
          worker.current?.terminate();
          worker.current = null;
          finish({ id, error: t('The sheet layout could not run in this browser. Update the browser or try another one.') });
        };
        worker.current.postMessage({ id, jobs });
      } catch {
        try {
          finish({ id, results: jobs.map((j) => nest(j)) });
        } catch (err) {
          fail(id, err);
        }
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [active, blocked, view]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );
  // The same object until the layout changes, so what is derived from it is not recomputed on every render.
  return useMemo(() => ({ ...state, blocked }), [state, blocked]);
}
