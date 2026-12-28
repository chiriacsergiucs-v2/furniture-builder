// Id references on a project stay valid through save-set-as-project and removal; carried edits keep their boards.
import { describe, expect, it } from 'vitest';
import { templates, validateDesign } from '@furniture-builder/core/design';
import { mergeItems } from '@furniture-builder/core/merge';
import type { ModelItem } from '@furniture-builder/core/model3d';
import { carryEdits } from '@furniture-builder/core/ownEdits';
import { planRuns } from '@furniture-builder/core/projectWorktops';
import {
  makeItem,
  newProject,
  removeProjectItem,
  validateProject,
  type Project,
} from '@furniture-builder/core/project';
import {
  addSet,
  projectFromSet,
  removeSet,
  syncSets,
  updateSet,
} from '@furniture-builder/core/sets';
import { splitItem } from '@furniture-builder/core/split';
import type { Design, Material } from '@furniture-builder/core/types';
import { addVariable, applyBindings, setBinding } from '@furniture-builder/core/variables';

const tpl = (id: string) => templates.find((x) => x.id === id)!.create();
const model = (id: string, baseId: string): ModelItem => ({
  id,
  modelId: 'stored',
  name: 'Kettle',
  size: { w: 100, h: 100, d: 100 },
  position: { x: 0, y: 900, z: 0 },
  rotationY: 0,
  placement: { kind: 'above', baseId, gap: 0, offsetX: 0 },
});
const run = (...ids: string[]): Project => {
  let p = newProject('Refs');
  for (const id of ids) p = { ...p, items: [...p.items, makeItem(p, tpl(id))] };
  return p;
};
const valid = (p: Project) => expect(validateProject(p)).toEqual([]);

/** Everything on a project that names a piece, on the two pieces `a` and `b`. */
function referring(p: Project, a: string, b: string): Project {
  const key = `worktop|${a},${b}`;
  return {
    ...p,
    common: [{ id: 'c', kind: 'top', itemIds: [a, b] }],
    sharedSides: [{ id: 's', itemIds: [a, b] }],
    hobs: [{ id: 'h', baseId: a, w: 500, d: 400 }],
    sinks: [{ id: 'k', baseId: b, w: 500, d: 400 }],
    runHandles: [{ id: 'r', from: [a, b], own: [b], handle: { kind: 'knob' } }],
    runRequests: [{ kind: 'filler', from: [a, b], width: 50 }],
    worktopJoints: [{ id: 'j', a: key, b: `worktop|${b}`, kind: 'mitre' }],
    worktopEdges: [{ key, kind: 'square' }],
    models: [model('m', a)],
  };
}

function withSet(): { p: Project; setId: string; ids: string[] } {
  let p = run('base-door', 'base-door');
  const ids = p.items.map((i) => i.id);
  const v = addVariable(p, 'height', '720');
  p = setBinding(setBinding(v.project, ids[0], 'height', 'height'), ids[1], 'height', 'height');
  const added = addSet(applyBindings(p));
  p = updateSet(added.project, added.id, { values: { [v.id]: '800' } });
  return { p: applyBindings(syncSets(p)), setId: added.id, ids };
}

describe('projectFromSet', () => {
  it('moves every reference to the new piece ids', () => {
    const { p, setId, ids } = withSet();
    const source = referring(p, ids[0], ids[1]);
    valid(source);
    const saved = projectFromSet(source, setId)!;
    valid(saved);
    const [a, b] = saved.items.map((i) => i.id);
    const key = `worktop|${a},${b}`;
    expect(saved.common![0].itemIds).toEqual([a, b]);
    expect(saved.sharedSides![0].itemIds).toEqual([a, b]);
    expect(saved.hobs![0].baseId).toBe(a);
    expect(saved.sinks![0].baseId).toBe(b);
    expect(saved.runHandles![0]).toMatchObject({ from: [a, b], own: [b] });
    expect(saved.runRequests![0].from).toEqual([a, b]);
    expect(saved.worktopJoints![0]).toMatchObject({ a: key, b: `worktop|${b}` });
    expect(saved.worktopEdges![0].key).toBe(key);
    expect(saved.models![0].placement).toMatchObject({ baseId: a });
  });
  it('drops entries that no longer have their pieces', () => {
    const { p, setId, ids } = withSet();
    const dup = p.items.find((i) => i.set)!.id;
    const source = referring(p, ids[0], dup);
    valid(source);
    const saved = projectFromSet(source, setId)!;
    valid(saved);
    expect(saved.common ?? []).toEqual([]);
    expect(saved.sharedSides ?? []).toEqual([]);
    expect(saved.runRequests).toEqual([]);
    expect(saved.worktopJoints ?? []).toEqual([]);
    expect(saved.worktopEdges ?? []).toEqual([]);
  });
});

describe('projectFromSet run parts (G-734)', () => {
  it('keeps them over the new ids, sized to the set, with automatic run parts off', () => {
    const { p, setId, ids } = withSet();
    const planned = planRuns(p).parts.filter((r) => r.from!.every((id) => ids.includes(id)));
    const worktop = planned.find((r) => r.kind === 'worktop')!;
    const key = worktop.key!;
    const source: Project = {
      ...p,
      runSettings: { scribe: 0, auto: false },
      runParts: planned,
      worktopEdges: [{ key, kind: 'square' }],
    };
    valid(source);
    const saved = projectFromSet(source, setId)!;
    valid(saved);
    const newKey = `worktop|${saved.items.map((i) => i.id).join(',')}`;
    expect(saved.runParts!.map((r) => r.kind).sort()).toEqual(planned.map((r) => r.kind).sort());
    const kept = saved.runParts!.find((r) => r.kind === 'worktop')!;
    expect(kept.key).toBe(newKey);
    expect(kept.from).toEqual(saved.items.map((i) => i.id));
    // The set's height is 800 mm, set 1's 720 mm: the worktop sits on the taller pieces.
    expect(kept.box.y).toBe(worktop.box.y + 80);
    expect(saved.worktopEdges).toEqual([{ key: newKey, kind: 'square' }]);
    expect(saved.runSettings!.auto).toBe(false);
  });

  /** Two base units side by side whose shared width is `from` in set 1 and `to` in set 2, with set 1's run parts. */
  const widths = (from: number, to: number, x: number) => {
    let p = run('base-door', 'base-door');
    const ids = p.items.map((i) => i.id);
    const v = addVariable(p, 'width', String(from));
    p = setBinding(setBinding(v.project, ids[0], 'width', 'width'), ids[1], 'width', 'width');
    p = applyBindings(p);
    p = {
      ...p,
      runSettings: { scribe: 0, auto: false },
      items: p.items.map((i, n) => ({ ...i, position: { x: 100 + n * x, y: 0, z: 0 } })),
    };
    const parts = planRuns(p).parts.map((r) => ({
      ...r,
      material: { ...r.material, id: `own-${r.kind}`, name: `Own ${r.kind}` },
    }));
    const added = addSet({ ...p, runParts: parts });
    p = updateSet(added.project, added.id, { values: { [v.id]: String(to) } });
    return { p: applyBindings(syncSets(p)), setId: added.id, parts };
  };
  const summary = (p: Project) =>
    p
      .runParts!.map(
        (r) => `${r.kind} ${r.from!.map((id) => p.items.findIndex((i) => i.id === id)).join('+')}`,
      )
      .sort();

  it('narrower pieces split the run: each new run keeps its worktop, on the same board (N573)', () => {
    const { p, setId, parts } = widths(800, 500, 800);
    expect(parts.map((r) => r.kind)).toContain('worktop');
    const saved = projectFromSet(p, setId)!;
    valid(saved);
    expect(summary(saved)).toEqual([
      'cover 0',
      'cover 0',
      'cover 1',
      'cover 1',
      'worktop 0',
      'worktop 1',
    ]);
    for (const r of saved.runParts!) expect(r.material.name).toBe(`Own ${r.kind}`);
  });

  it('wider pieces join two runs: the one run keeps a worktop (N573)', () => {
    const { p, setId, parts } = widths(500, 800, 800);
    expect(parts.filter((r) => r.kind === 'worktop')).toHaveLength(2);
    const saved = projectFromSet(p, setId)!;
    valid(saved);
    expect(summary(saved)).toEqual(['cover 0', 'cover 1', 'worktop 0+1']);
  });

  it('a kind the run did not have, or a part the user removed, is not added (N573)', () => {
    const { p, setId, parts } = widths(800, 500, 800);
    const only = (kind: string) => p.runParts!.filter((r) => r.kind === kind);
    const covers = projectFromSet({ ...p, runParts: only('cover') }, setId)!;
    expect(summary(covers)).toEqual(['cover 0', 'cover 0', 'cover 1', 'cover 1']);
    const left = parts.find((r) => r.key!.startsWith('cover-left'))!;
    const without = projectFromSet(
      {
        ...p,
        runParts: p.runParts!.filter((r) => r.key !== left.key),
        runPartsRemoved: [left.key!],
      },
      setId,
    )!;
    expect(summary(without)).toEqual(['cover 0', 'cover 1', 'cover 1', 'worktop 0', 'worktop 1']);
  });
});

describe('removing pieces', () => {
  it('removeProjectItem leaves a valid project', () => {
    const p = run('base-door', 'base-door');
    const [a, b] = p.items.map((i) => i.id);
    const source = referring(p, a, b);
    valid(source);
    for (const id of [a, b]) valid(removeProjectItem(source, id));
    const left = removeProjectItem(source, a);
    expect(left.models![0].placement).toBeUndefined();
    expect(left.models![0].position).toEqual(source.models![0].position);
  });
  it('removeSet and syncSets drop what stood on a duplicate', () => {
    const { p, setId, ids } = withSet();
    const dup = p.items.find((i) => i.set)!.id;
    const source = referring(p, ids[0], dup);
    valid(source);
    const removed = removeSet(source, setId);
    valid(removed);
    expect(removed.models![0].placement).toMatchObject({ baseId: ids[0] });
    const onDup = { ...p, models: [model('m', dup)] };
    valid(removeSet(onDup, setId));
    // Unbinding takes the duplicates away.
    valid(syncSets(setBinding(setBinding(onDup, ids[0], 'height', null), ids[1], 'height', null)));
  });
  it('merge and split move a model to the piece that takes the place of its base', () => {
    const p = run('base-door', 'base-door');
    const [a, b] = p.items.map((i) => i.id);
    const merged = mergeItems({ ...p, models: [model('m', b)] }, a, b);
    valid(merged.project);
    expect(merged.project.models![0].placement).toMatchObject({ baseId: merged.mergedId });
    const split = splitItem(merged.project, merged.mergedId!, 0);
    expect(split.issues).toEqual([]);
    valid(split.project);
    expect(split.ids).toContain((split.project.models![0].placement as { baseId: string }).baseId);
  });
});

describe('carryEdits', () => {
  it('keeps boards named only by role or part, and matches ids exactly', () => {
    const base = tpl('base-door');
    const of = (id: string): Material => ({ ...base.materials[0], id, name: id });
    const d: Design = {
      ...base,
      materials: [...base.materials, of('role-oak'), of('part-oak'), of('pal1')],
      roleMaterials: { shelf: 'role-oak' },
      partMaterials: { 'some-panel': 'part-oak' },
    };
    const out = carryEdits(d, {}).design;
    const ids = out.materials.map((m) => m.id);
    expect(ids).toContain('role-oak');
    expect(ids).toContain('part-oak');
    expect(ids).not.toContain('pal1');
    expect(validateDesign(out)).toEqual([]);
  });
});
