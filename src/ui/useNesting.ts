import { hasErrors } from '../core/build';
import { useEffect, useMemo, useState } from 'react';
import type { CutRow } from '../core/cutlist';
import type { NestJob, NestResult } from '@furniture-builder/nesting';
import { useView } from '../store/useView';
import { useNestWorker } from './useNestWorker';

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
  const { run } = useNestWorker();
  const blocked = hasErrors(view);

  useEffect(() => {
    if (!active || blocked) return;
    const timer = setTimeout(() => {
      const jobs = view.jobs(),
        rows = view.cutRows;
      setState({ status: 'running' });
      run(jobs, (msg) =>
        setState(
          'results' in msg
            ? { status: 'done', results: msg.results, jobs, rows }
            : { status: 'error', error: msg.error },
        ),
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [active, blocked, view, run]);

  // The same object until the layout changes, so what is derived from it is not recomputed on every render.
  return useMemo(() => ({ ...state, blocked }), [state, blocked]);
}
