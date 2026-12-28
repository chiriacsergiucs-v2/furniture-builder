// ADR-317: a project's own leftover pieces per merged board (project schemaVersion 24), filled before full sheets.
import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { nest } from '@furniture-builder/core/nesting';
import {
  buildProjectModel,
  LEFTOVERS_SINCE,
  makeItem,
  newProject,
  PROJECT_SCHEMA,
  PROJECT_SCHEMAS,
  leftoverKeyLabel,
  moveProjectLeftovers,
  orphanLeftovers,
  projectLeftoversOf,
  projectNestingJobs,
  validateProject,
  withProjectLeftovers,
  type Project,
} from '@furniture-builder/core/project';
import { projectEstimate } from '@furniture-builder/core/projectEstimate';

const t = (id: string) => templates.find((x) => x.id === id)!.create();

function twoBookcases(): Project {
  let p = newProject('Leftovers');
  for (const id of ['bookcase', 'bookcase']) p = { ...p, items: [...p.items, makeItem(p, t(id))] };
  return p;
}

/** The merged key of the board with the most parts, as the project's Sheets tab lists it. */
const mainBoard = (p: Project) =>
  projectNestingJobs(p).reduce((a, b) => (b.parts.length > a.parts.length ? b : a)).materialId;

describe("a project's leftovers (ADR-317)", () => {
  it('validate from project schemaVersion 24; older files load unchanged and refuse them', () => {
    expect(PROJECT_SCHEMA).toBe(25);
    expect(LEFTOVERS_SINCE).toBe(24);
    for (const v of [1, 22, 23]) expect(PROJECT_SCHEMAS).toContain(v);
    const p0 = twoBookcases();
    const key = mainBoard(p0);
    const p = withProjectLeftovers(p0, key, [{ length: 1200, width: 600 }]);
    expect(p.leftovers).toEqual({ [key]: [{ length: 1200, width: 600 }] });
    expect(validateProject(p)).toEqual([]);
    // Older versions without the field still load.
    for (const v of [22, 23] as const)
      expect(validateProject({ ...p0, schemaVersion: v })).toEqual([]);
    expect(validateProject({ ...p, schemaVersion: 23 })).toContain(
      'Leftovers need project schemaVersion 24',
    );
    // Bad sizes, bad keys and a non-object are refused, never trimmed (ADR-008).
    const bad = (leftovers: unknown) =>
      validateProject({ ...p0, leftovers } as unknown as Project).join();
    expect(bad({ [key]: [{ length: 0, width: 600 }] })).toMatch(/Invalid leftovers for/);
    expect(bad({ [key]: [{ length: 600.5, width: 600 }] })).toMatch(/Invalid leftovers for/);
    expect(bad({ [key]: 'x' })).toMatch(/Invalid leftovers for/);
    expect(bad({ [key]: Array.from({ length: 51 }, () => ({ length: 10, width: 10 })) })).toMatch(
      /at most 50 pieces/,
    );
    expect(bad({ board: [{ length: 10, width: 10 }] })).toMatch(/not a board key/);
    expect(bad([{ length: 10, width: 10 }])).toMatch(/^Invalid leftovers$/);
  });

  it('an empty list drops the board, and no board left drops the field; the project is never changed', () => {
    const p0 = twoBookcases();
    const key = mainBoard(p0);
    const p1 = withProjectLeftovers(p0, key, [{ length: 900, width: 400 }]);
    const p2 = withProjectLeftovers(p1, 'mat:Other|18|plain', [{ length: 500, width: 500 }]);
    expect(Object.keys(p2.leftovers!)).toEqual([key, 'mat:Other|18|plain']);
    // Editing a board keeps its place in the list.
    const p3 = withProjectLeftovers(p2, key, [{ length: 950, width: 400 }]);
    expect(Object.keys(p3.leftovers!)).toEqual([key, 'mat:Other|18|plain']);
    expect(p1.leftovers![key]).toEqual([{ length: 900, width: 400 }]);
    const p4 = withProjectLeftovers(withProjectLeftovers(p3, key, []), 'mat:Other|18|plain', []);
    expect('leftovers' in p4).toBe(false);
    expect(projectLeftoversOf(p4, key)).toEqual([]);
    expect(projectLeftoversOf(p0, '__proto__')).toEqual([]);
  });

  it("the project's layout fills its leftovers first; the pieces' own leftovers are not used; only full sheets are bought", () => {
    const p0 = twoBookcases();
    // A piece's own leftover (ADR-302) stays the piece's: the project's layout does not use it.
    const withPieceLeftover: Project = {
      ...p0,
      items: p0.items.map((it) => ({
        ...it,
        design: {
          ...it.design,
          materials: it.design.materials.map((m) => ({
            ...m,
            leftovers: [{ length: 2000, width: 1000 }],
          })),
        },
      })),
    };
    const key = mainBoard(p0);
    expect(projectNestingJobs(withPieceLeftover).every((j) => !j.leftovers)).toBe(true);

    const p = withProjectLeftovers(withPieceLeftover, key, [{ length: 2800, width: 2070 }]);
    const job = projectNestingJobs(p).find((j) => j.materialId === key)!;
    expect(job.leftovers).toEqual([{ length: 2800, width: 2070 }]);
    // Other boards have none.
    expect(projectNestingJobs(p).filter((j) => j.leftovers).length).toBe(1);
    const r = nest(job, { seed: 1, maxAttempts: 4 });
    expect(r.valid).toBe(true);
    expect(r.sheets[0].leftover).toBe(0);
    expect(r.stats.leftoversUsed).toBe(1);

    // The estimate buys full sheets only: a leftover the size of a full sheet saves one.
    const sheets = (q: Project) =>
      projectEstimate(q, buildProjectModel(q), [])
        .lines.filter((l) => l.unit === 'sheet')
        .reduce((s, l) => s + l.quantity, 0);
    expect(sheets(p)).toBe(sheets(withPieceLeftover) - 1);
  });

  it('orphaned lists are found, named and moved to a live board (G-714)', () => {
    const p0 = twoBookcases();
    const key = mainBoard(p0);
    const old = 'mat:Old|oak|18|grain';
    const p = withProjectLeftovers(
      withProjectLeftovers(p0, old, [{ length: 900, width: 400 }]),
      key,
      [{ length: 1200, width: 600 }],
    );
    const live = projectNestingJobs(p).map((j) => j.materialId);
    expect(orphanLeftovers(p, live)).toEqual([{ key: old, list: [{ length: 900, width: 400 }] }]);
    expect(leftoverKeyLabel(old)).toEqual({ name: 'Old|oak', thickness: 18 });
    expect(leftoverKeyLabel('mat:PAL 18 white|18|plain|img:abc')).toEqual({
      name: 'PAL 18 white',
      thickness: 18,
    });
    const moved = moveProjectLeftovers(p, old, key);
    if (!moved.ok) throw new Error(moved.problem);
    expect(projectLeftoversOf(moved.project, key)).toEqual([
      { length: 1200, width: 600 },
      { length: 900, width: 400 },
    ]);
    expect(orphanLeftovers(moved.project, live)).toEqual([]);
    expect(validateProject(moved.project)).toEqual([]);
    // More than 50 pieces on one board is refused, and nothing changes.
    const many = withProjectLeftovers(
      p,
      old,
      Array.from({ length: 50 }, () => ({ length: 500, width: 300 })),
    );
    const refused = moveProjectLeftovers(many, old, key);
    expect(refused.ok).toBe(false);
    expect(projectLeftoversOf(many, old)).toHaveLength(50);
  });
});
