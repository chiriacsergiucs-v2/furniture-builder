import { useCallback, useEffect, useRef } from 'react';
import type { NestJob } from '@furniture-builder/nesting';
import { createNestWorker, type NestResponse } from '@furniture-builder/nesting/client';
import { postNestJobs } from './nestRun';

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
    postNestJobs(
      id,
      jobs,
      () => (worker.current ??= createNestWorker()),
      () => {
        worker.current?.terminate();
        worker.current = null;
      },
      finish,
    );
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
