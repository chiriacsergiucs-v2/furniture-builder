import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { findFamily, insertVariant } from '@furniture-builder/core/catalog';
import { compatRule } from '@furniture-builder/core/compat';
import {
  buildProjectModel,
  makeItem,
  newProject,
  placeItem,
  suggestRunParts,
  type Project,
  type QuarterTurn,
} from '@furniture-builder/core/project';
import { addVariable, applyBindings, setBinding } from '@furniture-builder/core/variables';
import {
  mayRepair,
  moveItem,
  pieceName,
  repairsFor,
  sameProblem,
  settle,
} from '@furniture-builder/core/repairs';
import { shapeOutline, type Room } from '@furniture-builder/core/room';
import type { Design, Diagnostic } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';

const t = (id: string) => templates.find((x) => x.id === id)!.create();
const fromCatalog = (family: string): Design => {
  const f = findFamily(family)!;
  return insertVariant(f, f.variants[0], '2026-11-06T00:00:00.000Z')!;
};
const rect = (w = 3000, d = 3000): Room => ({
  height: 2600,
  outline: shapeOutline('rectangle', { width: w, depth: d, cutWidth: 0, cutDepth: 0, offset: 0 }),
  features: [],
});
function run(ids: string[]): Project {
  let p = newProject('Repairs');
  for (const id of ids) p = { ...p, items: [...p.items, makeItem(p, t(id))] };
  return p;
}
/** Two pieces side by side, the second pushed `by` mm into the first. */
function overlapping(by: number): Project {
  const p = run(['base-door', 'wardrobe']);
  const [a, b] = p.items;
  return {
    ...p,
    items: [a, { ...b, position: { ...b.position, x: b.position.x - by } }],
  };
}
/** A chest with a wardrobe turned to face it, `gap` mm in front (as in the ADR-057 tests). */
function facing(gap: number): Project {
  let p = newProject('Facing');
  p = { ...p, items: [makeItem(p, t('chest'))] };
  const chest = placeItem(p.items[0]).bounds;
  const it = makeItem(p, t('wardrobe'));
  return {
    ...p,
    items: [
      ...p.items,
      { ...it, rotationY: 180, position: { x: 0, y: 0, z: chest.z + chest.d + gap } },
    ],
  };
}
const find = (p: Project, code: string) =>
  buildProjectModel(p).diagnostics.filter((d) => d.code === code);

/** The independent check every offered repair must pass: built again, its problem is gone and no error is new. */
function expectSound(p: Project, d: Diagnostic) {
  const pm = buildProjectModel(p);
  const errs = new Set(
    pm.diagnostics
      .filter((e) => e.severity === 'error')
      .map((e) => `${e.code}|${e.nodeId}|${e.message.replace(/\d+/g, '#')}`),
  );
  const reps = repairsFor(p, pm, d);
  for (const r of reps) {
    const after = buildProjectModel(settle(r.project));
    expect(
      after.diagnostics.some((e) => sameProblem(d, e)),
      r.label,
    ).toBe(false);
    const newErrors = after.diagnostics.filter(
      (e) =>
        e.severity === 'error' &&
        !errs.has(`${e.code}|${e.nodeId}|${e.message.replace(/\d+/g, '#')}`),
    );
    expect(newErrors, r.label).toEqual([]);
    expect(r.preview.length, r.label).toBeGreaterThan(0);
  }
  const ds = reps.map((r) => r.distance);
  expect(ds).toEqual([...ds].sort((a, b) => a - b));
  return reps;
}

describe('where and how much (ADR-071)', () => {
  it('an overlap names both pieces, the shared box and the amount', () => {
    const p = overlapping(34);
    const [d] = find(p, 'pieces-overlap');
    expect(d.itemIds).toEqual(p.items.map((i) => i.id));
    expect(d.amount).toBe(34);
    expect(d.box?.w).toBe(34);
    expect(d.message).toMatch(/overlap by 34 mm/);
  });
  it('a blocked opening names the piece in the way, the front, the zone and the missing space', () => {
    const p = facing(200);
    const ds = find(p, 'opening-blocked');
    expect(ds.length).toBeGreaterThan(0);
    for (const d of ds) {
      expect([...d.itemIds!].sort()).toEqual(p.items.map((i) => i.id).sort());
      expect(d.itemIds![1]).toBe(d.nodeId);
      expect(d.panelIds).toHaveLength(1);
      expect(d.amount).toBeGreaterThan(0);
      expect(d.box!.w * d.box!.d).toBeGreaterThan(0);
      const need = Number(/needs (\d+) mm/.exec(d.message)![1]);
      const free = Number(/(\d+) mm free/.exec(d.message)![1]);
      expect(d.amount).toBe(need - free);
    }
  });
  it('outside the room carries the piece, its outline and how far out it is', () => {
    const p = { ...run(['base-door']), room: rect(3000) };
    const it = p.items[0];
    const w = placeItem(it).bounds.w;
    const out = { ...p, items: [{ ...it, position: { ...it.position, x: 3000 - w + 250 } }] };
    const [d] = find(out, 'outside-room');
    expect(d.itemIds).toEqual([it.id]);
    expect(d.amount).toBe(250);
    expect(d.box).toEqual(placeItem(out.items[0]).bounds);
    expect(d.message).toMatch(/250 mm too far out/);
  });
});

describe('repairs (ADR-071)', () => {
  it('overlap: the smallest move comes first, moves the second piece, and clears the overlap', () => {
    const p = overlapping(34);
    const pm = buildProjectModel(p);
    const [d] = pm.diagnostics.filter((x) => x.code === 'pieces-overlap');
    const reps = expectSound(p, d);
    expect(reps[0].label).toBe(`Move ${p.items[1].design.name} 34 mm to the right`);
    expect(reps[0].distance).toBe(34);
    expect(reps[0].preview.map((x) => x.id)).toEqual([p.items[1].id]);
    expect(find(settle(reps[0].project), 'pieces-overlap')).toEqual([]);
    // Moving it left would put it into the first piece even more: never offered.
    expect(reps.every((r) => !/ to the left$/.test(r.label) || r.distance >= 34)).toBe(true);
  });
  it('blocked opening: the neighbour moves out of the way, or the piece moves with a filler', () => {
    const p = facing(200);
    const pm = buildProjectModel(p);
    const d = pm.diagnostics.find(
      (x) => x.code === 'opening-blocked' && x.nodeId === p.items[0].id,
    )!;
    const reps = expectSound(p, d);
    expect(reps.length).toBeGreaterThan(0);
    // Away from the chest by exactly the space missing.
    const away = reps.find(
      (r) =>
        r.label.startsWith(`Move ${p.items[1].design.name}`) &&
        /away from the back wall$/.test(r.label),
    );
    expect(away?.distance).toBe(d.amount);
  });
  it('outside the room: moves it inside by the amount', () => {
    const p = { ...run(['base-door']), room: rect(3000) };
    const it = p.items[0];
    const w = placeItem(it).bounds.w;
    const out = { ...p, items: [{ ...it, position: { ...it.position, x: 3000 - w + 250 } }] };
    const pm = buildProjectModel(out);
    const [d] = pm.diagnostics.filter((x) => x.code === 'outside-room');
    const reps = expectSound(out, d);
    expect(reps[0].label).toBe(`Move ${it.design.name} 250 mm to the left, inside the room`);
  });
  it('a wall cabinet hung too high is offered to hang lower', () => {
    const p = { ...run(['wall-cabinet']), room: { ...rect(), height: 2000 } };
    const pm = buildProjectModel(p);
    const d = pm.diagnostics.find((x) => x.code === 'taller-than-room');
    expect(d).toBeDefined();
    expect(pm.diagnostics.some((x) => x.code === 'outside-room')).toBe(false);
    expect(mayRepair(d!)).toBe(true);
    const reps = expectSound(p, d!);
    expect(reps[0].label).toMatch(/^Hang .* \d+ mm lower$/);
    expect(reps[0].distance).toBe(d!.amount);
  });
  it('taller-than-room keeps the repair family outside-room had: hang lower, one piece (ADR-296)', () => {
    const p = { ...run(['wall-cabinet']), room: { ...rect(), height: 2000 } };
    const pm = buildProjectModel(p);
    const d = pm.diagnostics.find((x) => x.code === 'taller-than-room')!;
    expect(mayRepair(d)).toBe(true);
    // A repair that clears the problem makes a build without a taller-than-room diagnostic for that piece.
    const reps = repairsFor(p, pm, d);
    expect(reps.map((r) => r.label)).toEqual([`Hang ${p.items[0].design.name} 170 mm lower`]);
    expect(buildProjectModel(settle(reps[0].project)).diagnostics.map((x) => x.code)).not.toContain(
      'taller-than-room',
    );
    // Two pieces are not a repairable room problem, as before.
    expect(mayRepair({ ...d, itemIds: [...(d.itemIds ?? []), 'x'] })).toBe(false);
  });
  it('a wall unit hung 10 mm into a tall unit below: the amount is 10 mm and it hangs 10 mm higher', () => {
    let p = run(['wardrobe']);
    const tall = placeItem(p.items[0]).bounds;
    const w = makeItem(p, t('wall-cabinet'));
    p = {
      ...p,
      items: [
        ...p.items,
        {
          ...w,
          position: { x: tall.x, y: tall.h - 10, z: 0 },
          placement: { kind: 'wall', height: tall.h - 10 },
        },
      ],
    };
    const pm = buildProjectModel(p);
    const d = pm.diagnostics.find((x) => x.code === 'pieces-overlap')!;
    expect(d.amount).toBe(10);
    expect(mayRepair(d)).toBe(true);
    const reps = expectSound(p, d);
    expect(reps[0].label).toBe(`Hang ${w.design.name} 10 mm higher`);
  });
  it('a piece placed on another slides along it and never leaves it', () => {
    const p = run(['base-door', 'wall-cabinet']);
    const [a, b] = p.items;
    const on = {
      ...p,
      items: [a, { ...b, placement: { kind: 'above' as const, baseId: a.id, gap: 0, offsetX: 0 } }],
    };
    const moved = moveItem(on, b.id, 40, 0)!;
    expect(moved.items[1].placement).toEqual({ kind: 'above', baseId: a.id, gap: 0, offsetX: 40 });
    expect(moveItem(on, b.id, 0, 40)).toBeNull();
  });
  it('pieces with the same name are told apart by their number', () => {
    const p = run(['base-door', 'base-door', 'chest']);
    const n = p.items[0].design.name;
    expect(pieceName(p, p.items[1].id)).toBe(`${n} (piece 2)`);
    expect(pieceName(p, p.items[2].id)).toBe(p.items[2].design.name);
  });
  it('warnings and errors without a repair family get no repairs', () => {
    const p = overlapping(34);
    expect(
      repairsFor(p, buildProjectModel(p), { severity: 'error', code: 'piece-errors', message: '' }),
    ).toEqual([]);
  });
});

describe('applying a repair (ADR-071)', () => {
  it('is one undo step, and undo brings the problem back', () => {
    const s = () => useDesign.getState();
    s().openProject(overlapping(34));
    const d = s().projectModel!.diagnostics.find((x) => x.code === 'pieces-overlap')!;
    const [r] = repairsFor(s().project!, s().projectModel!, d);
    const past = s().projectPast.length;
    s().updateProject(() => r.project);
    expect(s().projectPast.length).toBe(past + 1);
    expect(s().projectModel!.diagnostics.filter((x) => x.code === 'pieces-overlap')).toEqual([]);
    s().undoProject();
    expect(s().projectModel!.diagnostics.some((x) => sameProblem(d, x))).toBe(true);
  });
});

describe('repairs fuzz over layouts (ADR-071)', () => {
  const N = Number(process.env.FUZZ_N ?? 0) > 0 ? Math.min(Number(process.env.FUZZ_N), 600) : 60;
  it(`${N} seeded layouts: every offered repair clears its problem and adds no error`, () => {
    let seed = 71;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) as number;
    const pick = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
    const ids = ['base-door', 'chest', 'wardrobe', 'bookcase', 'sideboard', 'wall-cabinet'];
    let offered = 0;
    for (let n = 0; n < N; n++) {
      let p = newProject('Fuzz');
      const k = 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < k; i++) {
        const it = makeItem(p, t(pick(ids)));
        const rot = pick<QuarterTurn>([0, 0, 90, 180, 270]);
        p = {
          ...p,
          items: [
            ...p.items,
            {
              ...it,
              rotationY: rot,
              position: {
                x: Math.round(rnd() * 2400),
                y: it.position.y,
                z: Math.round(rnd() * 1600),
              },
            },
          ],
        };
      }
      if (rnd() < 0.5) p = { ...p, room: rect(3000, 2600) };
      const pm = buildProjectModel(p);
      for (const d of pm.diagnostics.filter((x) =>
        [
          'pieces-overlap',
          'opening-blocked',
          'outside-room',
          'taller-than-room',
          'compat-depth-match',
          'compat-height-match',
        ].includes(x.code),
      )) {
        expect(d.itemIds?.length).toBeGreaterThan(0);
        expect(d.box).toBeDefined();
        offered += expectSound(p, d).length;
      }
    }
    expect(offered).toBeGreaterThan(0);
  });
});

// ADR-204: match-the-neighbour repairs for the depth and height warnings (ADR-100).
describe('match-the-neighbour repairs (ADR-204)', () => {
  const base = () => fromCatalog('base-doors');
  const cabOf = (p: Project, id: string) => {
    const pr = p.items.find((i) => i.id === id)!.design.product;
    return pr.kind === 'cabinet' ? pr.params : null;
  };
  const sized = (d: Design, k: 'depth' | 'height', v: number): Design => {
    const c = structuredClone(d);
    if (c.product.kind === 'cabinet') c.product.params[k] = v;
    return c;
  };
  /** Two touching base units, the second one changed; with `worktop`, the run's worktop over both. */
  function pair(k: 'depth' | 'height', v: number, worktop = false): Project {
    const w = buildProjectModel(atX([{ d: base(), x: 0 }])).pieces[0].bounds.w;
    const p = atX([
      { d: base(), x: 0 },
      { d: sized(base(), k, v), x: w },
    ]);
    return worktop ? { ...p, runParts: suggestRunParts(p) } : p;
  }
  function atX(pieces: { d: Design; x: number }[]): Project {
    let p = newProject('Match');
    for (const s of pieces) {
      const it = makeItem(p, s.d);
      p = { ...p, items: [...p.items, { ...it, position: { ...it.position, x: s.x, z: 0 } }] };
    }
    return p;
  }
  const warning = (p: Project, code: string) => find(p, code)[0];
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  it('the rules list the repair; both codes are repairable', () => {
    expect(compatRule('depth-match').repairs).toEqual(['match-depth']);
    expect(compatRule('height-match').repairs).toEqual(['match-height']);
    const p = pair('depth', 500);
    expect(mayRepair(warning(p, 'compat-depth-match'))).toBe(true);
  });

  it('a depth warning offers both ways, labelled, smallest change first; each clears it and adds no error', () => {
    const p = pair('depth', 500);
    const [a, b] = p.items;
    const d = warning(p, 'compat-depth-match');
    const reps = expectSound(p, d);
    const [na, nb] = [pieceName(p, a.id), pieceName(p, b.id)];
    expect(reps.map((r) => r.label).sort()).toEqual(
      [`Make ${na} 500 mm deep like ${nb}`, `Make ${nb} 560 mm deep like ${na}`].sort(),
    );
    expect(reps.every((r) => !r.refused && r.distance === 60)).toBe(true);
    const toB = reps.find((r) => r.label.startsWith(`Make ${nb}`))!;
    expect(cabOf(toB.project, b.id)!.depth).toBe(560);
    expect(cabOf(toB.project, a.id)!.depth).toBe(cabOf(p, a.id)!.depth);
  });

  it('a height warning under one worktop offers both ways; applying one clears it', () => {
    const p = pair('height', 800, true);
    const [a, b] = p.items;
    const d = warning(p, 'compat-height-match');
    expect(d).toBeTruthy();
    const reps = expectSound(p, d);
    const [na, nb] = [pieceName(p, a.id), pieceName(p, b.id)];
    expect(reps).toHaveLength(2);
    expect(
      reps.some((r) => new RegExp(`^Make ${esc(nb)} \\d+ mm high like ${esc(na)}$`).test(r.label)),
    ).toBe(true);
    expect(
      reps.some((r) => new RegExp(`^Make ${esc(na)} \\d+ mm high like ${esc(nb)}$`).test(r.label)),
    ).toBe(true);
    const toB = reps.find((r) => r.label.startsWith(`Make ${nb}`))!;
    expect(cabOf(toB.project, b.id)!.height).toBe(cabOf(p, a.id)!.height);
  });

  it('applying one is one undo step; undo brings the warning back', () => {
    const s = () => useDesign.getState();
    s().openProject(pair('depth', 500));
    const d = s().projectModel!.diagnostics.find((x) => x.code === 'compat-depth-match')!;
    const [r] = repairsFor(s().project!, s().projectModel!, d);
    const past = s().projectPast.length;
    s().updateProject(() => r.project);
    expect(s().projectPast.length).toBe(past + 1);
    expect(s().projectModel!.diagnostics.filter((x) => x.code === 'compat-depth-match')).toEqual(
      [],
    );
    s().undoProject();
    expect(s().projectModel!.diagnostics.some((x) => sameProblem(d, x))).toBe(true);
  });

  it('a size-locked piece gets none; with both locked there is no repair', () => {
    const p = pair('depth', 500);
    const [a, b] = p.items;
    const lockB: Project = {
      ...p,
      items: [a, { ...b, sizeLocks: ['depth'] }],
    };
    const reps = repairsFor(lockB, buildProjectModel(lockB), warning(lockB, 'compat-depth-match'));
    expect(reps.map((r) => r.label)).toEqual([
      `Make ${pieceName(p, a.id)} 500 mm deep like ${pieceName(p, b.id)}`,
    ]);
    const both: Project = {
      ...p,
      items: [
        { ...a, sizeLocked: true },
        { ...b, sizeLocked: true },
      ],
    };
    expect(repairsFor(both, buildProjectModel(both), warning(both, 'compat-depth-match'))).toEqual(
      [],
    );
  });

  it('a size bound to a variable is listed refused with the reason, never applied', () => {
    let p = pair('depth', 500);
    const [, b] = p.items;
    p = addVariable(p, 'd', '500').project;
    p = applyBindings(setBinding(p, b.id, 'depth', 'd'));
    const d = warning(p, 'compat-depth-match');
    expect(d).toBeTruthy();
    const reps = repairsFor(p, buildProjectModel(p), d);
    const refused = reps.filter((r) => r.refused);
    expect(refused).toHaveLength(1);
    expect(refused[0].label).toMatch(
      new RegExp(`^Make ${esc(pieceName(p, b.id))} 560 mm deep like`),
    );
    expect(refused[0].refused).toBe(
      'The size follows a project variable; change the variable instead.',
    );
    expect(refused[0].project).toBe(p);
    expect(reps.filter((r) => !r.refused)).toHaveLength(1);
  });

  it('linked copies follow the repaired piece', () => {
    const p0 = pair('depth', 500);
    const [a, b] = p0.items;
    const copy = { ...makeItem(p0, structuredClone(b.design)), linkId: 'L' };
    const p: Project = {
      ...p0,
      items: [a, { ...b, linkId: 'L' }, { ...copy, position: { ...copy.position, x: 2500 } }],
    };
    const d = warning(p, 'compat-depth-match');
    const r = repairsFor(p, buildProjectModel(p), d).find((x) =>
      x.label.startsWith(`Make ${pieceName(p, b.id)}`),
    )!;
    expect(r).toBeTruthy();
    expect(cabOf(r.project, b.id)!.depth).toBe(560);
    expect(cabOf(r.project, copy.id)!.depth).toBe(560);
  });
});

describe('reverse the hinge (G-436)', () => {
  /** A single-door base cabinet hinged on `hinge`, a second one 50 mm into its door box's corner on the hinge side. */
  function blockedOnHinge(hinge: 'left' | 'right'): Project {
    const base = t('base-door');
    if (base.product.kind !== 'cabinet') throw new Error('cabinet expected');
    const design: Design = {
      ...base,
      product: {
        ...base.product,
        params: {
          ...base.product.params,
          interior: { ...base.product.params.interior, front: { kind: 'doors', count: 1, hinge } },
        },
      },
    };
    let p = newProject('Hinge');
    p = { ...p, items: [makeItem(p, design)] };
    const c = placeItem(p.items[0]).clearances[0];
    const other = makeItem(p, t('base-door'));
    const w = placeItem(other).bounds.w;
    const x = hinge === 'right' ? c.box.x + c.box.w - 50 : c.box.x + 50 - w;
    return {
      ...p,
      items: [...p.items, { ...other, position: { x, y: 0, z: c.box.z + c.box.d - 50 } }],
    };
  }
  const hingeOf = (p: Project) => {
    const prod = p.items[0].design.product;
    const f = prod.kind === 'cabinet' ? prod.params.interior.front : null;
    return f?.kind === 'doors' ? f.hinge : undefined;
  };
  for (const hinge of ['left', 'right'] as const)
    it(`a single door hinged ${hinge} and blocked by a neighbour can have its hinge reversed`, () => {
      const p = blockedOnHinge(hinge);
      const d = find(p, 'opening-blocked').find((x) => x.nodeId === p.items[0].id)!;
      expect(d).toBeTruthy();
      expect(mayRepair(d)).toBe(true);
      const reps = expectSound(p, d);
      const r = reps.find((x) => x.label === `Reverse the hinge of ${pieceName(p, p.items[0].id)}`);
      expect(r).toBeTruthy();
      expect(r!.distance).toBe(0);
      expect(reps[0]).toBe(r);
      expect(hingeOf(r!.project)).toBe(hinge === 'left' ? 'right' : 'left');
      // Nothing moves: both pieces stay where they were.
      expect(r!.project.items.map((i) => i.position)).toEqual(p.items.map((i) => i.position));
    });
  it('is not offered when the reversed swing is blocked too', () => {
    const p = facing(200);
    const pm = buildProjectModel(p);
    for (const d of pm.diagnostics.filter((x) => x.code === 'opening-blocked'))
      expect(repairsFor(p, pm, d).some((r) => r.label.startsWith('Reverse the hinge'))).toBe(false);
  });
});
