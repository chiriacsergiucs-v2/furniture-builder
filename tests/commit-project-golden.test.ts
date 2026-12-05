// Characterization (MU-01, RC-12): what `commitProject` (src/store/designStore.ts) makes of a project today. A fixed
// list of store edits exercises linked copies, bound variables, value sets, groups, connections, shared sides, a common
// top, run parts and a run request together; the committed project is compared with a golden (its SHA-256 over the
// project with ids renamed in order of first appearance, and a readable summary). A second case pins that an edit a
// size lock refuses leaves the project identical. Both pin today's behaviour, whatever it is.
//
// The golden is written by an explicit switch, never by the checking run:
// `WRITE_GOLDEN=1 pnpm exec vitest run tests/commit-project-golden.test.ts` prints the new values and fails on purpose;
// paste them into GOLDEN below after reviewing the difference.
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { makeItem, newProject, PROJECT_SCHEMA, type Project } from '../src/core/project';
import type { CabinetParams } from '../src/core/types';
import { useDesign } from '../src/store/designStore';

const GOLDEN = {
  sha256: 'e542ca8757756ad7257c4b4ddbccf157be6d0e9d976764064651766f3e5fc769',
  summary: {
    keys: [
      'schemaVersion',
      'id',
      'name',
      'createdAt',
      'updatedAt',
      'items',
      'cutting',
      'variables',
      'variableSets',
      'groups',
      'connections',
      'sharedSides',
      'common',
      'runSettings',
      'runPartsRemoved',
      'runParts',
      'runRequests',
    ],
    items: 6,
    variables: 1,
    variableSets: 1,
    groups: 1,
    connections: 1,
    sharedSides: 1,
    common: 1,
    runParts: 5,
    runRequests: 2,
    past: [
      'Add Base cabinet',
      'Add variable w',
      'Bind to variable',
      'Change variable',
      'Add value set',
      'Change value set',
      'Group 2 pieces',
      'Connect',
      'Shared sides',
      'Common top',
      'Change run parts',
      'Change run parts',
      'Lock size: Base cabinet',
    ],
  },
};

const st = () => useDesign.getState();
const tpl = (id: string) => templates.find((x) => x.id === id)!.create();
function row(n: number): Project {
  let p = newProject('Golden');
  for (let i = 0; i < n; i++) p = { ...p, items: [...p.items, makeItem(p, tpl('base-door'))] };
  return p;
}
const IDS = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\b[0-9a-f]{8}\b/g;
/** The project as text, every id (random in each run) renamed id1, id2, … in order of first appearance. */
function normal(p: Project): string {
  const seen = new Map<string, string>();
  return JSON.stringify(p, null, 1).replace(IDS, (m) => {
    if (!seen.has(m)) seen.set(m, `id${seen.size + 1}`);
    return seen.get(m)!;
  });
}
const summary = (p: Project) => ({
  keys: Object.keys(p),
  items: p.items.length,
  variables: p.variables?.length ?? 0,
  variableSets: p.variableSets?.length ?? 0,
  groups: p.groups?.length ?? 0,
  connections: p.connections?.length ?? 0,
  sharedSides: p.sharedSides?.length ?? 0,
  common: p.common?.length ?? 0,
  runParts: p.runParts?.length ?? 0,
  runRequests: p.runRequests?.length ?? 0,
  past: [...st().projectPastNames],
});

/** The fixed list of edits; the last one (a refused size change) leaves the project as it was. */
function edits(): { a: string; b: string; before: Project } {
  st().openProject(row(4));
  const [a, b, c, d] = st().project!.items.map((i) => i.id);
  st().addLinkedCopy(a);
  const v = st().addVariable('w', '600');
  st().bindTarget(b, 'width', 'w');
  st().updateVariable(v, { expr: '700' });
  const s = st().addVariableSet();
  st().updateVariableSet(s, { values: { [v]: '650' } });
  st().selectItem(c);
  st().toggleItem(d);
  st().groupSelection();
  st().selectItem(a);
  st().toggleItem(b);
  st().setConnected(true);
  st().setShared(true);
  st().setCommon('top', true);
  st().suggestRunParts();
  st().setRunRequest({ kind: 'worktop', from: [a, b] });
  st().setSizeLocked(b, true);
  return { a, b, before: st().project! };
}

describe('commitProject golden (MU-01)', () => {
  beforeEach(() => {
    // Only the clock is faked: `updatedAt` and `projectDirtyAt` come from it.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T00:00:00.000Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('the project after the fixed list of edits is the golden', () => {
    edits();
    const got = {
      sha256: createHash('sha256').update(normal(st().project!)).digest('hex'),
      summary: summary(st().project!),
    };
    if (process.env.WRITE_GOLDEN) {
      console.log(`GOLDEN = ${JSON.stringify(got, null, 2)}`);
      throw new Error('WRITE_GOLDEN is set: paste the printed GOLDEN into the test and run again.');
    }
    expect(got.summary).toEqual(GOLDEN.summary);
    expect(got.sha256).toBe(GOLDEN.sha256);
  });

  it('a commit stamps the current schema and the clock and adds one history step', () => {
    st().openProject(row(2));
    const past = st().projectPast.length;
    const id = st().project!.items[0].id;
    st().updateItem(id, { quantity: 3 });
    expect(st().project!.schemaVersion).toBe(PROJECT_SCHEMA);
    expect(st().project!.updatedAt).toBe('2026-12-01T00:00:00.000Z');
    expect(st().projectDirtyAt).toBe(Date.parse('2026-12-01T00:00:00.000Z'));
    expect(st().projectPast).toHaveLength(past + 1);
  });

  it('a size change a lock refuses leaves the project identical and says why', () => {
    const { b, before } = edits();
    const text = normal(before);
    const past = st().projectPast.length;
    st().resizeItem(b, 'width', 800);
    expect(st().project).toBe(before);
    expect(normal(st().project!)).toBe(text);
    expect(st().projectPast).toHaveLength(past);
    expect(st().notice).toMatch(/has its size locked/);
    // Through updateItem the refusal also comes back as the reason.
    const item = before.items.find((i) => i.id === b)!;
    const wider = structuredClone(item.design);
    (wider.product.params as CabinetParams).width += 100;
    const why = st().updateItem(b, { design: wider });
    expect(why).toMatch(/has its size locked/);
    expect(st().project).toBe(before);
    expect(st().projectPast).toHaveLength(past);
  });
});
