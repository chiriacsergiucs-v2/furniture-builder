// G-716 and G-717 (N553): one rail per run of hung cabinets, rails for hung corner units, and a warning when a hung
// piece's back is set in less than its rail gap. Also: hanging a piece lifts it to its mount height (ADR-318 follow-up).
import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { DEFAULT_MOUNT_HEIGHT, SCHEMA_VERSION, templates } from '@furniture-builder/core/design';
import {
  buildProjectModel,
  makeItem,
  newProject,
  type Project,
} from '@furniture-builder/core/project';
import { projectEstimate } from '@furniture-builder/core/projectEstimate';
import { projectHardware } from '@furniture-builder/core/projectProfiles';
import { hardwareRo } from '@furniture-builder/core/ro';
import { setWallHung } from '@furniture-builder/core/wallHung';
import type { Design } from '@furniture-builder/core/types';

const make = (id: string) => templates.find((x) => x.id === id)!.create();

function withCorner(d: Design, patch: Record<string, unknown>): Design {
  const p = d.product;
  if (p.kind !== 'corner') throw new Error('not a corner');
  return { ...d, product: { ...p, params: { ...p.params, ...patch } } } as Design;
}

/** Two base cabinets side by side, then a third far to the right, all hung. */
function hungRow(): Project {
  let p = newProject('Rails');
  for (let i = 0; i < 3; i++) p = { ...p, items: [...p.items, makeItem(p, make('base-door'))] };
  p = {
    ...p,
    items: p.items.map((it, i) =>
      i === 2 ? { ...it, position: { ...it.position, x: it.position.x + 1000 } } : it,
    ),
  };
  return setWallHung(
    p,
    p.items.map((i) => i.id),
    true,
  ).project;
}

const rails = (p: Project) =>
  buildProjectModel(p).model.hardware.filter((h) => h.kind === 'wall-rail');

describe('wall rails (G-716)', () => {
  it('a hung blind corner gets one rail; an L-shape and a diagonal get one per wall', () => {
    const blind = withCorner(make('corner-blind'), { mount: 'wall' });
    const b = buildModel(blind).hardware.filter((h) => h.kind === 'wall-rail');
    const bp = blind.product.kind === 'corner' ? blind.product.params : null;
    expect(b.map((h) => h.sizeMm)).toEqual([bp!.width]);
    const l = withCorner(make('corner-l'), { mount: 'wall' });
    const lp = l.product.kind === 'corner' ? l.product.params : null;
    const lr = buildModel(l).hardware.filter((h) => h.kind === 'wall-rail');
    expect(lr.map((h) => h.sizeMm)).toEqual([lp!.width, lp!.wingWidth]);
    expect(lr.map((h) => hardwareRo(h).note)).toEqual([
      'pe peretele din spate; tăiată pe măsură unde se întâlnesc cele două șine',
      'pe peretele lateral; tăiată pe măsură unde se întâlnesc cele două șine',
    ]);
    const dg = withCorner(make('corner-l'), { mount: 'wall', variant: 'diagonal' });
    const dp = dg.product.kind === 'corner' ? dg.product.params : null;
    expect(
      buildModel(dg)
        .hardware.filter((h) => h.kind === 'wall-rail')
        .map((h) => h.sizeMm),
    ).toEqual([dp!.width, dp!.width]);
    // The brackets line stays (ADR-177): the user chooses them.
    expect(buildModel(l).hardware.some((h) => h.kind === 'wall-hanging')).toBe(true);
    // A floor corner has no rail.
    expect(buildModel(make('corner-l')).hardware.some((h) => h.kind === 'wall-rail')).toBe(false);
  });

  it('hung cabinets side by side share one rail as long as the run; a lone one keeps its own', () => {
    const p = hungRow();
    const w = (i: number) => {
      const d = p.items[i].design.product;
      return d.kind === 'cabinet' ? d.params.width : 0;
    };
    const r = rails(p);
    expect(r).toHaveLength(2);
    expect(r.map((h) => h.sizeMm).sort((a, b) => a! - b!)).toEqual(
      [w(2), w(0) + w(1)].sort((a, b) => a - b),
    );
    const shared = r.find((h) => h.sizeMm === w(0) + w(1))!;
    expect(shared.quantity).toBe(1);
    expect(hardwareRo(shared).note).toBe(
      'o șină pentru corpurile suspendate alăturate; tăiată la lungimea șirului',
    );
    // At another height they are no longer one run.
    const up = {
      ...p,
      items: p.items.map((it, i) =>
        i === 1 ? { ...it, placement: { kind: 'wall' as const, height: 1600 } } : it,
      ),
    };
    expect(rails(up)).toHaveLength(3);
  });
});

describe('the shared rail is what is bought (N571)', () => {
  it('the hardware schedule, the shopping list and the estimate have the rails of the project model', () => {
    const p = hungRow();
    const pm = buildProjectModel(p);
    const sizes = (hw: { kind: string; sizeMm?: number; quantity: number }[]) =>
      hw
        .filter((h) => h.kind === 'wall-rail')
        .map((h) => [h.sizeMm, h.quantity])
        .sort((a, b) => a[0]! - b[0]!);
    const want = sizes(pm.model.hardware);
    expect(want).toHaveLength(2);
    expect(sizes(projectHardware(p, pm))).toEqual(want);
    expect(sizes(projectHardware(p))).toEqual(want);
    const lines = projectEstimate(p, pm, [], undefined, null).lines;
    expect(
      lines
        .filter((l) => l.hardwareKind === 'wall-rail')
        .map((l) => [l.sizeMm, l.quantity])
        .sort((a, b) => a[0]! - b[0]!),
    ).toEqual(want);
  });
});

describe('hanging moves the piece (ADR-318 follow-up)', () => {
  it('Hang lifts floor pieces to their mount height; Stand puts them back; a corner is saved current', () => {
    const p = hungRow();
    expect(p.items[0].placement).toEqual({ kind: 'wall', height: DEFAULT_MOUNT_HEIGHT });
    expect(buildProjectModel(p).model.diagnostics.map((d) => d.code)).not.toContain(
      'placement-wall-on-floor',
    );
    const down = setWallHung(
      p,
      p.items.map((i) => i.id),
      false,
    ).project;
    expect(down.items.every((it) => it.placement?.kind === 'floor')).toBe(true);
    let c = newProject('Corner');
    c = { ...c, items: [makeItem(c, { ...make('corner-l'), schemaVersion: 6 })] };
    const hung = setWallHung(c, [c.items[0].id], true).project;
    expect(hung.items[0].design.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('rail gap warning (G-717)', () => {
  it('warns when a hung piece is set in less than its gap, not when it is set in more', () => {
    const p = { ...hungRow(), settings: { railGap: 25 } };
    const codes = buildProjectModel(p).model.diagnostics.filter((d) => d.code === 'wall-rail-gap');
    expect(codes).toHaveLength(3);
    expect(codes[0].message).toContain('18 mm, less than the 25 mm rail gap');
    const deeper = { ...hungRow(), settings: { railGap: 10 } };
    expect(
      buildProjectModel(deeper).model.diagnostics.some((d) => d.code === 'wall-rail-gap'),
    ).toBe(false);
  });
});
