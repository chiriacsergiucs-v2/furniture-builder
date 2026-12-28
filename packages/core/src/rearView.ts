import { mirrorParts } from './corner';
import { hasRearInfill } from './infill';
import type { FurnitureModel, Mm, Panel, Product } from './types';

/**
 * The rear elevation (ADR-294): the built model as seen from behind, for the 2D drawing only. Everything here is a
 * projection of `buildModel()` (ADR-004); nothing is saved.
 */

/** Whether a piece is drawn from behind too: open on both sides (ADR-292), or closed by a rear panel (ADR-293). */
export const hasRearView = (prod: Product): boolean =>
  prod.kind === 'cabinet' &&
  prod.params.back === 'none' &&
  (!!prod.params.twoFaced || hasRearInfill(prod.params.interior));

/** The x of a point of the front view in the rear view, and back: the mirror about the middle of the piece. */
export const rearX = (model: FurnitureModel, x: Mm): Mm => 2 * model.bounds.x + model.bounds.w - x;

/** The model mirrored left to right within its own bounds, as it stands seen from behind. */
export function rearView(model: FurnitureModel): FurnitureModel {
  const { panels, spaces } = mirrorParts(model, rearX(model, 0));
  return {
    ...model,
    spaces,
    panels: panels.map((p) =>
      p.hinge ? { ...p, hinge: p.hinge === 'left' ? ('right' as const) : ('left' as const) } : p,
    ),
  };
}

/** The face a closed panel (ADR-293) lies on, read from where it stands in its cell. */
function faceOf(model: FurnitureModel, p: Panel): 'front' | 'rear' {
  const cell = model.spaces.find((s) => s.nodeId === p.nodeId)?.box;
  return cell && p.box.z + p.box.d < cell.z + cell.d ? 'rear' : 'front';
}

/**
 * The closed panels on the far side of an elevation, which are drawn dashed: the front ones seen from behind, the rear
 * ones seen from the front. `hidden` holds those covered by the near panel of the same cell (Both), not drawn at all.
 */
export function farInfills(
  model: FurnitureModel,
  rear: boolean,
): { dashed: Panel[]; hidden: Panel[] } {
  const near = rear ? 'rear' : 'front';
  const all = model.panels.filter((p) => p.role === 'infill');
  const covered = new Set(all.filter((p) => faceOf(model, p) === near).map((p) => p.nodeId));
  const far = all.filter((p) => faceOf(model, p) !== near);
  return {
    dashed: far.filter((p) => !covered.has(p.nodeId)),
    hidden: far.filter((p) => covered.has(p.nodeId)),
  };
}
