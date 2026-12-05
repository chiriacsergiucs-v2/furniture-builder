// @vitest-environment jsdom
// MU-24, part A (AUD-006): how many sheet-layout runs start per settled change of the derived view, that is after the
// 250 ms debounce of src/ui/useNesting.ts, with the estimate chip alone, with the Sheets tab beside it and with the
// Shopping list too. A stub `Worker` records what is posted to it. Without the stub jsdom has no `Worker` and the hook
// lays the sheets out on the main thread, which is timed here as the no-worker case, with `view.jobs()`, the
// main-thread part of every run. Timings are recorded, never asserted; set NESTING_LOG=1 and run with
// --reporter=verbose to print them (record: docs/research/2026-12-05-runtime-measurements.md).
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { nest } from '../src/core/nesting';
import type { NestJob } from '@furniture-builder/nesting';
import { useDesign } from '../src/store/designStore';
import { viewOf } from '../src/store/useView';
import { Sheets } from '../src/ui/Sheets';
import { ShoppingList } from '../src/ui/Shopping';
import { EstimateChip } from '../src/ui/shell/EstimateChip';
import { PERF_SIZES, flow, perfProject, quantile, viewInputs } from './helpers/perf-fixtures';

const DEBOUNCE = 250;
const LOG = !!process.env.NESTING_LOG;
const st = () => useDesign.getState();

/** A `Worker` that records its messages and answers only when the test says so. */
class StubWorker {
  static made: StubWorker[] = [];
  posts: { id: number; jobs: NestJob[] }[] = [];
  terminated = false;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    StubWorker.made.push(this);
  }
  postMessage(msg: { id: number; jobs: NestJob[] }) {
    this.posts.push(msg);
  }
  terminate() {
    this.terminated = true;
  }
  /** Answer the last request as the real worker does: one result per job. */
  answer() {
    const last = this.posts[this.posts.length - 1];
    if (last)
      this.onmessage?.({
        data: { id: last.id, results: last.jobs.map((j) => nest(j)) },
      } as MessageEvent);
  }
}
const posted = () => StubWorker.made.reduce((n, w) => n + w.posts.length, 0);

/** Let the debounce pass and the effects settle. */
const settle = async () => {
  await act(async () => {
    vi.advanceTimersByTime(DEBOUNCE);
  });
};
/**
 * Move piece `n` 10 mm forward through the store. Forward, not sideways as flow 2 moves: pieces stand side by side,
 * and a design with an overlap error is never laid out (the hook's `blocked`).
 */
const edit = async (n: number) => {
  await act(async () => {
    const item = st().project!.items[n];
    st().updateItem(item.id, { position: { ...item.position, z: item.position.z + 10 } });
  });
  expect(viewOf(viewInputs()).diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
};

beforeEach(() => {
  // Only the debounce timer is faked: `performance.now()` and IndexedDB keep running.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  StubWorker.made = [];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const MOUNTS: { name: string; ui: ReactNode; runs: number }[] = [
  { name: 'the estimate chip alone', ui: <EstimateChip />, runs: 1 },
  {
    name: 'the chip and the Sheets tab',
    ui: (
      <>
        <EstimateChip />
        <Sheets />
      </>
    ),
    runs: 2,
  },
  {
    name: 'the chip, the Sheets tab and the Shopping list',
    ui: (
      <>
        <EstimateChip />
        <Sheets />
        <ShoppingList />
      </>
    ),
    runs: 3,
  },
];

describe('sheet-layout runs per settled change (MU-24, AUD-006)', () => {
  for (const m of MOUNTS)
    it(`${m.name}: ${m.runs} run${m.runs > 1 ? 's' : ''} per settled change, one worker per hook`, async () => {
      vi.stubGlobal('Worker', StubWorker);
      flow('2').setup(perfProject(6), -1);
      render(m.ui);
      // Nothing starts before the debounce has passed.
      expect(posted()).toBe(0);
      await settle();
      // The first layout after mounting: one worker and one run per mounted `useNesting`.
      expect(StubWorker.made).toHaveLength(m.runs);
      expect(posted()).toBe(m.runs);
      const jobs = StubWorker.made[0].posts[0].jobs;
      expect(jobs.length).toBeGreaterThan(0);
      // Every hook posts the same jobs: the runs after the first repeat its work.
      for (const w of StubWorker.made) expect(w.posts[0].jobs).toEqual(jobs);

      // One edit, settled: one more run per hook, on the worker it already has.
      await edit(0);
      expect(posted()).toBe(m.runs);
      await settle();
      expect(StubWorker.made).toHaveLength(m.runs);
      expect(posted()).toBe(2 * m.runs);

      // Three edits inside the debounce are one settled change.
      await edit(1);
      await edit(2);
      await edit(3);
      await settle();
      expect(posted()).toBe(3 * m.runs);

      // The answers arrive: the results are shown and no new run starts.
      await act(async () => {
        for (const w of StubWorker.made) w.answer();
      });
      await settle();
      expect(posted()).toBe(3 * m.runs);
      if (m.runs > 1) expect(screen.queryByText('Laying out sheets…')).toBeNull();

      // Unmounting ends every worker.
      cleanup();
      expect(StubWorker.made.every((w) => w.terminated)).toBe(true);
    });

  it('an edit that does not change the derived view starts no run', async () => {
    vi.stubGlobal('Worker', StubWorker);
    flow('2').setup(perfProject(6), -1);
    render(<EstimateChip />);
    await settle();
    expect(posted()).toBe(1);
    // A selection changes the store, not the view (`viewOf` returns the same object).
    const before = viewOf(viewInputs());
    await act(async () => {
      st().selectItems(st().project!.items.map((i) => i.id));
    });
    expect(viewOf(viewInputs())).toBe(before);
    await settle();
    expect(posted()).toBe(1);
  });

  it('no Worker (jsdom): the layout runs on the main thread inside the debounce timer', async () => {
    expect('Worker' in globalThis).toBe(false);
    flow('2').setup(perfProject(6), -1);
    render(<Sheets />);
    expect(screen.getByText('Laying out sheets…')).toBeTruthy();
    const a = performance.now();
    await settle();
    const first = performance.now() - a;
    // Done in the same tick as the timer: no worker answered, the fallback did.
    expect(screen.queryByText('Laying out sheets…')).toBeNull();
    expect(StubWorker.made).toHaveLength(0);
    await edit(0);
    const b = performance.now();
    await settle();
    const again = performance.now() - b;
    expect(screen.queryByText('Laying out sheets…')).toBeNull();
    if (LOG)
      console.log(
        `no-worker fallback, 6 pieces, Sheets tab mounted (timer, layout and render): first ${first.toFixed(2)} ms, ` +
          `after an edit ${again.toFixed(2)} ms`,
      );
  });
});

describe('the main-thread part of a layout run, timed (MU-24)', () => {
  // The short pass keeps the suite quick; NESTING_LOG=1 runs every size with 5 warm-up and 21 timed calls.
  const sizes = LOG ? PERF_SIZES : PERF_SIZES.filter((n) => n <= 60);
  const lines: string[] = [];
  for (const n of sizes)
    it(`${n} pieces: view.jobs() makes the jobs; the fallback lays them out`, () => {
      flow('2').setup(perfProject(n), -1);
      const view = viewOf(viewInputs());
      const jobs = view.jobs();
      expect(jobs.length).toBeGreaterThan(0);
      // The same view gives equal jobs: `jobs()` has no memo and makes them again on every call.
      expect(view.jobs()).toEqual(jobs);
      expect(view.jobs()).not.toBe(jobs);
      const time = (fn: () => void, warm: number, timed: number) => {
        for (let i = 0; i < warm; i++) fn();
        const xs: number[] = [];
        for (let i = 0; i < timed; i++) {
          const a = performance.now();
          fn();
          xs.push(performance.now() - a);
        }
        return xs;
      };
      const make = time(() => view.jobs(), LOG ? 5 : 0, LOG ? 21 : 1);
      const lay = time(() => jobs.map((j) => nest(j)), LOG ? 1 : 0, LOG ? 5 : 1);
      const parts = jobs.reduce((sum, j) => sum + j.parts.reduce((s, p) => s + p.quantity, 0), 0);
      expect(parts).toBeGreaterThan(0);
      lines.push(
        `| ${n} | ${jobs.length} | ${parts} | ${make.length} | ${quantile(make, 0.5).toFixed(2)} | ` +
          `${quantile(make, 0.9).toFixed(2)} | ${lay.length} | ${quantile(lay, 0.5).toFixed(2)} | ` +
          `${quantile(lay, 0.9).toFixed(2)} |`,
      );
      if (LOG && n === sizes[sizes.length - 1])
        console.log(
          [
            '| Pieces | Jobs | Parts | jobs() calls | jobs() median ms | jobs() p90 ms | nest calls | nest all jobs median ms | nest all jobs p90 ms |',
            '| --: | --: | --: | --: | --: | --: | --: | --: | --: |',
            ...lines,
          ].join('\n'),
        );
      // No time bound: the time allowed is for a loaded machine, not a budget.
    }, 300_000);
});
