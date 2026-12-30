import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { buildModel, hasErrors } from '@furniture-builder/core/build';
import { localClearances } from '@furniture-builder/core/clearance';
import { withCommonBand } from '@furniture-builder/core/common';
import { insertVariant } from '@furniture-builder/core/catalog';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { cutlist } from '@furniture-builder/core/cutlist';
import {
  cabinet,
  cornerDefaults,
  templates,
  upgradeDesign,
  validateDesign,
  wrap,
} from '@furniture-builder/core/design';
import {
  buildProjectModel,
  makeItem,
  newProject,
  placeItem,
  projectCutlist,
  validateProject,
  type Project,
  type QuarterTurn,
} from '@furniture-builder/core/project';
import { yawPoint } from '@furniture-builder/core/geometry';
import { shapeNote } from '@furniture-builder/core/shape';
import { profileTemplates } from '@furniture-builder/core/template';
import type { CabinetParams, Design, Panel } from '@furniture-builder/core/types';

// G-722, G-723, G-612, G-621 (ADR-327, ADR-328, ADR-330, ADR-331).
const cab = (over: Partial<CabinetParams>) =>
  cabinet('T', { width: 600, height: 720, depth: 500, ...over }, { id: 'in', kind: 'empty' });
const backOf = (d: Design) => buildModel(d).panels.find((p) => p.role === 'back')!;

describe('back cut larger than the carcass (ADR-327)', () => {
  it('adds the oversize to the cut size, not to the drawn back', () => {
    const plain = backOf(cab({}));
    const more = backOf(cab({ backOversize: 2 }));
    expect(more.box).toEqual(plain.box);
    expect(more.oversize).toBe(2);
    const size = (over: Partial<CabinetParams>) => {
      const d = cab(over);
      const m = buildModel(d);
      const [row] = cutlist(
        { ...m, panels: m.panels.filter((p) => p.role === 'back') },
        d.materials,
      );
      return [row.length, row.width];
    };
    expect(size({ backOversize: 2 })).toEqual(size({}).map((v) => v + 2));
  });

  it('refuses a value over the document bound', () => {
    expect(validateDesign(cab({ backOversize: 21 })).length).toBeGreaterThan(0);
  });
});

describe('a unit anchored to a wall cover (ADR-328)', () => {
  const m = buildModel(cab({ mount: 'wall-fixed', mountHeight: 1400 }));

  it('has one fixing line and no rail, brackets or plinth', () => {
    const kinds = m.hardware.map((h) => h.kind);
    expect(kinds.filter((k) => k === 'wall-cover-fixing')).toHaveLength(1);
    expect(kinds.filter((k) => /rail|bracket|anti-tip/.test(k))).toEqual([]);
    expect(m.panels.filter((p) => p.role === 'plinth')).toEqual([]);
  });

  it('is not reported as not hung', () => {
    expect(m.diagnostics.map((x) => x.code)).not.toContain('placement-not-hung');
  });
});

describe('drawers under a bed (ADR-331)', () => {
  const bed = catalogFamilies.find((f) => f.id === 'bed')!;
  const d = insertVariant(
    bed,
    bed.variants.find((v) => v.id === 'bed-drawers')!,
  )!;

  it('can be made, with two drawers numbered alike in labels and fields', () => {
    expect(validateDesign(d)).toEqual([]);
    const m = buildModel(d);
    expect(m.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
    const fronts = m.panels.filter((p) => p.role === 'drawer-front');
    expect(fronts.map((p) => p.drawer).sort()).toEqual([1, 2]);
    for (const p of m.panels.filter((q) => q.drawer !== undefined))
      expect(p.label.startsWith(`Drawer ${p.drawer}`)).toBe(true);
  });

  it('needs schemaVersion 21', () => {
    expect(validateDesign({ ...d, schemaVersion: 20 }).join()).toMatch(/schemaVersion 21/);
  });
});

/** A design saved by an older app: the same content under an older schemaVersion. */
const loadsUnchanged = (d: Design, schemaVersion: number) => {
  const old = { ...d, schemaVersion } as Design;
  expect(validateDesign(old)).toEqual([]);
  expect(upgradeDesign(old).product).toEqual(d.product);
};

describe('back oversize: diagnostics and old files (ADR-327)', () => {
  it('raises no diagnostic of its own', () => {
    expect(buildModel(cab({ backOversize: 2 })).diagnostics).toEqual(
      buildModel(cab({})).diagnostics,
    );
  });

  it.each([-1, 21])('reports %i as an error', (backOversize) => {
    const d = cab({ backOversize });
    expect(validateDesign(d).length).toBeGreaterThan(0);
    const found = buildModel(d).diagnostics.find((x) => x.code === 'back-oversize');
    expect(found?.severity).toBe('error');
  });

  it('a version 19 design loads unchanged', () => {
    loadsUnchanged(cab({}), 19);
  });
});

describe('wall-fixed: in a project and old files (ADR-328)', () => {
  const codesOffFloor = (over: Partial<CabinetParams>) => {
    let p = newProject('Off the floor');
    p = { ...p, items: [makeItem(p, cab(over))] };
    p.items[0] = { ...p.items[0], placement: { kind: 'wall', height: 1400 } };
    return buildProjectModel(p).diagnostics.map((d) => d.code);
  };

  it('gives no placement-not-hung warning off the floor, where a floor unit does', () => {
    expect(codesOffFloor({})).toContain('placement-not-hung');
    expect(codesOffFloor({ mount: 'wall-fixed', mountHeight: 1400 })).not.toContain(
      'placement-not-hung',
    );
  });

  it('a version 19 design loads unchanged', () => {
    loadsUnchanged(cab({}), 19);
  });
});

describe('a common top with its own band (ADR-329)', () => {
  const band = { kind: 'abs' as const, thickness: 20, width: 22 };
  const pair = (): Project => {
    let p = newProject('Common');
    const unit = () => templates.find((x) => x.id === 'base-door')!.create();
    p = { ...p, items: [makeItem(p, unit())] };
    p = { ...p, items: [...p.items, makeItem(p, unit())] };
    return { ...p, common: [{ id: 'c1', kind: 'top', itemIds: p.items.map((i) => i.id) }] };
  };
  const cut = (p: Project) => projectCutlist(p);
  const top = (p: Project) => buildProjectModel(p).model.panels.find((x) => x.id === 'common:c1')!;

  it('changes the cut list of that panel only, and clearing it gives the board band back', () => {
    const plain = pair();
    const banded = withCommonBand(plain, 'c1', band);
    expect(top(banded).band).toEqual(band);
    expect(buildProjectModel(banded).model.panels.filter((x) => x.band)).toHaveLength(1);
    const others = (p: Project) => cut(p).filter((r) => !r.labels.includes('Common top'));
    expect(others(banded)).toEqual(others(plain));
    expect(cut(banded)).not.toEqual(cut(plain));
    const cleared = withCommonBand(banded, 'c1');
    expect(cleared.common).toEqual(plain.common);
    expect(cut(cleared)).toEqual(cut(plain));
  });

  it('saves and loads, and a version 25 project without it loads', () => {
    const banded = withCommonBand(pair(), 'c1', band);
    const loaded = JSON.parse(JSON.stringify(banded)) as Project;
    expect(validateProject(loaded)).toEqual([]);
    expect(loaded.common).toEqual(banded.common);
    const old = { ...pair(), schemaVersion: 25 } as unknown as Project;
    expect(validateProject(old)).toEqual([]);
    expect(validateProject({ ...banded, schemaVersion: 25 }).join()).toMatch(/schema/i);
  });
});

/** The single-door base unit, with a bar handle that stands `depth` mm out, or no depth entered. */
function handled(depth?: number): Design {
  const d = templates.find((x) => x.id === 'base-door')!.create();
  if (d.product.kind !== 'cabinet') throw new Error('cabinet expected');
  const interior = d.product.params.interior;
  return {
    ...d,
    product: {
      ...d.product,
      params: {
        ...d.product.params,
        interior: {
          ...interior,
          front: { kind: 'doors', count: 1, hinge: 'left' },
          handle: { kind: 'bar', holeSpacing: 128, ...(depth ? { depth } : {}) },
        },
      },
    },
  };
}
const openingWarnings = (p: Project) =>
  buildProjectModel(p).diagnostics.filter(
    (d) => d.code === 'opening-blocked' && d.nodeId === p.items[0].id,
  );

describe('handle depth in the door swing (ADR-330)', () => {
  const [plain] = localClearances(buildModel(handled()));
  const [deep] = localClearances(buildModel(handled(400)));

  it('without a depth the swing is the door width', () => {
    expect(plain.need).toBe(plain.box.w);
    expect(plain.arc?.r2).toBe(plain.box.w ** 2);
    expect(deep.arc!.r2).toBeGreaterThan(plain.arc!.r2);
  });

  it('warns about a neighbour only the handle reaches', () => {
    // A second unit whose back is between the two swing radii, in front of the door's free edge.
    const gap = Math.floor((Math.sqrt(plain.arc!.r2) + Math.sqrt(deep.arc!.r2)) / 2);
    const facing = (depth?: number): Project => {
      let p = newProject('Handle');
      p = { ...p, items: [makeItem(p, handled(depth))] };
      const c = placeItem(p.items[0]).clearances[0];
      const other = makeItem(p, handled());
      return {
        ...p,
        items: [
          ...p.items,
          { ...other, position: { x: c.arc!.pivot[0], y: 0, z: c.arc!.pivot[1] + gap } },
        ],
      };
    };
    expect(openingWarnings(facing())).toEqual([]);
    expect(openingWarnings(facing(400))).toHaveLength(1);
  });

  it('warns about a wall only the handle reaches', () => {
    const gap = Math.floor((Math.sqrt(plain.arc!.r2) + Math.sqrt(deep.arc!.r2)) / 2);
    const walled = (depth?: number): Project => {
      let p = newProject('Wall');
      p = { ...p, items: [makeItem(p, handled(depth))] };
      const front = placeItem(p.items[0]).clearances[0].arc!.pivot[1] + gap;
      return {
        ...p,
        room: {
          height: 2600,
          features: [],
          outline: [
            [-1000, 0],
            [3000, 0],
            [3000, front],
            [-1000, front],
          ],
        },
      };
    };
    expect(openingWarnings(walled())).toEqual([]);
    expect(openingWarnings(walled(400))).toHaveLength(1);
  });

  it('a version 20 design loads unchanged', () => {
    loadsUnchanged(handled(), 20);
  });
});

describe('the diagonal corner door swings (ADR-330)', () => {
  const corner = () => {
    const params = cornerDefaults('diagonal');
    return wrap('C', {
      kind: 'corner',
      id: 'C',
      params: { ...params, interior: { ...params.interior, front: { kind: 'doors', count: 1 } } },
    });
  };

  it.each<[string, QuarterTurn, number]>([
    ['straight', 0, 0],
    ['turned', 90, 0],
    ['angled', 0, 10],
  ])('%s: warns for a unit inside the swing, not far from it', (_name, rotationY, angle) => {
    let p = newProject('Diagonal');
    p = {
      ...p,
      items: [{ ...makeItem(p, corner()), position: { x: 0, y: 0, z: 0 }, rotationY, angle }],
    };
    const [c] = placeItem(p.items[0]).clearances;
    expect(c.arc).toBeTruthy();
    const yaw = c.box.yaw!;
    expect(yaw).toBeTruthy();
    // The middle of the swing box, turned as the door is.
    const [x, z] = yawPoint(yaw, c.box.x + c.box.w / 2, c.box.z + c.box.d / 2);
    const small = cab({ width: 200, depth: 200 });
    const withAt = (x: number, z: number): Project => ({
      ...p,
      items: [
        ...p.items,
        {
          ...makeItem(p, small),
          position: { x: Math.round(x) - 100, y: 0, z: Math.round(z) - 100 },
        },
      ],
    });
    expect(openingWarnings(withAt(x, z)).length).toBeGreaterThan(0);
    expect(openingWarnings(withAt(x + 4000, z + 4000))).toEqual([]);
  });
});

describe('drawers in a frame: limits, clearance and old files (ADR-331)', () => {
  const bed = catalogFamilies.find((f) => f.id === 'bed')!;
  const variant = (id: string) =>
    insertVariant(
      bed,
      bed.variants.find((v) => v.id === id)!,
    )!;
  const under = (patch: { height?: number; depth?: number; side?: 'left' }) => {
    const d = variant('bed-drawers');
    if (d.product.kind !== 'frame') throw new Error('frame expected');
    const params = d.product.params;
    return {
      ...d,
      product: { ...d.product, params: { ...params, under: { ...params.under!, ...patch } } },
    } as Design;
  };

  it.each([{ height: 800 }, { depth: 2000 }])('%o does not fit: an error', (patch) => {
    const m = buildModel(under(patch));
    expect(m.diagnostics.find((x) => x.code === 'under-drawers')?.severity).toBe('error');
    expect(hasErrors(m)).toBe(true);
  });

  it.each([
    [undefined, 1],
    ['left' as const, -1],
  ])('side %s: the drawers need room towards that side', (side, sign) => {
    const found = localClearances(buildModel(under({ side })));
    expect(found).toHaveLength(2);
    for (const c of found) {
      expect(c.facing).toEqual({ axis: 'x', sign });
      expect(c.box.w).toBe(c.need);
    }
  });

  it('a version 20 bed loads unchanged', () => {
    loadsUnchanged(variant('bed-platform'), 20);
  });
});

describe('a shaped back cut larger (G-777)', () => {
  // 600 × 700 blank with a notch open to the right and top edges and a hole inside.
  const shaped: Panel = {
    id: 'p',
    nodeId: 'n',
    role: 'back',
    label: 'Back',
    materialId: 'm',
    box: { x: 0, y: 0, z: 0, w: 600, h: 700, d: 3 },
    thicknessAxis: 'z',
    grainAxis: 'y',
    banded: [],
    oversize: 2,
    shape: {
      kind: 'profile',
      points: [
        [0, 0],
        [600, 0],
        [600, 600],
        [450, 600],
        [450, 700],
        [0, 700],
      ],
      holes: [
        [
          [100, 100],
          [200, 100],
          [200, 160],
          [100, 160],
        ],
      ],
      cutouts: [
        { u: 450, v: 600, w: 150, h: 100 },
        { u: 100, v: 100, w: 100, h: 60 },
      ],
    },
  };

  it('grows the template on the far edges and leaves the hole where it is', () => {
    const [tpl] = profileTemplates([shaped]);
    expect([tpl.w, tpl.h]).toEqual([602, 702]);
    // On paper y runs down from the top of the grown blank.
    expect(tpl.points).toEqual([
      [0, 702],
      [602, 702],
      [602, 102],
      [450, 102],
      [450, 0],
      [0, 0],
    ]);
    expect(tpl.holes).toEqual([
      [
        [100, 602],
        [200, 602],
        [200, 542],
        [100, 542],
      ],
    ]);
  });

  it('states the edge notch at the size the template draws, and the hole unchanged', () => {
    const [tpl] = profileTemplates([shaped]);
    const notch = { w: tpl.w - tpl.points[3][0], h: tpl.points[3][1] };
    expect(notch).toEqual({ w: 152, h: 102 });
    expect(shapeNote(shaped)).toContain(`cut-out ${notch.w} × ${notch.h} mm at 450/600 mm`);
    expect(shapeNote(shaped)).toContain('cut-out 100 × 60 mm at 100/100 mm');
  });
});

const ring = vi.hoisted(() => ({ state: {} as unknown }));
vi.mock('../src/store/designStore', () => ({
  useDesign: (pick: (s: unknown) => unknown) => pick(ring.state),
}));
vi.mock('@react-three/fiber', () => ({
  useThree: (pick: (s: unknown) => unknown) => pick({ camera: {}, gl: {}, get: () => ({}) }),
}));
vi.mock('@react-three/drei', () => ({ Html: () => null }));

describe('which pieces get a turn ring (ADR-332)', () => {
  const draw = async (
    item: { locked?: true; turnLocked?: true },
    groups?: { itemIds: string[] }[],
  ) => {
    let p = newProject('Ring');
    p = { ...p, items: [makeItem(p, cab({}))] };
    p.items[0] = { ...p.items[0], ...item };
    const id = p.items[0].id;
    ring.state = {
      projectModel: buildProjectModel(p),
      selectedItemIds: [id],
      project: { ...p, groups: groups?.map((g) => ({ ...g, itemIds: [id, ...g.itemIds] })) },
    };
    const { TurnRing } = await import('../src/viewer/turnRing');
    return renderToStaticMarkup(createElement(TurnRing, { id }));
  };

  it('a free piece has one; a locked, turn-locked or grouped piece has none', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await draw({})).toContain('torusGeometry');
    expect(await draw({ locked: true })).toBe('');
    expect(await draw({ turnLocked: true })).toBe('');
    expect(await draw({}, [{ itemIds: ['other'] }])).toBe('');
    error.mockRestore();
  });
});
