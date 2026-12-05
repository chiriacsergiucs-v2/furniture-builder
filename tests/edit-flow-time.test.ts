// MU-24, part A, CPU timings: the six flows through the real store in Node, timed with `performance.now()` as
// tests/project-edit-time.test.ts does, and split into the store action (the commit), `makeView` (through `viewOf`),
// the fastener counts and `shoppingList` (the main-thread work of `useEstimate` after an edit).
//
// This test records, it does not gate (MU-24 non-goal: no budget assertion in CI): it asserts only that every flow
// ran and gave a sample of each part. By default it runs a short pass (1 run of 1 warm-up and 3 timed edits, at 6 and
// 60 pieces) so the suite stays quick. The record (docs/research/2026-12-05-runtime-measurements.md) was made with
//   EDIT_FLOW_LOG=1 pnpm exec vitest run tests/edit-flow-time.test.ts --reporter=verbose
// (the default reporter does not show a passing test's output)
// which runs the full protocol: 5 runs of 5 warm-up and 21 timed edits per flow, size (6, 60 and 240 pieces) and
// project, 105 timed edits a cell, and prints the median and the 90th percentile. EDIT_FLOW_OUT=<file> also writes
// them as JSON.
import 'fake-indexeddb/auto';
import { writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { buildModel } from '../src/core/build';
import { projectFastenerCounts } from '../src/core/fasteners';
import { buildProjectModel } from '../src/core/project';
import { shoppingList } from '../src/core/shopping';
import { useDesign } from '../src/store/designStore';
import { viewOf } from '../src/store/useView';
import { profileGeometry } from '../src/viewer/sceneGeometry';
import {
  FLOWS,
  PERF_SIZES,
  VARIANT,
  diagonalCorner,
  flow,
  perfProject,
  quantile,
  staggeredChest,
  viewInputs,
  type PerfFlow,
} from './helpers/perf-fixtures';

const FULL = !!process.env.EDIT_FLOW_LOG;
const RUNS = FULL ? 5 : 1;
const WARM = FULL ? 5 : 1;
const TIMED = FULL ? 21 : 3;
const SIZES = FULL ? PERF_SIZES : PERF_SIZES.filter((n) => n <= 60);
const PARTS = ['commit', 'view', 'counts', 'shopping', 'total'] as const;
type Part = (typeof PARTS)[number];
type Sample = Record<Part, number>;

const st = () => useDesign.getState();

/** One edit of `f`: the store action, then what a mounted result panel and the estimate derive from the new state. */
function oneEdit(f: PerfFlow, n: number): Sample {
  f.before?.(n);
  const a = performance.now();
  f.edit(n);
  const b = performance.now();
  const view = viewOf(viewInputs(f.carcass));
  const c = performance.now();
  const project = st().project!;
  const counts = projectFastenerCounts(project);
  const d = performance.now();
  const lines = shoppingList({
    rows: view.rows,
    materials: view.materials,
    hardware: view.hardware,
    sheets: null,
    runParts: project.runParts,
    diagnostics: view.diagnostics,
    fasteners: { counts, choices: f.carcass ? [f.carcass] : [] },
    hardwareProducts: view.hardwareProducts,
    sellerItems: view.sellerItems,
  });
  const e = performance.now();
  f.after?.(n);
  expect(view.mode).toBe('project');
  expect(lines.length).toBeGreaterThan(0);
  return { commit: b - a, view: c - b, counts: d - c, shopping: e - d, total: e - a };
}

interface Cell {
  flow: string;
  pieces: number;
  project: 'plain' | 'variant';
  samples: number;
  median: Sample;
  p90: Sample;
}
const cells: Cell[] = [];

function measure(f: PerfFlow, pieces: number, variant: boolean, target?: number): Cell {
  const samples: Sample[] = [];
  for (let run = 0; run < RUNS; run++) {
    // The plain piece is edited in flow 1 and undone in flow 4; flows 2 and 6 move a different piece each edit, as
    // the existing harness does (target -1).
    f.setup(
      perfProject(pieces, variant),
      target ?? (f.id === '2' || f.id === '6' ? -1 : VARIANT.plain),
    );
    for (let i = 0; i < WARM; i++) oneEdit(f, i);
    for (let i = 0; i < TIMED; i++) samples.push(oneEdit(f, WARM + i));
  }
  const at = (q: number) =>
    Object.fromEntries(
      PARTS.map((p) => [
        p,
        quantile(
          samples.map((s) => s[p]),
          q,
        ),
      ]),
    ) as Sample;
  return {
    flow: f.id,
    pieces,
    project: variant ? 'variant' : 'plain',
    samples: samples.length,
    median: at(0.5),
    p90: at(0.9),
  };
}

describe('edit flows through the store, timed (MU-24)', () => {
  for (const pieces of SIZES)
    for (const variant of [false, true])
      it(
        `${pieces} pieces, ${variant ? 'variant' : 'plain'} project: every flow runs and gives a sample of each part`,
        () => {
          for (const f of FLOWS) {
            const cell = measure(f, pieces, variant);
            cells.push(cell);
            expect(cell.samples).toBe(RUNS * TIMED);
            for (const p of PARTS) {
              expect(Number.isFinite(cell.median[p]) && cell.median[p] >= 0).toBe(true);
              expect(cell.p90[p]).toBeGreaterThanOrEqual(cell.median[p]);
            }
          }
          // No time bound: the time allowed is for the full protocol on a loaded machine, not a budget.
        },
        FULL ? 1_800_000 : 120_000,
      );

  afterAll(() => {
    if (!FULL) return;
    const ms = (x: number) => x.toFixed(2);
    const head =
      '| Flow | Pieces | Project | Timed edits | commit median | commit p90 | makeView median | makeView p90 | ' +
      'counts median | counts p90 | shoppingList median | shoppingList p90 | total median | total p90 |';
    const lines = cells.map(
      (c) =>
        `| ${c.flow} | ${c.pieces} | ${c.project} | ${c.samples} | ` +
        (['commit', 'view', 'counts', 'shopping', 'total'] as const)
          .map((p) => `${ms(c.median[p])} | ${ms(c.p90[p])}`)
          .join(' | ') +
        ' |',
    );
    console.log(
      [
        head,
        '| --- | --: | --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |',
        ...lines,
      ].join('\n'),
    );
    if (process.env.EDIT_FLOW_OUT)
      writeFileSync(process.env.EDIT_FLOW_OUT, JSON.stringify(cells, null, 1));
  });
});

describe('the parts an optimisation would remove, timed by themselves (MU-24, the rule for MU-25)', () => {
  /** `fn` timed RUNS × TIMED times after WARM calls; `prepare` runs before each call, untimed. */
  function timeIt<T>(prepare: () => T, fn: (x: T) => void): number[] {
    const xs: number[] = [];
    for (let run = 0; run < RUNS; run++) {
      for (let i = 0; i < WARM; i++) fn(prepare());
      for (let i = 0; i < TIMED; i++) {
        const x = prepare();
        const a = performance.now();
        fn(x);
        xs.push(performance.now() - a);
      }
    }
    return xs;
  }
  const say = (what: string, xs: number[]) => {
    expect(xs).toHaveLength(RUNS * TIMED);
    expect(xs.every((x) => Number.isFinite(x) && x >= 0)).toBe(true);
    if (FULL)
      console.log(
        `${what}: ${xs.length} timed calls, median ${quantile(xs, 0.5).toFixed(3)} ms, ` +
          `p90 ${quantile(xs, 0.9).toFixed(3)} ms`,
      );
  };

  for (const pieces of SIZES)
    it(`buildProjectModel of the open ${pieces}-piece project, every piece already placed`, () => {
      useDesign.getState().openProject(perfProject(pieces));
      const p = st().project!;
      say(
        `buildProjectModel(${pieces} pieces, all cached)`,
        timeIt(
          () => p,
          (x) => void buildProjectModel(x),
        ),
      );
    }, 600_000);

  it('one buildModel of the staggered chest: the second build of a staggered piece in commit', () => {
    const d = staggeredChest();
    say(
      'buildModel(staggered chest)',
      timeIt(
        () => d,
        (x) => void buildModel(x),
      ),
    );
  });

  it('flow 1 on the staggered piece of the 60-piece variant project: the flow that build belongs to', () => {
    const cell = measure(flow('1'), 60, true, VARIANT.staggered);
    expect(cell.samples).toBe(RUNS * TIMED);
    if (FULL)
      console.log(
        `flow 1, staggered piece, 60 pieces, variant: ${cell.samples} timed edits, ` +
          PARTS.map(
            (p) => `${p} median ${cell.median[p].toFixed(2)} p90 ${cell.p90[p].toFixed(2)}`,
          ).join(', ') +
          ' (ms)',
      );
  });

  it('the profiled boards of the diagonal corner extruded anew, as after every commit (CPU only, no GPU)', () => {
    const d = diagonalCorner();
    const boards = () => buildModel(d).panels.filter((p) => p.shape?.kind === 'profile');
    expect(boards().length).toBeGreaterThan(0);
    say(
      `profileGeometry for the ${boards().length} profiled boards of the diagonal corner`,
      timeIt(boards, (panels) => panels.forEach((p) => void profileGeometry(p))),
    );
  });
});
