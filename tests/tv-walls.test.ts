// N476: the four shipped wardrobe walls with a TV (L, C, G, U) — valid project templates of separate pieces, built
// with no error, no overlap, and an open TV area of the default size.
import { describe, expect, it } from 'vitest';
import { TV_OPENING, TV_WALL, tvWallPresets } from '@furniture-builder/core/catalog/tvWalls';
import { buildProjectModel, placedBounds, validateProject } from '@furniture-builder/core/project';
import {
  projectFromTemplate,
  validateProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import type { Box } from '@furniture-builder/core/types';

/** Whether two boxes share volume (touching faces do not count). */
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w &&
  b.x < a.x + a.w &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h &&
  a.z < b.z + b.d &&
  b.z < a.z + a.d;

describe('wardrobe walls with a TV (N476)', () => {
  const presets = tvWallPresets();

  it('ships the four shapes by name, each a valid project template of several pieces', () => {
    expect(presets.map((p) => p.name)).toEqual([
      'L-shape wardrobe with TV',
      'C-shape wardrobe with TV',
      'G-shape wardrobe with TV',
      'U-shape wardrobe with TV',
    ]);
    expect(presets.map((p) => p.template.items.length)).toEqual([2, 3, 4, 3]);
    for (const pr of presets) expect(validateProjectTemplate(pr.template), pr.name).toEqual([]);
  });

  it('each one becomes a project with no error diagnostic and no overlapping pieces', () => {
    for (const pr of presets) {
      const p = projectFromTemplate(pr.template);
      expect(validateProject(p), pr.name).toEqual([]);
      const pm = buildProjectModel(p);
      expect(
        pm.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message),
        pr.name,
      ).toEqual([]);
      expect(pm.diagnostics.filter((d) => d.code === 'pieces-overlap')).toEqual([]);
      const boxes = p.items.map((i) => placedBounds(i));
      boxes.forEach((a, i) =>
        boxes.slice(i + 1).forEach((b) => expect(overlap(a, b), pr.name).toBe(false)),
      );
    }
  });

  it('the pieces fill the 3000 × 2400 × 550 wall and leave the 1500 × 900 TV area open', () => {
    for (const pr of presets) {
      const items = projectFromTemplate(pr.template).items;
      const boxes = items.map((i) => placedBounds(i));
      // Carcass depth: the bounds also hold the overlay fronts.
      for (const i of items)
        expect(i.design.product.kind === 'cabinet' && i.design.product.params.depth, pr.name).toBe(
          TV_WALL.depth,
        );
      expect(Math.min(...boxes.map((b) => b.x)), pr.name).toBe(0);
      expect(Math.max(...boxes.map((b) => b.x + b.w)), pr.name).toBe(TV_WALL.width);
      expect(Math.max(...boxes.map((b) => b.y + b.h)), pr.name).toBe(TV_WALL.height);
      expect(pr.opening.width).toBe(TV_OPENING.width);
      expect(pr.opening.height).toBe(TV_OPENING.height);
      const tv: Box = {
        x: pr.opening.x,
        y: pr.opening.y,
        z: 0,
        w: pr.opening.width,
        h: pr.opening.height,
        d: TV_WALL.depth,
      };
      for (const b of boxes) expect(overlap(tv, b), pr.name).toBe(false);
      // A piece stands right under the TV area; C and G also have one right over it.
      expect(boxes.some((b) => b.y + b.h === tv.y && b.x <= tv.x && b.x + b.w >= tv.x + tv.w)).toBe(
        true,
      );
      if (pr.shape === 'C' || pr.shape === 'G')
        expect(boxes.some((b) => b.y === tv.y + tv.h && b.x <= tv.x)).toBe(true);
    }
  });

  it('the shapes differ: U has two towers, G has the return beside the TV area', () => {
    const full = (shape: string) =>
      projectFromTemplate(presets.find((p) => p.shape === shape)!.template)
        .items.map((i) => placedBounds(i))
        .filter((b) => b.h === TV_WALL.height).length;
    expect([full('L'), full('C'), full('G'), full('U')]).toEqual([1, 1, 1, 2]);
    const g = presets.find((p) => p.shape === 'G')!;
    const boxes = projectFromTemplate(g.template).items.map((i) => placedBounds(i));
    expect(
      boxes.some(
        (b) =>
          b.x === g.opening.x + g.opening.width && b.y + b.h === g.opening.y + g.opening.height,
      ),
    ).toBe(true);
  });
});
