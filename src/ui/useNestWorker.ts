import { useCallback, useEffect, useRef } from 'react';
import { t } from '@furniture-builder/i18n';
import { nest } from '../core/nesting';
import type { NestJob } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';

/**
 * One nesting worker for a component (ADR-018): `run` lays out the jobs and answers only the newest run, `cancel`
 * drops the pending answer. Falls back to the main thread if workers are unavailable.
 */
export function useNestWorker() {
  const worker = useRef<Worker | null>(null);
  const req = useRef(0);

  const cancel = useCallback(() => {
    req.current++;
  }, []);

  const run = useCallback((jobs: NestJob[], done: (msg: NestResponse) => void) => {
    const id = ++req.current;
    const finish = (msg: NestResponse) => {
      if (msg.id === id && id === req.current) done(msg);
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
  }, []);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  return { run, cancel };
}
