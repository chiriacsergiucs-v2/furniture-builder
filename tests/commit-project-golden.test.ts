// MU-01 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, RC-12 in editor-splitability.md): a golden
// of the project `commitProject` commits after a fixed list of store edits that exercise linked copies, value sets,
// bindings, groups, connections, shared sides, a common top and run parts together, so a reordered or dropped pass of
// the commit pipeline shows as a diff. Written against the unchanged code.
//
// The golden is written only with `WRITE_GOLDEN=1` (the switch tests/project-rows-golden.test.ts and
// tests/diagnostic-golden.test.ts use); the checking run never writes it:
//   WRITE_GOLDEN=1 pnpm exec vitest run tests/commit-project-golden.test.ts
//
// Determinism: `crypto.randomUUID` (behind `newId`) and `Math.random` are seeded and `Date` is fixed, so every run
// makes the same ids and stamps; the generated ids are then renamed by first appearance, so a change in how many ids
// a step draws does not by itself shift every later id.
//
// Not reached through the store's public actions in this golden: template references (`syncRef` needs a catalog
// family whose revision moves, which the store reads from the built-in catalog), stagger rows (`restagger`, ADR-282,
// needs a staggered product set up through the piece editor), worktop joints and edges (`pruneWorktopJoints`,
// `pruneWorktopEdges`, need an L-shaped run against two walls of a room) and asked run parts (`remakeAskedParts`, needs
// automatic refresh off and a run request a binding changes). Each of those passes still runs on every step here; only
// its input is empty.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject, type Project } from '@furniture-builder/core/project';
import type { CabinetParams, Design } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';

const NOW = new Date('2026-12-01T00:00:00.000Z');
const golden = new URL('./fixtures/commit-project-golden.json', import.meta.url);
const st = () => useDesign.getState();

/** Every id the seeded `randomUUID` handed out, in order. */
const issued: string[] = [];
let counter = 0;
let seed = 12345;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(() => {
    counter += 1;
    const hex = (0xa0000000 + counter).toString(16);
    issued.push(hex);
    return `${hex}-0000-4000-8000-000000000000` as `${string}-${string}-${string}-${string}-${string}`;
  });
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  });
});
afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const t = (id: string): Design => templates.find((x) => x.id === id)!.create();
const cab = (p: Project, id: string) =>
  p.items.find((i) => i.id === id)!.design.product.params as CabinetParams;

function row(n: number): Project {
  let p = newProject('Golden');
  for (let k = 0; k < n; k++) p = { ...p, items: [...p.items, makeItem(p, t('base-door'))] };
  return p;
}

/** Generated ids renamed by first appearance in the serialised value (only ids this file's seed issued). */
function normalised(value: unknown): unknown {
  const known = new Set(issued);
  const names = new Map<string, string>();
  const s = JSON.stringify(value).replace(/[0-9a-f]{8}/g, (id) => {
    if (!known.has(id)) return id;
    if (!names.has(id)) names.set(id, `id${names.size}`);
    return names.get(id)!;
  });
  return JSON.parse(s);
}

/** A step's project with each piece's design cut down to its name and outer size, to keep the golden readable. */
function digest(p: Project): unknown {
  return {
    ...p,
    items: p.items.map((i) => {
      const c = i.design.product.params as Partial<CabinetParams>;
      return {
        ...i,
        design: {
          name: i.design.name,
          kind: i.design.product.kind,
          size: [c.width, c.height, c.depth],
        },
      };
    }),
  };
}

type Step = { edit: string; undoName: string | null; notice: string | null; project: unknown };

describe('MU-01 commitProject golden (RC-12)', () => {
  const steps: Step[] = [];
  let ids: Record<string, string> = {};
  const record = (edit: string) => {
    const s = st();
    steps.push({
      edit,
      undoName: s.projectPastNames.at(-1) ?? null,
      notice: s.notice,
      project: digest(s.project!),
    });
  };

  it('runs the fixed list of edits, each taking effect', () => {
    st().setLinkAll(true);
    st().openProject(row(5));
    const [a, b, c, d, e] = st().project!.items.map((i) => i.id);
    ids = { a, b, c, d, e };
    record('open');

    // Binding: a project variable drives a's height (ADR-166).
    const vid = st().addVariable('h', '720');
    st().bindTarget(a, 'height', 'h');
    expect(cab(st().project!, a).height).toBe(720);
    record('variable and binding');

    // Connection between a and b (ADR-168).
    st().selectItems([a, b]);
    expect(st().setConnected(true)).toBe('');
    record('connect a b');

    // Shared sides between c and d (ADR-190).
    st().selectItems([c, d]);
    expect(st().setShared(true)).toBe('');
    record('shared sides c d');

    // A common top over a and b (ADR-117).
    st().selectItems([a, b]);
    expect(st().setCommon('top', true)).toBe('');
    record('common top a b');

    // A group of b and c (ADR-097).
    st().selectItems([b, c]);
    expect(st().groupSelection()).not.toBeNull();
    record('group b c');

    // Run parts (ADR-061).
    st().suggestRunParts();
    expect(st().project!.runParts?.length ?? 0).toBeGreaterThan(0);
    record('suggest run parts');

    // A linked copy of e, then a resize of e reaches the copy (ADR-111).
    st().addLinkedCopy(e);
    const f = st().project!.items.find((i) => i.id !== e && i.linkId)!.id;
    ids.f = f;
    st().resizeItem(e, 'width', 500);
    expect(cab(st().project!, f).width).toBe(500);
    record('linked copy of e, resize e');

    // A value set: its duplicates take the set's value in the same step (ADR-167).
    const setId = st().addVariableSet();
    st().updateVariableSet(setId, { values: { [vid]: '650' } });
    expect(st().project!.items.some((i) => i.set)).toBe(true);
    record('value set h = 650');

    // The variable changes: the bound piece follows in the first set.
    st().updateVariable(vid, { expr: '700' });
    expect(cab(st().project!, a).height).toBe(700);
    record('variable h = 700');

    // Removing b prunes its connection, its common top, its group and the run parts that follow it.
    st().removeItem(b);
    record('remove b');
  });

  it('the steps and the final project match the golden file', () => {
    expect(steps.length).toBeGreaterThan(0);
    const out = normalised({
      steps,
      finalProject: st().project,
      pastNames: st().projectPastNames,
      diagnostics: st().projectModel!.diagnostics.map((x) => `${x.severity} ${x.code}`),
    });
    if (process.env.WRITE_GOLDEN) writeFileSync(golden, `${JSON.stringify(out, null, 2)}\n`);
    expect(existsSync(golden), 'golden missing: run WRITE_GOLDEN=1 on the unchanged code').toBe(
      true,
    );
    // Compared as serialised text, so the file's own formatting does not matter.
    expect(JSON.stringify(out)).toBe(JSON.stringify(JSON.parse(readFileSync(golden, 'utf8'))));
  });

  it('an edit refused by a size lock leaves the project identical', () => {
    const { d } = ids;
    st().setSizeLocked(d, true);
    const before = st().project!;
    const snapshot = structuredClone(before);
    const past = st().projectPast.length;
    st().resizeItem(d, 'width', 700);
    expect(st().project).toBe(before);
    expect(st().project).toEqual(snapshot);
    expect(st().projectPast).toHaveLength(past);
    expect(st().notice).toMatch(/locked/);
    // The same through updateProject, which returns the reason.
    const why = st().updateProject((p) => ({
      ...p,
      items: p.items.map((i) =>
        i.id === d
          ? {
              ...i,
              design: {
                ...i.design,
                product: {
                  ...i.design.product,
                  params: { ...(i.design.product.params as CabinetParams), width: 700 },
                } as Design['product'],
              },
            }
          : i,
      ),
    }));
    expect(why).toMatch(/locked/);
    expect(st().project).toEqual(snapshot);
    expect(st().projectPast).toHaveLength(past);
  });

  it('an edit refused by a placement lock leaves the project identical', () => {
    const { c } = ids;
    st().setLocked(c, true);
    const snapshot = structuredClone(st().project!);
    const past = st().projectPast.length;
    st().removeItem(c);
    expect(st().project).toEqual(snapshot);
    expect(st().projectPast).toHaveLength(past);
    expect(st().notice).toMatch(/locked/);
  });
});
