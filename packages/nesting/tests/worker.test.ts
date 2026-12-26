/** The worker's protocol (ADR-018): {id, jobs, options?} → {id, results} or {id, error}. `self` is stubbed. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NestJob } from '../src';
import type { NestResponse } from '../src/worker';

const posted: NestResponse[] = [];
const ctx = {
  onmessage: null as ((e: { data: unknown }) => void) | null,
  postMessage: (msg: NestResponse) => void posted.push(msg),
};

const job: NestJob = {
  materialId: 'pal18',
  materialName: 'PAL 18',
  thickness: 18,
  grain: false,
  sheet: { length: 2800, width: 2070, count: null },
  trim: 10,
  kerf: 4,
  parts: [{ key: 'a', label: 'a', length: 600, width: 400, quantity: 2 }],
};

/** A job that throws `thrown` as soon as the placer reads its parts. */
const throwing = (thrown: unknown): NestJob => ({
  ...job,
  get parts(): NestJob['parts'] {
    throw thrown;
  },
});

const send = (data: unknown) => ctx.onmessage!({ data });

beforeAll(async () => {
  vi.stubGlobal('self', ctx);
  await import('../src/worker');
});
afterAll(() => {
  vi.unstubAllGlobals();
});
beforeEach(() => {
  posted.length = 0;
});

describe('nesting worker', () => {
  it('replies with the request id and one result per job, with the options applied', () => {
    send({ id: 7, jobs: [job, { ...job, materialId: 'mdf' }], options: { seed: 5 } });
    expect(posted).toHaveLength(1);
    const reply = posted[0];
    if (!('results' in reply)) throw new Error(reply.error);
    expect(reply.id).toBe(7);
    expect(reply.results.map((r) => r.materialId)).toEqual(['pal18', 'mdf']);
    expect(reply.results.every((r) => r.valid && r.search.seed === 5)).toBe(true);
  });

  it('replies with the message of a throwing job, and with the text of a thrown non-Error', () => {
    send({ id: 'x', jobs: [job, throwing(new Error('boom'))] });
    send({ id: 'y', jobs: [throwing('plain')] });
    expect(posted).toEqual([
      { id: 'x', error: 'boom' },
      { id: 'y', error: 'plain' },
    ]);
  });
});
