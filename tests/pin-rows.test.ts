// Adjustable shelves lie level (G-739, G-740): the pin holes on both sides of a space stand at the same heights above
// the floor, and the holes drilled from the two faces of one panel never meet (ADR-023).
import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { templates } from '@furniture-builder/core/design';
import {
  buildProjectModel,
  makeItem,
  newProject,
  type Project,
} from '@furniture-builder/core/project';
import { sharedSideCheck } from '@furniture-builder/core/shared';
import type { CabinetParams, Design, Panel, Space } from '@furniture-builder/core/types';
import { withCab } from './helpers/cabinet';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
const fr = { mode: 'fr' as const, value: 1 };
const loose = (id: string, count = 1): Space => ({
  id,
  kind: 'shelves',
  count,
  adjustable: true,
});
const split = (id: string, axis: 'x' | 'y', ...children: Space[]): Space => ({
  id,
  kind: 'split',
  axis,
  sizes: children.map(() => fr),
  children,
});
const heights = (p: Panel, face: string) =>
  p.pinRows?.filter((r) => r.face === face).flatMap((r) => r.holes.map((h) => h + p.box.y)) ?? [];

/** Each adjustable shelf's holes above the floor on the panels at its two ends, inside its space's height. */
function shelfHoles(panels: Panel[], face: ['+x', '-x'] | ['+z', '-z'] = ['+x', '-x']) {
  const [at, size] = face[0] === '+x' ? (['x', 'w'] as const) : (['z', 'd'] as const);
  return panels
    .filter((s) => s.label.startsWith('Adjustable shelf'))
    .map((s) => {
      const beside = (f: string, touches: (p: Panel) => boolean) =>
        panels
          .filter((p) => p.pinRows && touches(p) && p.box.y <= s.box.y)
          .flatMap((p) => heights(p, f))
          .sort((a, b) => a - b);
      return [
        beside(face[0], (p) => p.box[at] + p.box[size] + 1 === s.box[at]),
        beside(face[1], (p) => p.box[at] === s.box[at] + s.box[size] + 1),
      ];
    });
}
/** The closest two holes drilled from opposite faces of one panel. */
const closest = (panels: Panel[]) =>
  Math.min(
    ...panels.flatMap((p) => {
      const faces = [...new Set(p.pinRows?.map((r) => r.face))];
      if (faces.length < 2) return [];
      return heights(p, faces[0]).flatMap((a) => heights(p, faces[1]).map((b) => Math.abs(a - b)));
    }),
  );
const errorsOf = (m: { diagnostics: { severity: string; code: string }[] }) =>
  m.diagnostics.filter((d) => d.severity === 'error').map((d) => d.code);

describe('pin holes of one cabinet (G-739)', () => {
  const build = (interior: Space, patch: Partial<CabinetParams> = {}) =>
    buildModel(withCab(t('bookcase'), { width: 1600, interior, ...patch }));

  it('the left and the right side are drilled at the same heights above the floor', () => {
    for (const patch of [{}, { bottom: 'under' as const }, { plinthHeight: 0 }]) {
      const m = build(loose('s', 3), { width: 800, ...patch });
      const sides = m.panels.filter((p) => p.role === 'side');
      const [l, r] = [heights(sides[0], '+x'), heights(sides[1], '-x')];
      expect(l.length).toBeGreaterThan(10);
      expect(r).toEqual(l);
    }
  });

  it('every bay is level, against dividers too, and the two faces of a divider are 16 mm apart', () => {
    const m = build(split('r', 'x', loose('a'), loose('b'), loose('c')));
    expect(errorsOf(m)).toEqual([]);
    const shelves = shelfHoles(m.panels);
    expect(shelves).toHaveLength(3);
    for (const [l, r] of shelves) {
      expect(l.length).toBeGreaterThan(10);
      expect(r).toEqual(l);
    }
    expect(closest(m.panels)).toBe(16);
  });

  it('a bay beside spaces of both grids changes over between them: level, and no holes meet', () => {
    const m = build(
      split(
        'r',
        'x',
        loose('a'),
        split('m', 'y', split('mt', 'x', loose('b'), loose('c')), loose('d')),
        loose('e'),
      ),
    );
    expect(errorsOf(m)).toEqual([]);
    const divs = m.panels.filter((p) => p.role === 'divider' && p.pinRows);
    expect(divs.length).toBe(3);
    const last = m.panels.find((p) => p.label === 'Right side')!;
    const beside = divs.reduce((a, b) => (b.box.x > a.box.x ? b : a));
    expect(heights(last, '-x').length).toBeGreaterThan(10);
    expect(heights(beside, '+x')).toEqual(heights(last, '-x'));
    expect(closest(m.panels)).toBe(16);
  });
});

describe('pin holes on shared sides (G-739, G-740)', () => {
  const place = (...pieces: [Design, Partial<Project['items'][number]>][]): Project => {
    const p = newProject('Pins');
    return {
      ...p,
      items: pieces.map(([d, x]) => ({ ...makeItem(p, d), position: { x: 0, y: 0, z: 0 }, ...x })),
    };
  };
  const row = (n: number, interior: Space = loose('i', 2)) =>
    place(
      ...Array.from({ length: n }, (_, i): [Design, Partial<Project['items'][number]>] => [
        withCab(t('base-door'), { interior }),
        { position: { x: 600 * i, y: 0, z: 0 } },
      ]),
    );
  const linked = (p: Project, common?: { kind: 'top' | 'bottom'; members: number[] }): Project => ({
    ...p,
    sharedSides: [{ id: 's', itemIds: p.items.map((i) => i.id) }],
    ...(common
      ? {
          common: [
            { id: 'c', kind: common.kind, itemIds: common.members.map((n) => p.items[n].id) },
          ],
        }
      : {}),
  });
  const level = (p: Project, shelves: number) => {
    expect(
      sharedSideCheck(
        p,
        p.items.map((i) => i.id),
      ).reason,
    ).toBeNull();
    const pm = buildProjectModel(p);
    expect(errorsOf(pm)).toEqual([]);
    expect(pm.diagnostics.map((d) => d.code)).not.toContain('common-panel-broken');
    const holes = shelfHoles(pm.model.panels);
    expect(holes).toHaveLength(shelves);
    for (const [l, r] of holes) {
      expect(l.length).toBeGreaterThan(5);
      expect(r).toEqual(l);
    }
    expect(closest(pm.model.panels)).toBe(16);
  };

  it('a row of three is level across every shared side', () => level(linked(row(3)), 6));

  it('two bays beside two bays are level too', () =>
    level(linked(row(2, split('r', 'x', loose('a'), loose('b')))), 4));

  it('stays level with a common bottom under all, or under only some, and with a common top', () => {
    level(linked(row(2), { kind: 'bottom', members: [0, 1] }), 4);
    level(linked(row(3), { kind: 'bottom', members: [0, 1] }), 6);
    level(linked(row(3), { kind: 'bottom', members: [1, 2] }), 6);
    level(linked(row(2), { kind: 'top', members: [0, 1] }), 4);
  });

  it('counts the holes from the insides as built under a common top (G-740)', () => {
    // One member's doubled top gives way to a single common top, so its inside is one board higher.
    const p = row(2);
    const q = p.items[0].design.product;
    if (q.kind === 'cabinet')
      Object.assign(q.params, { topLayers: 2, topKind: 'panel', height: 734 });
    const r = p.items[1].design.product;
    if (r.kind === 'cabinet') r.params.height = 734;
    level(linked(p, { kind: 'top', members: [0, 1] }), 4);
  });

  it('stays level when the links are listed out of order', () => {
    const p = row(3);
    const [a, b, c] = p.items.map((i) => i.id);
    level(
      {
        ...p,
        sharedSides: [
          { id: 's2', itemIds: [b, c] },
          { id: 's1', itemIds: [a, b] },
        ],
      },
      6,
    );
  });
});
