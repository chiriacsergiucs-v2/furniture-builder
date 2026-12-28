import { boxCentre } from './geometry';
import type { Box, FurnitureModel, Mm, Panel, SpaceOpening } from './types';

/**
 * Tap selection from the outside in (ADR-083). `undefined` = nothing selected, `null` = the whole piece, a string =
 * that space.
 */
export type Selection = string | null | undefined;

const inside = (s: SpaceOpening, x: Mm, y: Mm) =>
  x >= s.box.x && x <= s.box.x + s.box.w && y >= s.box.y && y <= s.box.y + s.box.h;

/**
 * Space ids from the outermost to the innermost front-view space containing the point (piece mm, x and y). A lone
 * divided root (a cabinet's interior) is the whole piece again, so it is left out.
 */
export function pathAt(model: FurnitureModel, x: Mm, y: Mm): string[] {
  const front = model.spaces.filter((s) => s.view !== 'side');
  const roots = front.filter((s) => s.depth === 0);
  const skipRoot = roots.length === 1 && !roots[0].leaf;
  const path: string[] = [];
  for (const s of front.filter((o) => inside(o, x, y)).sort((a, b) => a.depth - b.depth)) {
    if (s.depth !== path.length + (skipRoot ? 1 : 0)) continue;
    path.push(s.nodeId);
  }
  return path;
}

/**
 * The selection after a tap at (x, y): whole piece first, then one level smaller per tap, staying on the innermost space
 * (ADR-314, user 2026-12-09; it wrapped back to the whole piece before, ADR-083, G-051).
 */
export function drill(model: FurnitureModel, x: Mm, y: Mm, current: Selection): Selection {
  if (!insidePiece(model, x, y)) return undefined;
  if (current === undefined) return null;
  const full: (string | null)[] = [null, ...pathAt(model, x, y)];
  const at = full.indexOf(current);
  if (at >= 0) return at + 1 < full.length ? full[at + 1] : full[at];
  // A tap elsewhere: go to where the two paths part, then one level down (a sibling bay, not the whole piece).
  const sel = model.spaces.find((s) => s.nodeId === current && s.view !== 'side');
  if (!sel) return full[1] ?? null;
  const own = [null, ...pathAt(model, boxCentre(sel.box).x, boxCentre(sel.box).y)];
  let k = 0;
  while (k + 1 < full.length && full[k + 1] === own[k + 1]) k++;
  return full[k + 1] ?? null;
}

/** Whether a point (piece mm) lies inside the piece's bounds. */
export function insidePiece(model: FurnitureModel, x: Mm, y: Mm): boolean {
  const b = model.bounds;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

/** The innermost front-view space at a point (ADR-269: Ctrl or Cmd click); `undefined` outside the piece or on no space. */
export function deepestAt(model: FurnitureModel, x: Mm, y: Mm): string | undefined {
  if (!insidePiece(model, x, y)) return undefined;
  return pathAt(model, x, y).at(-1);
}

/**
 * The selection after a tap inside an entered space (ADR-270): taps cycle its children down to the innermost space at
 * the point, then return to the entered space itself, never to the whole piece. A tap outside the entered space's box
 * changes nothing.
 */
export function drillIn(
  model: FurnitureModel,
  x: Mm,
  y: Mm,
  current: Selection,
  enteredId: string,
): Selection {
  const path = pathAt(model, x, y);
  const at = path.indexOf(enteredId);
  if (at < 0) return current;
  const full = path.slice(at);
  const sel = typeof current === 'string' ? current : undefined;
  if (sel === undefined || sel === enteredId) return full[1] ?? full[0];
  const i = full.indexOf(sel);
  if (i >= 0) return full[i + 1] ?? full[0];
  // A tap elsewhere in the entered space: go to where the two paths part, then one level down.
  const o = model.spaces.find((s) => s.nodeId === sel && s.view !== 'side');
  const op = o ? pathAt(model, boxCentre(o.box).x, boxCentre(o.box).y) : [];
  const own = op.includes(enteredId) ? op.slice(op.indexOf(enteredId)) : [];
  let k = 0;
  while (k + 1 < full.length && full[k + 1] === own[k + 1]) k++;
  return full[k + 1] ?? full[0];
}

/** How strongly the rest fades round the selection (ADR-270): the look, and the opacity of what is outside. */
export type FocusLook = 'fade' | 'strong' | 'hide';
export const FOCUS_LOOKS: FocusLook[] = ['fade', 'strong', 'hide'];
/** Fade is ADR-087's look (28 %); strong is fainter; hide draws nothing. One map feeds the drawing and 3D. */
export const FOCUS_OPACITY: Record<FocusLook, number> = { fade: 0.28, strong: 0.1, hide: 0 };
export const nextFocusLook = (l: FocusLook): FocusLook =>
  FOCUS_LOOKS[(FOCUS_LOOKS.indexOf(l) + 1) % FOCUS_LOOKS.length];

/**
 * One level up from `sel` (ADR-203, G-053): a space → the space around it, a top space → the whole piece (`null`), the
 * whole piece → nothing (`undefined`). Levels are those a tap drills through (`pathAt`); a space not on that path (an
 * L-corner's side wing) goes up to the whole piece.
 */
export function parentOf(model: FurnitureModel, sel: Selection): Selection {
  if (sel === undefined || sel === null) return undefined;
  const s = model.spaces.find((o) => o.nodeId === sel && o.view !== 'side');
  if (!s) return null;
  const path = pathAt(model, boxCentre(s.box).x, boxCentre(s.box).y);
  const at = path.indexOf(sel);
  return at > 0 ? path[at - 1] : null;
}

/**
 * The box the selection look draws round (ADR-087), the same one the quick-count card anchors on: the piece's bounds
 * for the whole piece, the space's front-view box for a space, nothing when nothing is selected.
 */
export function selectionBox(model: FurnitureModel, sel: Selection): Box | undefined {
  if (sel === null) return model.bounds;
  if (sel === undefined) return undefined;
  return model.spaces.find((s) => s.nodeId === sel && s.view !== 'side')?.box;
}

/** Whether a panel belongs to the selected box: its front-view centre is inside (ADR-087); the rest is faded. */
export function inSelection(sel: Box, p: Box): boolean {
  const cx = boxCentre(p).x,
    cy = boxCentre(p).y;
  return cx >= sel.x && cx <= sel.x + sel.w && cy >= sel.y && cy <= sel.y + sel.h;
}

/**
 * A 3D hit (metres, the viewer's 1 unit = 1 m) as model mm. In the exploded view panels sit away from their place, so
 * the tapped panel's built centre stands in for the hit point.
 */
export function hitToMm(
  hit: { x: number; y: number; z: number },
  built: Panel | undefined,
  exploded: boolean,
): { x: Mm; y: Mm; z: Mm } {
  if (exploded && built) {
    const b = built.box;
    return {
      x: Math.round(boxCentre(b).x),
      y: Math.round(boxCentre(b).y),
      z: Math.round(boxCentre(b).z),
    };
  }
  return { x: Math.round(hit.x * 1000), y: Math.round(hit.y * 1000), z: Math.round(hit.z * 1000) };
}
