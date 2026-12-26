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
  const busy = useRef(false);

  /** A busy worker is never reused: the next job would wait behind the dropped one. */
  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    busy.current = false;
  }, []);

  const cancel = useCallback(() => {
    req.current++;
    if (busy.current) stop();
  }, [stop]);

  const run = useCallback(
    (jobs: NestJob[], done: (msg: NestResponse) => void) => {
      if (busy.current) stop();
      const id = ++req.current;
      const finish = (msg: NestResponse) => {
        if (msg.id !== id || id !== req.current) return;
        busy.current = false;
        done(msg);
      };
      busy.current = true;
      postNestJobs(id, jobs, () => (worker.current ??= createNestWorker()), stop, finish);
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  return { run, cancel };
}
