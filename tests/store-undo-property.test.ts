// Characterization (MU-33, AUD-004): undo and redo return the same documents. A sequence of actions drawn from the
// table of tests/store-model-invariant.test.ts by a seeded generator (below, no library), then undo all and redo all.
// It compares `design` and `project`, not the whole state: `dirtyAt` and the history arrays differ by construction.
// The seed is part of every failure message; `SEED=<n> pnpm exec vitest run tests/store-undo-property.test.ts` replays
// it, `UNDO_N=<runs>` sets the runs per case (default 6).
//
// Sequence length: 30 steps, below the history cap of 100 (`HISTORY`, src/store/designStore.ts). The number of undo
// calls is read from the length of the history array, not from the number of actions: an action that changes nothing,
// a selection, and an amended commit add no step.
//
// Cases: a piece (undone with `undo`), a project (`undoProject`), a piece drilled into from the project (its edits are
// project steps, `undoProject`; the piece's own `past` stays empty) and the piece editor (`undo`; `backToProject`
// would fold the session into one project step, so it is left out).
// Left out, each for the reason given: `load`, `openProject`, `replaceDesign`, `restoreProjectTo` open or replace a
// document and reset or rewrite the history (what they do to it was not read for this test); `editItem` and
// `backToProject` move between the project and the piece editor; the assistant's `applyPlan` writes `past` itself
// (src/store/assistantRun.ts).
import { describe, expect, it } from 'vitest';
import {
  ACTIONS,
  fixture,
  invariant,
  runRow,
  type Mode,
  type Row,
} from './store-model-invariant.test';
import { useDesign } from '../src/store/designStore';

const st = () => useDesign.getState();

const STEPS = 30;
const RUNS = Number(process.env.UNDO_N ?? 6);
const BASE_SEED = Number(process.env.SEED ?? 20261205);

const LEFT_OUT = new Set(['replaceDesign', 'restoreProjectTo', 'editItem', 'backToProject']);

/** The rows a case draws from: those that run in its mode, with their own piece template where they need none. */
const rowsFor = (mode: Mode): Row[] =>
  ACTIONS.filter((r) => r.modes.includes(mode) && !r.tpl && !LEFT_OUT.has(r.name));

/** A small seeded generator (the way tests/fuzz.test.ts does it): the same seed gives the same numbers. */
const makeRng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
};

/** The sequence for a seed: indexes into `rows`. Pure, so two draws with one seed are equal. */
export const draw = (seed: number, rows: readonly Row[], n = STEPS): number[] => {
  const rnd = makeRng(seed);
  return Array.from({ length: n }, () => Math.floor(rnd() * rows.length));
};

/** One case: fixture, `STEPS` drawn actions, undo all, redo all. */
function run(mode: Mode, seed: number): { steps: number } {
  const rows = rowsFor(mode);
  const seq = draw(seed, rows);
  const names = seq.map((i) => rows[i].name);
  const label = `seed ${seed}, ${mode} mode`;
  const piece = mode === 'piece' || mode === 'editing';
  const undo = piece ? () => st().undo() : () => st().undoProject();
  const redo = piece ? () => st().redo() : () => st().redoProject();
  const past = () => (piece ? st().past : st().projectPast);
  const future = () => (piece ? st().future : st().projectFuture);
  // What is compared: a piece by its design; a project by the project (a drilled piece follows it).
  const view = () => (piece ? { design: st().design } : { project: st().project });
  const where = (i: number) =>
    `${label}, after step ${i + 1} (${names[i]}); sequence: ${names.join(' ')}`;
  try {
    fixture(mode);
    const start = view();
    seq.forEach((n, i) => {
      runRow(rows[n], where(i));
    });
    const end = view();
    const steps = past().length;
    expect(steps, `${label}: history stays under the cap`).toBeLessThan(100);
    let guard = 0;
    while (past().length) {
      undo();
      invariant(`${label}, undo ${++guard}`);
      if (guard > 200) throw new Error('undo did not end');
    }
    expect(view(), `${label}: undo all returns the starting document`).toEqual(start);
    expect(future().length, `${label}: every undone step can be redone`).toBe(steps);
    guard = 0;
    while (future().length) {
      redo();
      invariant(`${label}, redo ${++guard}`);
      if (guard > 200) throw new Error('redo did not end');
    }
    expect(view(), `${label}: redo all returns the final document`).toEqual(end);
    expect(past().length, `${label}: redo all rebuilds the history`).toBe(steps);
    return { steps };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    throw new Error(`${m}\n(replay: SEED=${seed} ${label}; sequence: ${names.join(' ')})`, {
      cause: e,
    });
  }
}

describe('the generator', () => {
  it('draws the same sequence for the same seed, and another for another seed', () => {
    const rows = rowsFor('project');
    expect(draw(7, rows)).toEqual(draw(7, rows));
    expect(draw(7, rows)).not.toEqual(draw(8, rows));
    expect(draw(7, rows)).toHaveLength(STEPS);
    expect(STEPS).toBeLessThan(100);
  });
});

describe('undo all, then redo all, returns the same documents (seeded sequences)', () => {
  const cases: [string, Mode][] = [
    ['a piece', 'piece'],
    ['a project', 'project'],
    ['a piece drilled into from the project', 'drill'],
    ['the piece editor', 'editing'],
  ];
  for (const [title, mode] of cases)
    it(`${title}: ${RUNS} sequences of ${STEPS} actions (first seed ${BASE_SEED})`, () => {
      let steps = 0;
      for (let r = 0; r < RUNS; r++) steps += run(mode, BASE_SEED + r).steps;
      // Not vacuous: the sequences made history steps.
      expect(steps, 'history steps made over all runs').toBeGreaterThan(RUNS);
    });
});

describe('an edit to a piece drilled into from the project (src/store/designStore.ts, commit)', () => {
  it('is one project step and adds nothing to the piece history', () => {
    fixture('drill');
    const steps = st().projectPast.length;
    st().rename('Drilled edit');
    expect(st().past).toEqual([]);
    expect(st().projectPast).toHaveLength(steps + 1);
    const item = st().project!.items.find((i) => i.id === st().drillItemId)!;
    expect(item.design.name).toBe('Drilled edit');
    st().undoProject();
    expect(st().design.name).not.toBe('Drilled edit');
    invariant('after undoing a drilled edit');
  });
});

describe('the history cap, as it is today (src/store/designStore.ts, HISTORY = 100)', () => {
  it('after 101 one-step edits of a piece, undoing all returns the design after the first edit, not the start', () => {
    fixture('piece');
    const start = st().design;
    const afterEdit: unknown[] = [];
    for (let i = 1; i <= 101; i++) {
      st().rename(`Edit ${i}`);
      afterEdit.push(st().design);
    }
    expect(st().past).toHaveLength(100);
    while (st().past.length) st().undo();
    expect(st().design).toEqual(afterEdit[0]);
    expect(st().design).not.toEqual(start);
    expect(st().design.name).toBe('Edit 1');
    invariant('after undoing the capped history');
  });

  it('the project history is capped the same way and says so (projectHistoryTrimmed)', () => {
    fixture('project');
    const a = st().project!.items[0].id;
    const start = st().project;
    const afterEdit: unknown[] = [];
    for (let i = 1; i <= 101; i++) {
      st().updateItem(a, { quantity: 1 + (i % 2) });
      afterEdit.push(st().project);
    }
    expect(st().projectPast).toHaveLength(100);
    expect(st().projectHistoryTrimmed).toBe(true);
    while (st().projectPast.length) st().undoProject();
    expect(st().project).toEqual(afterEdit[0]);
    expect(st().project).not.toEqual(start);
    invariant('after undoing the capped project history');
  });
});
