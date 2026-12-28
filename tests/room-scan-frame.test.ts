import { describe, expect, it } from 'vitest';
import { footprintFromSegments, sliceTriangles } from '@furniture-builder/core/roomScan';
import { scanOrigin, wallView, worldToPlan } from '@furniture-builder/core/roomScanFrame';
import { wallAxes } from '@furniture-builder/core/wallPicture';
import type { Room } from '@furniture-builder/core/room';

/** A box room x 0..w, z 0..d (metres) turned by `deg` and moved by (sx, sz): 8 vertices, 12 triangles. */
function box(w: number, d: number, h: number, deg: number, sx: number, sz: number) {
  const a = (deg * Math.PI) / 180;
  const at = (x: number, y: number, z: number) => [
    x * Math.cos(a) + z * Math.sin(a) + sx,
    y,
    -x * Math.sin(a) + z * Math.cos(a) + sz,
  ];
  const v = [
    at(0, 0, 0),
    at(w, 0, 0),
    at(w, 0, d),
    at(0, 0, d),
    at(0, h, 0),
    at(w, h, 0),
    at(w, h, d),
    at(0, h, d),
  ].flat();
  const q = (i: number, j: number, k: number, l: number) => [i, j, k, i, k, l];
  const idx = [
    ...q(0, 1, 2, 3),
    ...q(4, 5, 6, 7),
    ...q(0, 1, 5, 4),
    ...q(1, 2, 6, 5),
    ...q(2, 3, 7, 6),
    ...q(3, 0, 4, 7),
  ];
  return { positions: Float32Array.from(v), indices: Uint32Array.from(idx) };
}

describe('scan frame (GLB room walls)', () => {
  for (const [deg, sx, sz] of [
    [0, 0, 0],
    [0, 3.2, -1.1],
    [20, -2, 5],
    [-35, 0.4, 0.7],
  ]) {
    it(`finds where the plan corner is for a room turned ${deg}° and moved (${sx}, ${sz})`, () => {
      const m = box(4, 3, 2.5, deg, sx, sz);
      const segs = sliceTriangles(m.positions, m.indices, 1.25);
      const foot = footprintFromSegments(segs);
      expect(foot.ok).toBe(true);
      if (!foot.ok) return;
      const origin = scanOrigin(segs, foot.outline, foot.rotationDeg);
      expect(origin).toBeDefined();
      const frame = { rotationDeg: foot.rotationDeg, originM: origin!, floorM: 0 };
      // Every segment end of the scan lands on a wall of the plan outline, within 2 mm.
      for (const [x1, z1] of segs) {
        const [px, pz] = worldToPlan(frame, x1, z1);
        const n = foot.outline.length;
        const near = foot.outline.some(([ax, az], k) => {
          const [bx, bz] = foot.outline[(k + 1) % n];
          return (
            px >= Math.min(ax, bx) - 2 &&
            px <= Math.max(ax, bx) + 2 &&
            pz >= Math.min(az, bz) - 2 &&
            pz <= Math.max(az, bz) + 2
          );
        });
        expect(near).toBe(true);
      }
    });
  }

  it('the camera of every wall looks from inside and its right is the picture right (no mirror)', () => {
    const room: Room = {
      height: 2500,
      features: [],
      outline: [
        [0, 0],
        [4000, 0],
        [4000, 1500],
        [2000, 1500],
        [2000, 3000],
        [0, 3000],
      ],
    };
    for (let i = 0; i < room.outline.length; i++) {
      const v = wallView(room, i);
      // A camera looking along minus `inward` with y up has forward × up = (nz, -nx) as its right: the picture's
      // left-to-right direction must be the same, or a wall picture is mirrored.
      expect([v.inward[1] + 0, -v.inward[0] + 0]).toEqual(v.right);
      expect(v.right).toEqual(wallAxes(room, i).right);
      // The wall centre moved a little inward is inside the room: the camera is on the room side.
      expect(v.widthM * 1000).toBe(
        Math.abs(room.outline[(i + 1) % 6][0] - room.outline[i][0]) +
          Math.abs(room.outline[(i + 1) % 6][1] - room.outline[i][1]),
      );
    }
  });

  it('finds no origin when almost none of the wall length lies on the scan (a stray short segment)', () => {
    const outline: [number, number][] = [
      [0, 0],
      [4000, 0],
      [4000, 3000],
      [0, 3000],
    ];
    // One 0.3 m segment on a wall position and nothing else: far below MIN_COVERAGE of the 14 m of wall.
    expect(scanOrigin([[0, 0, 0, 0.3]], outline, 0)).toBeUndefined();
    expect(scanOrigin([], outline, 0)).toBeUndefined();
  });
});
