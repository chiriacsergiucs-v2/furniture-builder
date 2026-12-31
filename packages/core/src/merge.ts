/**
 * Merging two pieces of a project into one (ADR-047): two cabinets standing side by side, touching, become one wider
 * cabinet. One carcass replaces the two: the two sides that met become a single divider centred on the old joint, and
 * each piece's interior (with its own fronts) becomes one part of a left→right split. Everything else must already be
 * the same; otherwise the merge is refused with the reasons, never guessed.
 */
import { t as tx } from '@furniture-builder/i18n';
import { fr, HARDWARE_TO_CHOOSE_MAX, mm, newId, SCHEMA_VERSION } from './design';
import {
  carryDesign,
  carryItem,
  carryRecords,
  recordIssues,
  rightInterior,
  rightSpaceIds,
} from './mergeCarry';
import { mergeConnections } from './connections';
import { placeItem, widthAxis } from './projectPlace';
import { type Placement } from './placement';
import { type Project, type ProjectItem, type QuarterTurn } from './projectDoc';
import { sizeOn, startOn } from './geometry';
import type { Box, CabinetParams, Design, Material, Mm } from './types';

interface MergeCandidate {
  /** The touching piece. */
  item: ProjectItem;
  /** Whether it is on the selected piece's own left or right (as seen from the selected piece's front). */
  side: 'left' | 'right';
  /** Why the two cannot be merged; empty = they can. */
  issues: string[];
}

const other = (a: 'x' | 'z'): 'x' | 'z' => (a === 'x' ? 'z' : 'x');
/** The plane of the back in the room: backs face −z at 0°, −x at 90°, +z at 180°, +x at 270°. */
const backPlane = (b: Box, r: QuarterTurn): Mm =>
  r === 0 ? b.z : r === 90 ? b.x : r === 180 ? b.z + b.d : b.x + b.w;

/** Cabinet settings that must match (everything but the width and the interior). */
function paramDiffs(a: CabinetParams, b: CabinetParams): (keyof CabinetParams)[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof CabinetParams)[]);
  keys.delete('width');
  keys.delete('interior');
  return [...keys].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

const LABEL: Partial<Record<keyof CabinetParams, string>> = {
  height: tx('height'),
  depth: tx('depth'),
  mount: tx('stands on / hangs'),
  mountHeight: tx('hanging height'),
  bodyMaterialId: tx('body board'),
  frontMaterialId: tx('front board'),
  backMaterialId: tx('back board'),
  top: tx('top joint'),
  topKind: tx('top kind'),
  bottom: tx('bottom joint'),
  back: tx('back'),
  backInset: tx('back inset'),
  backOversize: tx('back oversize'),
  plinthHeight: tx('plinth height'),
  plinthSetback: tx('plinth setback'),
  frontGap: tx('front gap'),
  frontStyle: tx('front style'),
  shelfSetback: tx('shelf setback'),
  drawers: tx('drawer settings'),
  railDepth: tx('rail depth'),
  topLayers: tx('top layers'),
  shelfClearance: tx('shelf clearance'),
  pinRowSetback: tx('pin row setback'),
};

/** Materials with the same id but a different board in the two pieces. */
function materialConflicts(a: Design, b: Design): string[] {
  const byId = new Map(a.materials.map((m) => [m.id, m]));
  return b.materials
    .filter((m) => byId.has(m.id) && JSON.stringify(byId.get(m.id)) !== JSON.stringify(m))
    .map((m) => m.name);
}

function samePlacement(a?: Placement, b?: Placement): boolean {
  if (!a || !b) return !a && !b;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'wall' && b.kind === 'wall') return a.height === b.height;
  if (a.kind === 'above' && b.kind === 'above') return a.baseId === b.baseId && a.gap === b.gap;
  return true;
}

/** What is still to be chosen from a datasheet, of either piece; one line per note (the check translates each). */
const joinedToChoose = (l: ProjectItem, r: ProjectItem): string =>
  [...new Set([l, r].flatMap((i) => i.design.catalog?.hardwareToChoose?.split('\n') ?? []))].join(
    '\n',
  );

/** Why `l` (on the left) and `r` (on its right, touching) cannot be merged. Empty = they can. */
function issuesOf(project: Project, l: ProjectItem, r: ProjectItem, lb: Box, rb: Box): string[] {
  const out: string[] = [];
  const pl = l.design.product,
    pr = r.design.product;
  if (pl.kind !== 'cabinet' || pr.kind !== 'cabinet') {
    out.push(
      tx('Only two cabinets can be merged (not corners, desks, frames, panels or panel sets).'),
    );
    return out;
  }
  // The merged piece would not be a set copy, so the set would be given a second copy of the set-1 piece (ADR-167).
  if (l.set || r.set) out.push(tx('One of them is a set copy; merge the set-1 piece instead.'));
  // Merging makes a new, wider piece: a size, turn, boards or construction lock on either is refused, never dropped
  // (ADR-243). A placement lock carries over to the merged piece (below).
  if (
    [l, r].some(
      (i) =>
        i.sizeLocked ||
        i.sizeLocks?.length ||
        i.turnLocked ||
        i.boardsLocked ||
        i.constructionLocked,
    )
  )
    out.push(tx('One of them has its size, turn, boards or construction locked; unlock it first.'));
  // A kit's lock (ADR-298) is the same: refused, never dropped.
  if (l.design.catalog?.kit || r.design.catalog?.kit)
    out.push(tx('One of them is a kit; unlock all its edits first.'));
  if (l.rotationY !== r.rotationY) out.push(tx('They are turned differently.'));
  else if (l.angle || r.angle) out.push(tx('One of them is turned at an angle.'));
  if (l.quantity !== r.quantity)
    out.push(tx('The numbers of copies differ ({a} and {b}).', { a: l.quantity, b: r.quantity }));
  if (!samePlacement(l.placement, r.placement))
    out.push(tx('They are placed differently (floor, wall or on another piece).'));
  const diffs = paramDiffs(pl.params, pr.params);
  if (diffs.length)
    out.push(
      tx('Different {list}; make them the same first.', {
        list: diffs.map((k) => LABEL[k] ?? k).join(', '),
      }),
    );
  const a = widthAxis(l.rotationY).axis;
  if (sizeOn(lb, a) !== pl.params.width || sizeOn(rb, a) !== pr.params.width)
    out.push(tx('Something sticks out at the sides (the outside width is not the cabinet width).'));
  if (lb.y !== rb.y || backPlane(lb, l.rotationY) !== backPlane(rb, r.rotationY))
    out.push(tx('Their bottoms or backs do not line up.'));
  const mats = materialConflicts(l.design, r.design);
  if (mats.length)
    out.push(
      tx('Boards with the same name but different settings: {list}.', { list: mats.join(', ') }),
    );
  if (
    l.design.settings &&
    JSON.stringify(l.design.settings) !== JSON.stringify(r.design.settings ?? l.design.settings)
  )
    out.push(tx('Their check settings differ.'));
  // A longer note would make the project invalid; it is never cut short.
  if (joinedToChoose(l, r).length > HARDWARE_TO_CHOOSE_MAX)
    out.push(
      tx(
        'Together their hardware-to-choose notes are longer than {max} characters; shorten or clear one first.',
        { max: HARDWARE_TO_CHOOSE_MAX },
      ),
    );
  const ids = rightSpaceIds(l.design, r.design);
  out.push(
    ...new Set([
      ...carryDesign(l.design, r.design, ids, '').issues,
      ...carryItem(l, r, ids).issues,
      ...recordIssues(project, l, r),
    ]),
  );
  return out;
}

/** Pieces that touch the selected one along its width (no gap), with whether each can be merged with it. */
export function mergeCandidates(project: Project, id: string): MergeCandidate[] {
  const me = project.items.find((i) => i.id === id);
  if (!me) return [];
  const { axis, forward } = widthAxis(me.rotationY);
  const mb = placeItem(me).bounds;
  const out: MergeCandidate[] = [];
  for (const it of project.items) {
    if (it.id === id) continue;
    const b = placeItem(it).bounds;
    // Same run: overlapping in height and in the other floor axis.
    const o = other(axis);
    if (!(
      Math.min(mb.y + mb.h, b.y + b.h) > Math.max(mb.y, b.y) &&
      Math.min(startOn(mb, o) + sizeOn(mb, o), startOn(b, o) + sizeOn(b, o)) >
        Math.max(startOn(mb, o), startOn(b, o))
    ))
      continue;
    const after = startOn(b, axis) === startOn(mb, axis) + sizeOn(mb, axis);
    const before = startOn(b, axis) + sizeOn(b, axis) === startOn(mb, axis);
    if (!after && !before) continue;
    const side: 'left' | 'right' = after === forward ? 'right' : 'left';
    const [l, r, lb, rb] = side === 'right' ? [me, it, mb, b] : [it, me, b, mb];
    out.push({ item: it, side, issues: issuesOf(project, l, r, lb, rb) });
  }
  return out;
}

/**
 * Merge two touching cabinets into one. Returns the same project (and the reasons) when they cannot be merged.
 * The merged piece takes the place of the left one in the list; pieces resting on either now rest on it.
 */
export function mergeItems(
  project: Project,
  aId: string,
  bId: string,
): { project: Project; mergedId: string | null; issues: string[] } {
  const c = mergeCandidates(project, aId).find((x) => x.item.id === bId);
  if (!c)
    return { project, mergedId: null, issues: [tx('The two pieces do not touch side by side.')] };
  if (c.issues.length) return { project, mergedId: null, issues: c.issues };
  const a = project.items.find((i) => i.id === aId)!;
  const [l, r] = c.side === 'right' ? [a, c.item] : [c.item, a];
  if (l.design.product.kind !== 'cabinet' || r.design.product.kind !== 'cabinet')
    return { project, mergedId: null, issues: [tx('Only two cabinets can be merged.')] };
  const lp = l.design.product.params,
    rp = r.design.product.params;
  const t = l.design.materials.find((m) => m.id === lp.bodyMaterialId)?.thickness ?? 18;
  const width = lp.width + rp.width;
  // The left part ends where the divider starts, the divider centred on the old joint; the right part takes the rest.
  const leftPart = lp.width - t - Math.floor(t / 2);
  const known = new Set(l.design.materials.map((m) => m.id));
  const materials: Material[] = [
    ...l.design.materials,
    ...r.design.materials.filter((m) => !known.has(m.id)),
  ].map((m) => structuredClone(m));
  const toChoose = joinedToChoose(l, r);
  const now = new Date().toISOString();
  const productId = newId();
  const ids = rightSpaceIds(l.design, r.design);
  const params: CabinetParams = {
    ...structuredClone(lp),
    width,
    interior: {
      id: newId(),
      kind: 'split',
      axis: 'x',
      sizes: [mm(leftPart), fr()],
      front: null,
      children: [structuredClone(lp.interior), rightInterior(r.design, ids)],
    },
  };
  const design: Design = {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    name: `${l.design.name} + ${r.design.name}`,
    createdAt: now,
    updatedAt: now,
    materials,
    product: { kind: 'cabinet', id: productId, params },
    ...carryDesign(l.design, r.design, ids, productId).fields,
    ...(l.design.cutting ? { cutting: { ...l.design.cutting } } : {}),
    ...(l.design.settings ? { settings: structuredClone(l.design.settings) } : {}),
    ...(toChoose ? { catalog: { hardwareToChoose: toChoose } } : {}),
  };
  const lb = placeItem(l).bounds,
    rb = placeItem(r).bounds;
  const position = { x: Math.min(lb.x, rb.x), y: Math.min(lb.y, rb.y), z: Math.min(lb.z, rb.z) };
  let placement = l.placement;
  if (l.placement?.kind === 'above' && r.placement?.kind === 'above')
    placement = { ...l.placement, offsetX: Math.min(l.placement.offsetX, r.placement.offsetX) };
  const merged: ProjectItem = {
    id: newId(),
    design,
    quantity: l.quantity,
    position,
    rotationY: l.rotationY,
    ...carryItem(l, r, ids).fields,
    ...(placement ? { placement } : {}),
    // A lock on either piece stays on the merged one (ADR-095): merging never frees a locked piece.
    ...(l.locked || r.locked ? { locked: true as const } : {}),
  };
  const items = project.items.flatMap((i) => {
    if (i.id === r.id) return [];
    if (i.id === l.id) return [merged];
    // A piece on either now rests on the merged one, at the same place in the room.
    if (
      i.placement?.kind === 'above' &&
      (i.placement.baseId === l.id || i.placement.baseId === r.id)
    ) {
      const was = i.placement.baseId === l.id ? lb : rb;
      return [
        {
          ...i,
          placement: {
            ...i.placement,
            baseId: merged.id,
            offsetX: i.placement.offsetX + was.x - position.x,
          },
        },
      ];
    }
    return [i];
  });
  // A 3D model on either moves to the merged one the same way.
  const models = project.models?.map((m) => {
    const pl = m.placement;
    if (pl?.kind !== 'above' || (pl.baseId !== l.id && pl.baseId !== r.id)) return m;
    const was = pl.baseId === l.id ? lb : rb;
    const offsetX = pl.offsetX + was.x - position.x;
    return { ...m, placement: { ...pl, baseId: merged.id, offsetX } };
  });
  // The two pieces' other connections go to the merged piece; the one between them goes (ADR-207).
  return {
    project: mergeConnections(
      carryRecords({ ...project, items, ...(models ? { models } : {}) }, l, r, merged.id),
      [l.id, r.id],
      merged.id,
    ),
    mergedId: merged.id,
    issues: [],
  };
}
