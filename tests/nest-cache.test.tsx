// @vitest-environment jsdom
// Sheet layouts are cached per material (G-732), and a busy layout worker is dropped, never queued behind.
import 'fake-indexeddb/auto';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NestJob } from '@furniture-builder/nesting';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { useDesign } from '../src/store/designStore';
import { useNesting } from '../src/ui/useNesting';
import { useNestWorker } from '../src/ui/useNestWorker';

interface Fake {
  posted: { id: number; jobs: NestJob[] }[];
  terminated: boolean;
  onmessage?: (e: { data: unknown }) => void;
  postMessage(m: { id: number; jobs: NestJob[] }): void;
  terminate(): void;
}
const workers = vi.hoisted(() => [] as Fake[]);
vi.mock('@furniture-builder/nesting/client', () => ({
  createNestWorker: () => {
    const w: Fake = {
      posted: [],
      terminated: false,
      postMessage: (m) => void w.posted.push(m),
      terminate: () => void (w.terminated = true),
    };
    workers.push(w);
    return w;
  },
}));

beforeEach(() => {
  workers.length = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const posted = () => workers.flatMap((w) => w.posted);
/** Answers every job as it arrives, until the queue is empty. */
async function answerAll() {
  let answered = 0;
  await act(() => vi.advanceTimersByTimeAsync(1));
  while (answered < posted().length) {
    const w = workers.at(-1)!;
    const msg = posted()[answered++];
    act(() => w.onmessage!({ data: { id: msg.id, results: [msg.jobs[0]] } }));
  }
}

describe('useNesting (G-732)', () => {
  it('lays out again only the materials whose parts changed', async () => {
    // Two pieces on differently named boards: two materials, one job each.
    const piece = () => templates.find((d) => d.id === 'base-door')!.create();
    const other = piece();
    other.materials = other.materials.map((m) => ({ ...m, name: `${m.name} oak` }));
    let project = newProject('Two boards');
    for (const d of [piece(), other])
      project = { ...project, items: [...project.items, makeItem(project, d)] };
    useDesign.getState().openProject(project);
    const view = renderHook(({ without }) => useNesting(true, without, 0), {
      initialProps: { without: undefined as ReadonlySet<string> | undefined },
    });
    await answerAll();
    const materials = posted().length;
    expect(materials).toBeGreaterThan(1);
    expect(view.result.current.status).toBe('done');

    // One part of one material takes no sheet any more: one job is new.
    const model = useDesign.getState().projectModel!.model;
    const without = new Set([model.panels[0].id]);
    view.rerender({ without });
    await answerAll();
    expect(posted()).toHaveLength(materials + 1);
    expect(view.result.current.status).toBe('done');

    // Back to the first set of parts: nothing is laid out.
    view.rerender({ without: undefined });
    await answerAll();
    expect(posted()).toHaveLength(materials + 1);
  });
});

describe('useNestWorker', () => {
  it('terminates a busy worker before the next job, and keeps an idle one', () => {
    const done = vi.fn();
    const { result } = renderHook(() => useNestWorker());
    result.current.run([], done);
    result.current.run([], done);
    expect(workers).toHaveLength(2);
    expect(workers[0].terminated).toBe(true);
    workers[1].onmessage!({ data: { id: workers[1].posted[0].id, results: [] } });
    expect(done).toHaveBeenCalledTimes(1);
    result.current.run([], done);
    expect(workers).toHaveLength(2);
    expect(workers[1].terminated).toBe(false);
    result.current.cancel();
    expect(workers[1].terminated).toBe(true);
  });
});
