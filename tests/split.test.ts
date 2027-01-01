import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { fr, mm, newId, templates } from '@furniture-builder/core/design';
import { mergeItems } from '@furniture-builder/core/merge';
import {
  buildProjectModel,
  makeItem,
  newProject,
  type Project,
} from '@furniture-builder/core/project';
import { splitIssues, splitItem, splitPoints } from '@furniture-builder/core/split';
import type { CabinetParams, Design, Space } from '@furniture-builder/core/types';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
const leaf = (): Space => ({ id: newId(), kind: 'shelves', count: 1, front: null }) as Space;

/** A base cabinet whose interior is cut into three parts by two dividers along `axis`. */
function threeParts(axis: 'x' | 'y', sizes = [fr(1), fr(1), fr(1)]): Project {
  const d: Design = t('base-door');
  const p = d.product.params as CabinetParams;
  p.width = 1200;
  p.height = 2000;
  p.interior = {
    id: newId(),
    kind: 'split',
    axis,
    sizes,
    front: null,
    children: [leaf(), leaf(), leaf()],
  };
  const pr = newProject('Run');
  return { ...pr, items: [makeItem(pr, d)] };
}
const params = (p: Project, id: string) =>
  p.items.find((i) => i.id === id)!.design.product.params as CabinetParams;
const parts = (s: Space) => (s.kind === 'split' ? s.children.length : 1);

describe('splitting a piece into two', () => {
  it('a cabinet with two dividers splits into a 2-part and a 1-part piece, same outside width', () => {
    const p = threeParts('x');
    const item = p.items[0];
    expect(splitIssues(item)).toEqual([]);
    expect(splitPoints(item).map((s) => [s.first, s.second])).toEqual([
      [1, 2],
      [2, 1],
    ]);
    const res = splitItem(p, item.id, 1);
    expect(res.issues).toEqual([]);
    const [a, b] = res.ids!;
    expect(res.project.items.map((i) => i.id)).toEqual([a, b]);
    const pa = params(res.project, a),
      pb = params(res.project, b);
    expect(parts(pa.interior)).toBe(2);
    expect(parts(pb.interior)).toBe(1);
    expect(pa.width + pb.width).toBe(1200);
    const ia = res.project.items[0],
      ib = res.project.items[1];
    expect(ib.position.x).toBe(ia.position.x + pa.width);
    const m = buildProjectModel(res.project);
    expect(m.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(m.model.bounds.w).toBe(buildProjectModel(p).model.bounds.w);
  });

  it('splitting at the first divider gives 1 + 2', () => {
    const p = threeParts('x');
    const res = splitItem(p, p.items[0].id, 0);
    const [a, b] = res.ids!;
    expect(parts(params(res.project, a).interior)).toBe(1);
    expect(parts(params(res.project, b).interior)).toBe(2);
  });

  it('a fixed shelf splits into an upper piece on a lower one, same outside height', () => {
    const p = threeParts('y');
    const res = splitItem(p, p.items[0].id, 0);
    expect(res.issues).toEqual([]);
    const [top, bottom] = res.ids!;
    const pt = params(res.project, top),
      pb = params(res.project, bottom);
    expect(pt.height + pb.height).toBe(2000);
    expect(parts(pt.interior)).toBe(1);
    expect(parts(pb.interior)).toBe(2);
    expect(pt.plinthHeight).toBe(0);
    expect(pb.plinthHeight).toBe(params(p, p.items[0].id).plinthHeight);
    const up = res.project.items.find((i) => i.id === top)!;
    expect(up.placement).toEqual({ kind: 'above', baseId: bottom, gap: 0, offsetX: 0 });
    const m = buildProjectModel(res.project);
    expect(m.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(m.model.bounds.h).toBe(buildProjectModel(p).model.bounds.h);
  });

  it('fixed sizes still add up: the part next to the cut gives up the extra board', () => {
    const p = threeParts('x', [mm(400), mm(364), mm(364)]);
    const res = splitItem(p, p.items[0].id, 0);
    expect(res.issues).toEqual([]);
    for (const id of res.ids!)
      expect(
        buildModel(res.project.items.find((i) => i.id === id)!.design).diagnostics.filter(
          (d) => d.code === 'split-resized' || d.severity === 'error',
        ),
      ).toEqual([]);
  });

  it('a split then a merge gives back the original width and divider position', () => {
    const p = threeParts('x');
    const res = splitItem(p, p.items[0].id, 1);
    const back = mergeItems(res.project, res.ids![0], res.ids![1]);
    expect(back.issues).toEqual([]);
    const m = back.project.items[0].design;
    expect((m.product.params as CabinetParams).width).toBe(1200);
    const before = buildModel(p.items[0].design).panels.find((x) => x.id.endsWith('divider/1'))!;
    const after = buildModel(m).panels.filter((x) => x.role === 'divider');
    expect(after.some((x) => x.box.x === before.box.x)).toBe(true);
  });

  it('refuses to split a value-set copy', () => {
    const p = threeParts('x');
    const copy = { ...p.items[0], set: { id: 's', of: 'o' } };
    expect(splitIssues(copy)).toEqual(['This is a set copy; split the set-1 piece instead.']);
    const res = splitItem({ ...p, items: [copy] }, copy.id, 0);
    expect(res.ids).toBeNull();
    expect(res.project.items).toEqual([copy]);
  });

  it('refuses with reasons: no divider, a front across the dividers, a locked size', () => {
    const p = threeParts('x');
    const plain = makeItem(p, t('base-door'));
    (plain.design.product.params as CabinetParams).interior = leaf();
    expect(splitIssues(plain).length).toBe(1);
    const covered = structuredClone(p.items[0]);
    (covered.design.product.params as CabinetParams).interior.front = {
      kind: 'doors',
      count: 2,
    } as never;
    expect(splitIssues(covered).length).toBeGreaterThan(0);
    const locked = { ...p.items[0], sizeLocked: true as const };
    const res = splitItem({ ...p, items: [locked] }, locked.id, 0);
    expect(res.ids).toBeNull();
    expect(res.project.items).toEqual([locked]);
  });
});

describe('a fixed-shelf split and a width binding', () => {
  it('keeps the width bound on both pieces, since a horizontal cut does not cut the width', () => {
    const p = threeParts('y');
    const item = p.items[0];
    item.design.bindings = [{ target: 'width', expr: '1200' }];
    const res = splitItem(p, item.id, 1);
    expect(res.issues).toEqual([]);
    for (const id of res.ids!)
      expect(res.project.items.find((i) => i.id === id)!.design.bindings).toEqual([
        { target: 'width', expr: '1200' },
      ]);
  });
});
