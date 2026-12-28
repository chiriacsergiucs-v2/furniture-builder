// MU-33 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, section "MU-33: Stored-model invariant and
// undo property tests"; AUD-003, AUD-004, RC-11): a sequence of store actions drawn from the action table of
// tests/helpers/storeActions.ts by a seeded generator written here (no property-testing library), then undo all and
// redo all. Undo all gives back the document as it was before the sequence, redo all the document after it, and the
// stored-model invariant holds after every action and every history step. Written against the unchanged store.
//
// What is compared: `design` in the piece sequence and `project` in the project sequence, not the whole state
// (`dirtyAt`, the history arrays and the selection differ by construction). In the project sequence the open `design`
// follows the selection, which undo does not restore, so it is checked through the invariant (a piece drilled into
// equals its project item) rather than compared.
//
// Two sequences, as the history has two stacks: the piece sequence (a single piece open, undone with `undo`) and the
// project sequence (undone with `undoProject`), which holds the edits to a piece drilled into from the project editor,
// because those push no piece step (src/store/designStore.ts, `commit`: `past` is kept while drilling) and are one
// project step each. The number of undo calls is read from the length of the history array, not from the number of
// actions: an amended commit (a template placed by the tap after its insert, a room wall drag) and a refused or
// no-op action add no step.
//
// Sequence length: 30 actions, under the history cap of 100 steps (`HISTORY`, src/store/designStore.ts); a case may
// make a few steps (its set-up calls), still under the cap. Left out of the sequences, each with its reason on the
// case (`noSequence`): the actions that open or replace a document (`load`, `openProject`, `replaceDesign`,
// `restoreProjectTo`: what they do to the history was not read), the history actions themselves (`undo`, `redo`,
// `undoProject`, `redoProject`, `jumpProject`: checked after each step of the undo below), template edit mode
// (`editTemplateVariant`, `finishTemplateEdit`) and opening the piece editor alone (`editItem`; `backToProject` is in
// the sequence and opens it first). The assistant's `applyPlan` is not a store action and is left out: it writes `past`
// itself (src/store/assistantRun.ts).
//
// The seed: `MU33_SEED=<n>` runs one seed; by default the fixed seeds below run. A failure names its seed and the
// actions drawn, so it can be run again alone.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Design } from '@furniture-builder/core/types';
import type { Project } from '@furniture-builder/core/project';
import {
  CASES,
  dropDeterminism,
  invariantBreaks,
  setUp,
  st,
  useDeterminism,
  type ActionCase,
} from './helpers/storeActions';

beforeAll(useDeterminism);
afterAll(dropDeterminism);

const STEPS = 30;
const SEEDS = process.env.MU33_SEED ? [Number(process.env.MU33_SEED)] : [1, 2, 3, 4, 5];

/** mulberry32: a small seeded generator, the same numbers for the same seed on every run. */
function generator(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECE_POOL = CASES.filter((c) => c.fixture === 'piece' && !c.noSequence && !c.design);
const PROJECT_POOL = CASES.filter(
  (c) => (c.fixture === 'project' || c.fixture === 'drill') && !c.noSequence,
);

/** The cases a seed draws, in order. */
function draw(pool: ActionCase[], seed: number): ActionCase[] {
  const next = generator(seed);
  return Array.from({ length: STEPS }, () => pool[Math.floor(next() * pool.length)]);
}

const label = (seed: number, seq: ActionCase[]) =>
  `seed ${seed}: ${seq.map((c) => `${c.fixture === 'drill' ? 'drill:' : ''}${c.action}`).join(', ')}`;

/** Runs `seq`, checking the invariant after each action; returns where the first break came, or null. */
function runAll(seq: ActionCase[]): string | null {
  for (const [n, c] of seq.entries()) {
    c.run();
    const br = invariantBreaks();
    if (br.length) return `step ${n + 1} (${c.action}) breaks ${br.join(', ')}`;
  }
  return null;
}

/** Calls `step` `n` times, checking the invariant after each; returns where the first break came, or null. */
function repeat(n: number, step: () => void, what: string): string | null {
  for (let i = 0; i < n; i++) {
    step();
    const br = invariantBreaks();
    if (br.length) return `${what} ${i + 1} of ${n} breaks ${br.join(', ')}`;
  }
  return null;
}

function pieceRun(seed: number) {
  setUp('piece');
  const seq = draw(PIECE_POOL, seed);
  const start: Design = st().design;
  const broken = runAll(seq);
  return { seq, start, end: st().design, broken };
}

function projectRun(seed: number) {
  setUp('project');
  const seq = draw(PROJECT_POOL, seed);
  const start: Project = st().project!;
  const broken = runAll(seq);
  return { seq, start, end: st().project!, broken };
}

describe('MU-33 undo property: the piece sequence (undo, redo)', () => {
  it('the pool holds the piece cases that are not left out', () => {
    expect(PIECE_POOL.length).toBeGreaterThan(20);
  });

  for (const seed of SEEDS) {
    it(`seed ${seed}: undo all gives the start back, redo all the end`, () => {
      const { seq, start, end, broken } = pieceRun(seed);
      const why = label(seed, seq);
      expect(broken, why).toBeNull();
      const steps = st().past.length;
      expect(steps, why).toBeLessThan(100);
      expect(steps, why).toBeGreaterThan(STEPS / 2);
      expect(
        repeat(steps, () => st().undo(), 'undo'),
        why,
      ).toBeNull();
      expect(st().past, why).toEqual([]);
      expect(st().design, why).toEqual(start);
      const forward = st().future.length;
      expect(forward, why).toBe(steps);
      expect(
        repeat(forward, () => st().redo(), 'redo'),
        why,
      ).toBeNull();
      expect(st().future, why).toEqual([]);
      expect(st().design, why).toEqual(end);
    });
  }

  it('the same seed draws the same sequence and ends on the same design', () => {
    const one = pieceRun(SEEDS[0]);
    const two = pieceRun(SEEDS[0]);
    expect(two.seq.map((c) => c.action)).toEqual(one.seq.map((c) => c.action));
    expect(two.end).toEqual(one.end);
  });

  it('the history cap as it is: after 101 one-step edits, undo all gives the design after the first edit', () => {
    // Theoretical in the roadmap (from reading `HISTORY`, src/store/designStore.ts): pinned here as it runs.
    setUp('piece');
    const start = st().design;
    st().rename('Edit 1');
    const afterFirst = st().design;
    for (let n = 2; n <= 101; n++) st().rename(`Edit ${n}`);
    expect(st().past).toHaveLength(100);
    expect(repeat(st().past.length, () => st().undo(), 'undo')).toBeNull();
    expect(st().design).toEqual(afterFirst);
    expect(st().design).not.toEqual(start);
  });
});

describe('MU-33 undo property: the project sequence (undoProject, redoProject, jumpProject)', () => {
  it('the pool holds the project and drilled cases that are not left out', () => {
    expect(PROJECT_POOL.length).toBeGreaterThan(80);
    expect(PROJECT_POOL.some((c) => c.fixture === 'drill')).toBe(true);
  });

  for (const seed of SEEDS) {
    it(`seed ${seed}: undo all gives the start back, redo all the end`, () => {
      const { seq, start, end, broken } = projectRun(seed);
      const why = label(seed, seq);
      expect(broken, why).toBeNull();
      const steps = st().projectPast.length;
      expect(steps, why).toBeLessThan(100);
      expect(steps, why).toBeGreaterThan(STEPS / 2);
      expect(
        repeat(steps, () => st().undoProject(), 'undoProject'),
        why,
      ).toBeNull();
      expect(st().projectPast, why).toEqual([]);
      expect(st().project, why).toEqual(start);
      const forward = st().projectFuture.length;
      expect(forward, why).toBe(steps);
      expect(
        repeat(forward, () => st().redoProject(), 'redoProject'),
        why,
      ).toBeNull();
      expect(st().projectFuture, why).toEqual([]);
      expect(st().project, why).toEqual(end);
    });

    it(`seed ${seed}: jumpProject back and forward by the whole history does the same`, () => {
      const { seq, start, end, broken } = projectRun(seed);
      const why = label(seed, seq);
      expect(broken, why).toBeNull();
      const steps = st().projectPast.length;
      st().jumpProject(-steps);
      expect(invariantBreaks(), why).toEqual([]);
      expect(st().project, why).toEqual(start);
      st().jumpProject(steps);
      expect(invariantBreaks(), why).toEqual([]);
      expect(st().project, why).toEqual(end);
    });
  }

  it('the same seed draws the same sequence and ends on the same project', () => {
    const one = projectRun(SEEDS[0]);
    const two = projectRun(SEEDS[0]);
    expect(two.seq.map((c) => c.action)).toEqual(one.seq.map((c) => c.action));
    expect(two.end).toEqual(one.end);
  });
});
