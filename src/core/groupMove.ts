/**
 * Grouped pieces move together (ADR-148, user answer "Always together"): a piece in a group (ADR-097) never moves on
 * its own. A change that moves one or more grouped pieces is carried to the whole group: every member moves by the
 * offset of the first member that moved, along the wall, in depth and up or down. A member that cannot follow — it is
 * locked (ADR-095), or stands on the floor and would have to go up or down — refuses the whole change with the reason
 * (ADR-008). Pure; positions come from the placements (ADR-031).
 */
import { t } from '@furniture-builder/i18n';
import { groupOf, movedTo, moveItems } from './selection';
import {
  boundsOf,
  moveBlocked,
  pieceName,
  resolvePlacements,
  type MoveResult,
} from './projectMove';
import { roomConnectors } from './snap';
import { type Project, type ProjectItem } from './projectDoc';

type Offset = { dx: number; dy: number; dz: number };

/** Every piece in the same group as one of `ids`, with `ids` first; pieces in no group stay as they are. */
export function withGroups(project: Project, ids: readonly string[]): string[] {
  const out = [...ids];
  for (const id of ids)
    for (const m of groupOf(project, id)?.itemIds ?? []) if (!out.includes(m)) out.push(m);
  return out;
}

/** The member `it` moved by `d` from where it was, or the reason it cannot follow. */
function follow(project: Project, it: ProjectItem, d: Offset): ProjectItem | string {
  let next = it;
  if (d.dy) {
    const pl = it.placement;
    const name = pieceName(project, it.id);
    const below = (y: number) =>
      t('{name} would go below the floor ({y} mm); the pieces of its group move together.', {
        name,
        y,
      });
    if (pl?.kind === 'wall') {
      if (pl.height + d.dy < 0) return below(pl.height + d.dy);
      next = { ...next, placement: { ...pl, height: pl.height + d.dy } };
    } else if (pl?.kind === 'above') {
      if (pl.gap + d.dy < 0) return below(pl.gap + d.dy);
      next = { ...next, placement: { ...pl, gap: pl.gap + d.dy } };
    } else if (pl?.kind === 'floor')
      return t('{name} stands on the floor; the pieces of its group move up and down together.', {
        name,
      });
    else {
      if (it.position.y + d.dy < 0) return below(it.position.y + d.dy);
      next = { ...next, position: { ...next.position, y: it.position.y + d.dy } };
    }
  }
  if (d.dx || d.dz)
    next = movedTo(next, {
      ...next.position,
      x: next.position.x + d.dx,
      z: next.position.z + d.dz,
    });
  return next;
}

/**
 * Carry a change from `before` to `after` to whole groups: in each group with a member that moved, every member ends
 * up moved by the offset of the first one that moved (`lead` ids first, then the group's order). A member resting on
 * another member follows it by itself. Refused, with `before` and the reason, when a member cannot follow. `after` as
 * it is when no grouped piece moved or every group already moved as one.
 */
export function carryGroups(
  before: Project,
  after: Project,
  lead: readonly string[] = [],
): MoveResult {
  if (!before.groups?.length || after === before) return { project: after };
  const was = new Map(resolvePlacements(before).items.map((i) => [i.id, i.position]));
  const now = (p: Project) => new Map(resolvePlacements(p).items.map((i) => [i.id, i.position]));
  let cur = after;
  let pos = now(cur);
  const offset = (id: string): Offset | null => {
    const a = was.get(id),
      b = pos.get(id);
    return a && b ? { dx: b.x - a.x, dy: b.y - a.y, dz: b.z - a.z } : null;
  };
  const moved = (d: Offset | null) => !!d && (d.dx !== 0 || d.dy !== 0 || d.dz !== 0);
  const same = (a: Offset | null, b: Offset) =>
    !!a && a.dx === b.dx && a.dy === b.dy && a.dz === b.dz;
  for (const g of before.groups) {
    const order = [...lead.filter((id) => g.itemIds.includes(id)), ...g.itemIds];
    const first = order.find((id) => moved(offset(id)));
    if (!first) continue;
    const d = offset(first)!;
    const ids = new Set(g.itemIds);
    // Members not yet where the lead's offset puts them start again from where they were.
    const behind = g.itemIds.filter((id) => !same(offset(id), d));
    if (!behind.length) continue;
    const reason = moveBlocked(before, behind);
    if (reason) return { project: before, reason };
    const items = cur.items.map((it): ProjectItem | string => {
      if (!behind.includes(it.id)) return it;
      const old = before.items.find((i) => i.id === it.id) ?? it;
      // Resting on a member: it follows its base.
      if (old.placement?.kind === 'above' && ids.has(old.placement.baseId)) return old;
      return follow(before, old, d);
    });
    const refused = items.find((x): x is string => typeof x === 'string');
    if (refused) return { project: before, reason: refused };
    cur = { ...cur, items: items as ProjectItem[] };
    pos = now(cur);
    const still = g.itemIds.find((id) => !same(offset(id), d));
    if (still)
      return {
        project: before,
        reason: t('{name} cannot move with its group; ungroup it to move it alone.', {
          name: pieceName(before, still),
        }),
      };
  }
  return { project: cur };
}

/**
 * A move by (dx, dz) cut short where one of the `carried` pieces — moved only because it is connected or grouped with
 * the piece the user moves — would pass a room wall it is inside of (user 2026-12-06: a piece connected to a neighbour
 * flush with the wall pushed that neighbour into the wall). The unit stops at the first wall, as a Move to slide does
 * (ADR-147); `stop` says which piece and wall stopped it (ADR-008: never silent), or null when nothing was cut. A piece
 * already past a wall is not held back by it. Whole mm in, whole mm out; unchanged without a room.
 */
export function stopAtWalls(
  project: Project,
  carried: readonly string[],
  dx: number,
  dz: number,
): { dx: number; dz: number; stop: string | null } {
  if (!project.room || (!dx && !dz)) return { dx, dz, stop: null };
  const walls = roomConnectors(project.room).walls;
  const bounds = boundsOf(project);
  let out = { dx, dz };
  let stop: string | null = null;
  for (const id of carried) {
    const b = bounds.get(id);
    if (!b) continue;
    for (const axis of ['x', 'z'] as const) {
      const d = axis === 'x' ? out.dx : out.dz;
      if (!d) continue;
      const sign = Math.sign(d);
      const [lo, hi] = axis === 'x' ? [b.x, b.x + b.w] : [b.z, b.z + b.d];
      const [alo, ahi] = axis === 'x' ? [b.z, b.z + b.d] : [b.x, b.x + b.w];
      for (const w of walls) {
        if (w.axis !== axis || w.normal !== -sign || !(w.lo < ahi && alo < w.hi)) continue;
        const room = sign > 0 ? w.at - hi : lo - w.at;
        if (room < 0 || room >= Math.abs(axis === 'x' ? out.dx : out.dz)) continue;
        out = axis === 'x' ? { ...out, dx: sign * room } : { ...out, dz: sign * room };
        stop = t(
          '{name} moves with it and stops at wall {n}; Move alone moves a piece by itself.',
          {
            name: pieceName(project, id),
            n: w.wall + 1,
          },
        );
      }
    }
  }
  return { ...out, stop };
}

/**
 * Move the pieces `unit` by (dx, dz) rounded to whole `step`s, as one block (`moveItems`), stopping at the first wall a
 * piece carried along (in `unit` but not in `leads`) meets (`stopAtWalls`). `stop` names what stopped it; when it
 * cannot move at all, that is the refusal `reason` and the project is the same.
 */
export function moveUnit(
  project: Project,
  unit: readonly string[],
  leads: readonly string[],
  dx: number,
  dz: number,
  step = 1,
): MoveResult & { stop: string | null } {
  const snap = (d: number) => (Number.isFinite(d) ? Math.round(d / step) * step : 0) || 0;
  const cut = stopAtWalls(
    project,
    unit.filter((id) => !leads.includes(id)),
    snap(dx),
    snap(dz),
  );
  if (cut.stop && !cut.dx && !cut.dz) return { project, reason: cut.stop, stop: cut.stop };
  return { ...moveItems(project, unit, cut.dx, cut.dz, 1), stop: cut.stop };
}
