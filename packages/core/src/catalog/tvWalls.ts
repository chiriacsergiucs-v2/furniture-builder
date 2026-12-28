/**
 * Wardrobe walls with a TV (N-row in the backlog): four shipped project templates (ADR-060) for one bedroom wall,
 * each made of separate pieces (wardrobe towers, a low TV unit, a wall-hung bridge) that draw a letter in the front
 * view around an open TV area: L, C, G and U. Built at runtime like the room presets (ADR-210) and listed under
 * Catalog › Highlights (ADR-298); one becomes a project through `projectFromTemplate`. No room is kept: the pieces
 * stand side by side, backs in one plane. Pure: every piece is a cabinet from the catalog builders (ADR-007).
 *
 * Sizes are defaults the user may change after insert (user 2026-12-06): the wall is 3000 × 2400 × 550 and the TV
 * area 1500 × 900. How a hung piece is fixed to the wall is not specified here (ADR-010).
 */
import { makeItem } from '../projectPlace';
import { newProject, type Project } from '../projectDoc';
import { templateFromProject, type ProjectTemplate } from '../projectTemplate';
import type { Design, Mm } from '../types';
import { cab, door, drawers, empty, even, hanging, shelves, splitX } from './helpers';

/** The whole composition, in the front view. */
export const TV_WALL = { width: 3000, height: 2400, depth: 550 } as const;
/** The open area for the TV: over the low unit, under the bridge where there is one. */
export const TV_OPENING = { width: 1500, height: 900 } as const;
/** The low TV unit's height, plinth included. */
const BASE_HEIGHT = 450;
/** The bridge fills what is left over the TV area. */
const BRIDGE_HEIGHT = TV_WALL.height - BASE_HEIGHT - TV_OPENING.height;
/** The G's return: a short open column hung under the end of the bridge. */
const RETURN = { width: 300, height: 450 } as const;

type TvWallShape = 'L' | 'C' | 'G' | 'U';

export interface TvWallPreset {
  id: string;
  shape: TvWallShape;
  name: string;
  /** What it is made of, for the tile. */
  summary: string;
  template: ProjectTemplate;
  /** The TV area in the template's own coordinates (x along the wall from its left end, y from the floor). */
  opening: { x: Mm; y: Mm; width: Mm; height: Mm };
}

const HUNG = { plinthHeight: 0, back: 'inset', backInset: 18, mount: 'wall' } as const;

/** A full-height wardrobe tower: one hanging section up to 750 wide, else hanging beside shelves. */
function tower(width: Mm): Design {
  const over = { width, height: TV_WALL.height, depth: TV_WALL.depth, plinthHeight: 80 };
  return width <= 750
    ? cab('Wardrobe tower', over, hanging(door(2)))
    : cab(
        'Wardrobe tower',
        over,
        splitX(even(2), [
          hanging(door(width > 1200 ? 2 : 1)),
          shelves(5, door(width > 1200 ? 2 : 1)),
        ]),
      );
}

/** The low TV unit: drawers either side of an open niche for devices. */
const base = (width: Mm): Design =>
  cab(
    'TV unit',
    { width, height: BASE_HEIGHT, depth: TV_WALL.depth, plinthHeight: 60 },
    splitX(even(3), [drawers(2), empty(), drawers(2)]),
  );

/** The bridge over the TV area: wall-hung top boxes behind doors. */
const bridge = (width: Mm): Design =>
  cab(
    'Bridge over the TV',
    {
      ...HUNG,
      width,
      height: BRIDGE_HEIGHT,
      depth: TV_WALL.depth,
      mountHeight: BASE_HEIGHT + TV_OPENING.height,
    },
    splitX(even(3), [shelves(2, door(1)), shelves(2, door(1)), shelves(2, door(1))]),
  );

/** The G's return: an open shelf column hung under the bridge's free end. */
const returnColumn = (): Design =>
  cab(
    'Open shelf column',
    {
      ...HUNG,
      width: RETURN.width,
      height: RETURN.height,
      depth: TV_WALL.depth,
      mountHeight: BASE_HEIGHT + TV_OPENING.height - RETURN.height,
    },
    shelves(1),
  );

/** `d` in `p`, its left end `x` mm along the wall; hung pieces keep their mount height. */
function put(p: Project, x: Mm, d: Design): void {
  const made = makeItem(p, d);
  p.items.push({ ...made, position: { ...made.position, x, z: 0 } });
}

const NAME: Record<TvWallShape, string> = {
  L: 'L-shape wardrobe with TV',
  C: 'C-shape wardrobe with TV',
  G: 'G-shape wardrobe with TV',
  U: 'U-shape wardrobe with TV',
};

function build(shape: TvWallShape): { project: Project; x: Mm } {
  const p = newProject(NAME[shape]);
  const W = TV_WALL.width;
  const open = TV_OPENING.width;
  if (shape === 'U') {
    // Two towers, the TV unit between them.
    const side = (W - open) / 2;
    put(p, 0, tower(side));
    put(p, side, base(open));
    put(p, side + open, tower(side));
    return { project: p, x: side };
  }
  if (shape === 'G') {
    // The C with a return: the bridge and the TV unit run on past the TV area, the return hangs at their end.
    const stem = W - open - RETURN.width;
    put(p, 0, tower(stem));
    put(p, stem, base(open + RETURN.width));
    put(p, stem, bridge(open + RETURN.width));
    put(p, stem + open, returnColumn());
    return { project: p, x: stem };
  }
  // L: a tower and the TV unit. C: the same under a bridge.
  const stem = W - open;
  put(p, 0, tower(stem));
  put(p, stem, base(open));
  if (shape === 'C') put(p, stem, bridge(open));
  return { project: p, x: stem };
}

const SUMMARY: Record<TvWallShape, string> = {
  L: 'A wardrobe tower and a low TV unit',
  C: 'A wardrobe tower, a low TV unit and a bridge over the TV',
  G: 'A wardrobe tower, a low TV unit, a bridge over the TV and a short open column',
  U: 'Two wardrobe towers and a low TV unit between them',
};

/** The four shipped wardrobe walls with a TV, as project templates. */
export function tvWallPresets(): TvWallPreset[] {
  return (['L', 'C', 'G', 'U'] as const).map((shape) => {
    const { project, x } = build(shape);
    return {
      id: `tv-wall-${shape.toLowerCase()}`,
      shape,
      name: project.name,
      summary: SUMMARY[shape],
      template: templateFromProject(project, project.name),
      opening: { x, y: BASE_HEIGHT, width: TV_OPENING.width, height: TV_OPENING.height },
    };
  });
}
