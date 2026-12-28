// The board geometry of the 3D view (ADR-040, ADR-205, ADR-209): the extruded outlines and worktop edges stand where the
// panel's box says, in metres. Display only, so the checks are on the shapes' extents and faces.
import {
  Box3,
  type BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import type { Panel } from '@furniture-builder/core/types';
import { followUpGeometry, profileGeometry } from '../src/viewer/sceneGeometry';

const panel = (more: Partial<Panel>): Panel =>
  ({
    id: 'p',
    nodeId: 'n',
    role: 'worktop',
    materialId: 'pal18',
    thicknessAxis: 'y',
    box: { x: 100, y: 800, z: 0, w: 1000, h: 40, d: 600 },
    ...more,
  }) as Panel;

const bounds = (g: BufferGeometry) => {
  const b = new Box3().setFromBufferAttribute(g.getAttribute('position') as never);
  const mm = (v: Vector3) => v.toArray().map((x) => Math.round(x * 1000) + 0);
  return { min: mm(b.min), max: mm(b.max) };
};
/** The volume of a closed triangle mesh, in mm³. */
function volume(g: BufferGeometry) {
  const flat = g.index ? g.toNonIndexed() : g;
  const p = flat.getAttribute('position');
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let v = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    v += a.dot(b.cross(c)) / 6;
  }
  return Math.abs(v) * 1e9;
}

const square: [number, number][] = [
  [0, 0],
  [1000, 0],
  [1000, 600],
  [0, 600],
];

describe('profileGeometry', () => {
  it('extrudes the outline through the thickness at the board’s place, holes cut out', () => {
    // A back board: thickness along z, outline in x and y.
    const back = (holes?: [number, number][][]) =>
      panel({
        thicknessAxis: 'z',
        box: { x: 100, y: 200, z: 500, w: 1000, h: 600, d: 3 },
        shape: { kind: 'profile', points: square, holes } as never,
      });
    const solid = profileGeometry(back());
    expect(bounds(solid)).toEqual({ min: [100, 200, 500], max: [1100, 800, 503] });
    const holed = profileGeometry(
      back([
        [
          [100, 100],
          [300, 100],
          [300, 200],
          [100, 200],
        ],
      ]),
    );
    expect(volume(solid) - volume(holed)).toBeCloseTo(200 * 100 * 3, -2);
  });

  it('is kept per panel and refuses a plain board', () => {
    const p = panel({ shape: { kind: 'profile', points: square } as never });
    expect(profileGeometry(p)).toBe(profileGeometry(p));
    expect(() => profileGeometry(panel({}))).toThrow('not a profile');
  });
});

describe('followUpGeometry (ADR-209)', () => {
  it('is null for a plain board', () => {
    const p = panel({});
    expect(followUpGeometry(p)).toBeNull();
    expect(followUpGeometry(p)).toBeNull();
  });

  it('extrudes a moulding’s section along its length', () => {
    const p = panel({
      box: { x: 100, y: 2000, z: 300, w: 1000, h: 60, d: 40 },
      section: [
        [0, 0],
        [40, 0],
        [0, 60],
      ],
    });
    const g = followUpGeometry(p)!;
    expect(bounds(g)).toEqual({ min: [100, 2000, 300], max: [1100, 2060, 340] });
    expect(volume(g)).toBeCloseTo((40 * 60 * 1000) / 2, -3);
    expect(followUpGeometry(p)).toBe(g);
  });

  /** The height (mm) of the top surface at a plan point, from a ray cast straight down. */
  const top = (g: BufferGeometry, x: number, z: number) => {
    const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
    const ray = new Raycaster(new Vector3(x / 1000, 2, z / 1000), new Vector3(0, -1, 0));
    return ray.intersectObject(mesh)[0].point.y * 1000;
  };
  /** A plan point `back` mm behind the front edge of the face, in the middle of its run. */
  const behind: Record<string, (back: number) => [number, number]> = {
    '+z': (back: number) => [613, 600 - back],
    '-z': (back: number) => [613, back],
    '+x': (back: number) => [1100 - back, 317],
    '-x': (back: number) => [100 + back, 317],
  };

  it.each(['+z', '-z', '+x', '-x'] as const)(
    'bevels or rounds the %s edge of a worktop inside its box, the rest stays flat',
    (face) => {
      const made = (kind: 'rounded' | 'bevel') =>
        followUpGeometry(panel({ edgeProfile: { kind, size: 10, face } as never }))!;
      for (const g of [made('rounded'), made('bevel')]) {
        expect(bounds(g)).toEqual({ min: [100, 800, 0], max: [1100, 840, 600] });
        expect(top(g, ...behind[face](15))).toBeCloseTo(840, 0);
      }
      // 1 mm behind the front of a 10 mm edge: the bevel has risen 1 mm, the quarter round √19.
      expect(top(made('bevel'), ...behind[face](1))).toBeCloseTo(831, 0);
      expect(top(made('rounded'), ...behind[face](1))).toBeCloseTo(830 + Math.sqrt(19), 0);
    },
  );

  it('keeps a cut-out of the worktop', () => {
    const hole: [number, number][] = [
      [200, 100],
      [600, 100],
      [600, 500],
      [200, 500],
    ];
    const g = followUpGeometry(
      panel({
        edgeProfile: { kind: 'bevel', size: 10, face: '+z' } as never,
        shape: { kind: 'profile', points: square, holes: [hole] } as never,
      }),
    )!;
    const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
    const hits = (x: number, z: number) =>
      new Raycaster(new Vector3(x / 1000, 2, z / 1000), new Vector3(0, -1, 0)).intersectObject(mesh)
        .length;
    // Plan points are the board's corner plus the outline's own.
    expect(hits(100 + 413, 317)).toBe(0);
    expect(hits(100 + 813, 317)).toBeGreaterThan(0);
  });
});
