// MU-24, part A, counts: how often the model is built per store action, counted by a run. The core build functions are
// wrapped by a module mock, so every caller's `buildModel` and `buildProjectModel` call is counted (calls a core module
// makes to its own function are not: neither function calls itself). The expected numbers are the calculated table of
// docs/research/2026-12-04-architecture-audit/modules/store.md (ST-03), written here as formulas; a failure means the
// code no longer builds as that table says. Record: docs/research/2026-12-05-runtime-measurements.md.
// Set MODEL_COUNT_LOG=1 and run with --reporter=verbose to print the counted table.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ model: 0, project: 0 }));
vi.mock('../src/core/build', async (orig) => {
  const m = await orig<typeof import('../src/core/build')>();
  return {
    ...m,
    buildModel: (d: Parameters<typeof m.buildModel>[0]) => {
      calls.model++;
      return m.buildModel(d);
    },
  };
});
vi.mock('../src/core/projectModel', async (orig) => {
  const m = await orig<typeof import('../src/core/projectModel')>();
  return {
    ...m,
    buildProjectModel: (p: Parameters<typeof m.buildProjectModel>[0]) => {
      calls.project++;
      return m.buildProjectModel(p);
    },
  };
});

import { projectFastenerCounts } from '../src/core/fasteners';
import type { Panel } from '../src/core/types';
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
  viewInputs,
} from './helpers/perf-fixtures';

const st = () => useDesign.getState();
type Target = keyof typeof VARIANT;
interface Counted {
  /** `buildModel` calls inside the store action. */
  model: number;
  /** `buildProjectModel` calls inside the store action. */
  project: number;
  /** `buildModel` calls inside `makeView`, the first `viewOf` after the action. */
  view: number;
}

/** Count `fn`'s builds. */
function count(fn: () => void): { model: number; project: number } {
  calls.model = calls.project = 0;
  fn();
  return { ...calls };
}

/**
 * ST-03's table for the fixture: N pieces; S pieces with staggered rows (1 in the variant, else 0); C = 1 item object
 * replaced by an edit or a move (pieces stand side by side, none follows another); H = 0 (no run handle); no shared
 * side, no back cut.
 */
function expected(id: string, n: number, variant: boolean, target: Target): Counted {
  const S = variant ? 1 : 0;
  const view = id === '6' ? n : 0;
  switch (id) {
    case '1':
      // The size lock refuses a resize of the locked piece in `commit`: the old and the new design are built, no more.
      if (target === 'locked') return { model: 2, project: 0, view };
      // `commit`: 1, plus 1 for a staggered piece; then `commitProject`: S in `restagger`, C in the engine.
      return { model: 1 + (target === 'staggered' ? 1 : 0) + S + 1, project: 1, view };
    case '2':
    case '6':
      return { model: S + 1, project: 1, view };
    case '3':
      return { model: S, project: 1, view };
    case '4u':
    case '4r':
      return { model: 0, project: 1, view };
    case '5':
      return { model: n, project: 1, view };
    default:
      throw Error(`no expectation for flow ${id}`);
  }
}

const TARGETS = Object.keys(VARIANT) as Target[];
const EDITS = 3;
const rows: string[] = [];

describe('model builds per store action (MU-24, ST-03)', () => {
  for (const variant of [false, true])
    for (const n of PERF_SIZES)
      it(`${n} pieces, ${variant ? 'variant' : 'plain'} project: each flow builds what ST-03 calculated`, () => {
        for (const f of FLOWS)
          for (const target of TARGETS) {
            // The plain project has no special piece; a wall move and an open have no edited piece. The special
            // pieces are edited (flow 1) and moved (flow 2); undo, redo and flow 6 repeat flow 2's move.
            if ((!variant || !['1', '2'].includes(f.id)) && target !== 'plain') continue;
            f.setup(perfProject(n, variant), VARIANT[target]);
            const want = expected(f.id, n, variant, target);
            // Edits in a row: the first after opening and the ones after it build the same.
            for (let i = 0; i < EDITS; i++) {
              f.before?.(i);
              const action = count(() => f.edit(i));
              const view = count(() => viewOf(viewInputs(f.carcass)));
              f.after?.(i);
              expect(
                { ...action, view: view.model },
                `flow ${f.id}, ${n} pieces, ${variant ? 'variant' : 'plain'}, ${target} piece, edit ${i + 1}`,
              ).toEqual(want);
              expect(view.project).toBe(0);
            }
            // A refused edit says why (ADR-008); every other flow leaves no notice.
            expect(!!st().notice).toBe(f.id === '1' && target === 'locked');
            rows.push(
              `| ${f.id} | ${n} | ${variant ? 'variant' : 'plain'} | ${target} | ${want.model} | ${want.project} | ${want.view} |`,
            );
          }
        if (process.env.MODEL_COUNT_LOG && variant && n === PERF_SIZES[PERF_SIZES.length - 1])
          console.log(
            [
              '| Flow | Pieces | Project | Piece edited | buildModel (action) | buildProjectModel (action) | buildModel (makeView) |',
              '| --- | --: | --- | --- | --: | --: | --: |',
              ...rows,
            ].join('\n'),
          );
        // Counts only: the time allowed is for a loaded machine at 240 pieces, not a budget.
      }, 120_000);

  it('twenty 10 mm steps of one wall drag: one project build per step, no piece built', () => {
    const f = flow('3');
    f.setup(perfProject(60), VARIANT.plain);
    let total = { model: 0, project: 0 };
    for (let i = 0; i < 20; i++) {
      f.before?.(i);
      const c = count(() => f.edit(i));
      total = { model: total.model + c.model, project: total.project + c.project };
    }
    expect(total).toEqual({ model: 0, project: 20 });
    // The whole drag is one undo step (`amend`).
    expect(st().projectPast).toHaveLength(1);
  });

  it('a change that keeps the size of a size-locked piece builds it four more times (Lock twice)', () => {
    st().openProject(perfProject(60, true));
    st().selectItem(st().project!.items[VARIANT.locked].id);
    const c = count(() => st().rename('Renamed'));
    expect(st().notice).toBeNull();
    expect(st().project!.items[VARIANT.locked].design.name).toBe('Renamed');
    // `commit`: Lock 2 (old and new, to compare the sizes) + 1; `commitProject`: Lock 2 again + S 1 + C 1.
    expect(c).toEqual({ model: 7, project: 1 });
  });

  it('outside the store: the fastener counts build a piece once per design, not per edit', () => {
    st().openProject(perfProject(60));
    expect(count(() => projectFastenerCounts(st().project!)).model).toBe(60);
    flow('2').edit(0);
    expect(count(() => projectFastenerCounts(st().project!)).model).toBe(0);
    st().selectItem(st().project!.items[VARIANT.plain].id);
    flow('1').setup(st().project!, VARIANT.plain);
    flow('1').edit(0);
    expect(count(() => projectFastenerCounts(st().project!)).model).toBe(1);
  });
});

describe('extruded geometries made anew after a commit (MU-24, src/viewer/sceneGeometry.tsx)', () => {
  const profiled = (panels: Panel[]) => panels.filter((p) => p.shape?.kind === 'profile');
  /** How many of `panels` get a geometry that is not in `before`. */
  const anew = (panels: Panel[], before: Set<unknown>) =>
    panels.map((p) => profileGeometry(p)).filter((g) => !before.has(g)).length;

  it('a piece open by itself: every profiled board is extruded again after any commit', () => {
    st().load(diagonalCorner());
    const first = profiled(st().model.panels);
    expect(first.length).toBeGreaterThan(0);
    const made = new Set(first.map((p) => profileGeometry(p)));
    // The same panels again: the cache answers, nothing is made.
    expect(anew(first, made)).toBe(0);
    st().rename('Diagonal, renamed');
    const next = profiled(st().model.panels);
    expect(next).toHaveLength(first.length);
    expect(anew(next, made)).toBe(first.length);
    if (process.env.MODEL_COUNT_LOG)
      console.log(
        `profiled boards of the diagonal corner: ${first.length}, made anew: ${first.length}`,
      );
  });

  it('a project: moving another piece extrudes every profiled board of the project again', () => {
    st().openProject(perfProject(6, true));
    const first = profiled(viewOf(viewInputs()).model.panels);
    expect(first.length).toBeGreaterThan(0);
    const made = new Set(first.map((p) => profileGeometry(p)));
    expect(anew(first, made)).toBe(0);
    // The plain piece moves; the diagonal corner is not rebuilt (flow 2: one piece built, the moved one).
    const f = flow('2');
    f.setup(st().project!, VARIANT.plain);
    const before = profiled(viewOf(viewInputs()).model.panels);
    const madeNow = new Set(before.map((p) => profileGeometry(p)));
    expect(count(() => f.edit(0)).model).toBe(2);
    const next = profiled(viewOf(viewInputs()).model.panels);
    expect(next).toHaveLength(before.length);
    expect(anew(next, madeNow)).toBe(before.length);
  });
});
