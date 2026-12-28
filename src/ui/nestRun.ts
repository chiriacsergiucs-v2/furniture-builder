import { t } from '@furniture-builder/i18n';
import { nest } from '@furniture-builder/core/nesting';
import type { NestJob } from '@furniture-builder/nesting';
import type { NestResponse } from '@furniture-builder/nesting/client';

/**
 * Post one set of jobs to a nesting worker (ADR-018) and hand its answer, or the text of its failure, to `finish`.
 * Falls back to the main thread if workers are unavailable. The caller owns the worker: `acquire` gives one (it may
 * throw), `discard` terminates and forgets one that failed.
 */
export function postNestJobs(
  id: number,
  jobs: NestJob[],
  acquire: () => Worker,
  discard: () => void,
  finish: (msg: NestResponse) => void,
) {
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
    const worker = acquire();
    worker.onmessage = (e: MessageEvent<NestResponse>) =>
      'results' in e.data ? finish(e.data) : fail(e.data.error);
    worker.onerror = () => {
      // A worker that failed answers nothing more: the next layout starts a new one.
      discard();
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
}
