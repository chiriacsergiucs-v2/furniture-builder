/**
 * Splitting a piece of a project into two (the inverse of merging, ADR-047): a cabinet whose top-level space is
 * divided is cut at one of those dividers. The divider goes; each new cabinet gets its own side (a vertical divider)
 * or its own top and bottom (a fixed shelf) there, and keeps the spaces on its side of the cut with their contents.
 * The outside width (or height) of the two together stays the original's: the spaces next to the cut give up the
 * extra board between them. Anything that cannot be split cleanly is refused with the reasons, never guessed.
 */
import { offFloor } from './mount';
import { t as tx } from '@furniture-builder/i18n';
import { buildModel } from './build';
import { newId, SCHEMA_VERSION } from './design';
import { pruneConnections } from './connections';
import { splitDesign, splitItemFields, splitRecords, type SplitCut } from './splitCarry';
import { sizeOn, startOn } from './geometry';
import { placeItem, widthAxis } from './projectPlace';
import { type Project, type ProjectItem } from './projectDoc';
import type { CabinetParams, Design, Mm, Space, SplitSize } from './types';

/** One divider of the piece's top-level split that it can be cut at. */
interface SplitPoint {
  /** 0-based: the cut goes between part `index` and part `index + 1`. */
  index: number;
  /** 'x' = a vertical divider (left and right pieces), 'y' = a fixed shelf (top and bottom pieces). */
  axis: 'x' | 'y';
  /** Parts on the first side (left or top) and on the second (right or bottom). */
  first: number;
  second: number;
}

const cabinetOf = (item: ProjectItem): CabinetParams | null =>
  item.design.product.kind === 'cabinet' ? item.design.product.params : null;

/** Why the piece cannot be split at all. Empty = it can (at any of its `splitPoints`). */
export function splitIssues(item: ProjectItem): string[] {
  const p = cabinetOf(item);
  if (!p)
    return [tx('Only a cabinet can be split (not corners, desks, frames, panels or panel sets).')];
  const root = p.interior;
  if (root.kind !== 'split' || root.children.length < 2)
    return [tx('It has no divider or fixed shelf across the whole piece to split at.')];
  const out: string[] = [];
  // The new pieces would not be set copies, so the set would be given a second copy of the set-1 piece (ADR-167).
  if (item.set) out.push(tx('This is a set copy; split the set-1 piece instead.'));
  // Splitting makes two new pieces: a size, turn, boards or construction lock is refused, never dropped (ADR-243).
  if (
    item.sizeLocked ||
    item.sizeLocks?.length ||
    item.turnLocked ||
    item.boardsLocked ||
    item.constructionLocked
  )
    out.push(tx('Its size, turn, boards or construction is locked; unlock it first.'));
  if (item.design.catalog?.kit) out.push(tx('It is a kit; unlock all its edits first.'));
  if (Object.keys(item.design.ownedParts ?? {}).length || item.design.sellerItems?.length)
    out.push(
      tx(
        'It has parts marked as owned or products added to its shopping list, which cannot be divided between two pieces; remove them first.',
      ),
    );
  if (item.angle) out.push(tx('It is turned at an angle.'));
  if (root.front)
    out.push(tx('A front covers the whole piece across the dividers; remove it first.'));
  if (root.stagger) out.push(tx('Its rows are staggered; a staggered split cannot be cut.'));
  if (buildModel(item.design).diagnostics.some((d) => d.severity === 'error'))
    out.push(tx('Fix the errors in this piece first.'));
  return out;
}

/** The dividers the piece can be cut at, in order (left→right or top→bottom). Empty when it cannot be split. */
export function splitPoints(item: ProjectItem): SplitPoint[] {
  const p = cabinetOf(item);
  if (!p || p.interior.kind !== 'split') return [];
  const k = p.interior.children.length;
  const axis = p.interior.axis;
  return Array.from({ length: k - 1 }, (_, index) => ({
    index,
    axis,
    first: index + 1,
    second: k - index - 1,
  }));
}

/** The interior of one new piece: the kept part alone, or a split of the kept parts. */
function partInterior(
  root: Extract<Space, { kind: 'split' }>,
  from: number,
  to: number,
): Extract<Space, { kind: 'split' }> | Space {
  const children = root.children.slice(from, to).map((c) => structuredClone(c));
  if (children.length === 1) return children[0];
  return {
    id: newId(),
    kind: 'split',
    axis: root.axis,
    sizes: root.sizes.slice(from, to).map((s) => ({ ...s })),
    front: null,
    children,
    ...(root.remainderFirst ? { remainderFirst: true as const } : {}),
    ...(root.handle ? { handle: structuredClone(root.handle) } : {}),
  };
}

/**
 * When every kept part has a fixed size, the part next to the cut takes what the new piece has room for, so the
 * fixed sizes still add up (the cut costs the parts next to it the extra board). A share absorbs it by itself.
 */
function fitSizes(design: Design, nearCutIsLast: boolean): string | null {
  const p = design.product.kind === 'cabinet' ? design.product.params : null;
  const s = p?.interior;
  if (!p || s?.kind !== 'split' || s.sizes.some((z) => z.mode !== 'mm')) return null;
  const opening = buildModel(design).spaces.find((o) => o.nodeId === s.id);
  if (!opening) return null;
  const t = design.materials.find((m) => m.id === p.bodyMaterialId)?.thickness ?? 18;
  const k = s.children.length;
  const room = (s.axis === 'x' ? opening.box.w : opening.box.h) - (k - 1) * t;
  const at = nearCutIsLast ? k - 1 : 0;
  const others = s.sizes.reduce((a, z, i) => (i === at ? a : a + z.value), 0);
  const value = room - others;
  if (value <= 0) return tx('The part next to the cut would have no room left.');
  s.sizes = s.sizes.map((z, i): SplitSize => (i === at ? { mode: 'mm', value } : z));
  return null;
}

function newDesign(src: Design, params: CabinetParams, suffix: string): Design {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId(),
    name: `${src.name} ${suffix}`,
    createdAt: now,
    updatedAt: now,
    materials: src.materials.map((m) => structuredClone(m)),
    product: { kind: 'cabinet', id: newId(), params },
    ...(src.cutting ? { cutting: { ...src.cutting } } : {}),
    ...(src.settings ? { settings: structuredClone(src.settings) } : {}),
  };
}

/**
 * Split a cabinet at divider `index` of its top-level split. Returns the same project (and the reasons) when it
 * cannot be split. `ids` are the new pieces, left then right (or top then bottom); they take the original's place in
 * the list, and pieces resting on it now rest on the new piece under them.
 */
export function splitItem(
  project: Project,
  id: string,
  index: number,
): { project: Project; ids: [string, string] | null; issues: string[] } {
  const item = project.items.find((i) => i.id === id);
  if (!item) return { project, ids: null, issues: [tx('The piece is not in the project.')] };
  const refused = (issues: string[]) => ({ project, ids: null, issues });
  const issues = splitIssues(item);
  if (issues.length) return refused(issues);
  const p = cabinetOf(item)!;
  const root = p.interior as Extract<Space, { kind: 'split' }>;
  const k = root.children.length;
  if (!Number.isInteger(index) || index < 0 || index > k - 2)
    return refused([tx('There is no such divider to split at.')]);
  const t: Mm = item.design.materials.find((m) => m.id === p.bodyMaterialId)?.thickness ?? 18;
  const divider = buildModel(item.design).panels.find(
    (x) => x.nodeId === root.id && x.role === 'divider' && x.id.endsWith(`/${index}`),
  );
  if (!divider) return refused([tx('There is no such divider to split at.')]);
  const vertical = root.axis === 'x';
  // The cut lands on the divider's middle (as a merge puts the divider centred on the joint), so a split and a merge
  // undo each other to the mm.
  const firstSize = (vertical ? divider.box.x : divider.box.y) + Math.floor(t / 2);
  const whole = vertical ? p.width : p.height;
  const secondSize = whole - firstSize;
  // Vertical: first = left, second = right. Horizontal: children run top→bottom, so first = top, second = bottom.
  const firstParams: CabinetParams = {
    ...structuredClone(p),
    interior: partInterior(root, 0, index + 1),
  };
  const secondParams: CabinetParams = {
    ...structuredClone(p),
    interior: partInterior(root, index + 1, k),
  };
  if (vertical) {
    firstParams.width = firstSize;
    secondParams.width = secondSize;
  } else {
    // firstSize is measured from the bottom: it is the lower (second) piece's height.
    const lower = firstSize,
      upper = whole - firstSize;
    secondParams.height = lower;
    firstParams.height = upper;
    // The lower piece gets a plain top where the fixed shelf was; the upper one stands on it with its own bottom
    // and no plinth.
    secondParams.topKind = 'panel';
    delete secondParams.topLayers;
    delete secondParams.railDepth;
    firstParams.plinthHeight = 0;
    if (firstParams.bottom === 'none') firstParams.bottom = 'between';
    if (offFloor(p.mount)) firstParams.mountHeight = (p.mountHeight ?? 0) + lower;
  }
  const firstDesign = newDesign(item.design, firstParams, 'A');
  const secondDesign = newDesign(item.design, secondParams, 'B');
  const cut: SplitCut = {
    rootId: root.id,
    index,
    vertical,
    productIds: [firstDesign.product.id, secondDesign.product.id],
    interiors: [firstParams.interior, secondParams.interior],
  };
  const choices = splitDesign(item.design, cut);
  const own = splitItemFields(item, cut);
  if (choices.issues.length || own.issues.length)
    return refused([...new Set([...choices.issues, ...own.issues])]);
  Object.assign(firstDesign, choices.fields[0]);
  Object.assign(secondDesign, choices.fields[1]);
  // first = left / top: the part next to the cut is its last; second = right / bottom: its first.
  for (const [d, last] of [
    [firstDesign, true],
    [secondDesign, false],
  ] as const) {
    const why = fitSizes(d, last);
    if (why) return refused([why]);
  }
  for (const d of [firstDesign, secondDesign])
    if (buildModel(d).diagnostics.some((x) => x.severity === 'error'))
      return refused([
        tx('One of the two pieces would not fit its contents; the split was not made.'),
      ]);
  if (vertical && (firstSize <= 2 * t || secondSize <= 2 * t))
    return refused([tx('One of the two pieces would be too narrow.')]);

  const { axis, forward } = widthAxis(item.rotationY);
  // Only the room x follows a base piece (`offsetX`); a sideways-turned piece on another would put both halves at
  // the same place.
  if (vertical && item.placement?.kind === 'above' && axis !== 'x')
    return refused([
      tx('It sits on another piece and is turned sideways; place it on the floor first.'),
    ]);
  const mb = placeItem(item).bounds;
  const base = { quantity: item.quantity, rotationY: item.rotationY };
  const keepLock = item.locked ? { locked: true as const } : {};
  const firstId = newId(),
    secondId = newId();
  let first: ProjectItem, second: ProjectItem;
  if (vertical) {
    const s0 = startOn(mb, axis);
    const span = sizeOn(mb, axis);
    // Along the width the left piece starts where the original did (the right one, turned the other way); anything
    // that sticks out at the sides stays at the original's outer ends.
    const leftStart = forward ? s0 : s0 + span - firstSize;
    const rightStart = forward ? s0 + firstSize : s0;
    const at = (start: Mm) => ({ ...item.position, [axis]: start });
    const onAbove = (start: Mm) =>
      item.placement?.kind === 'above'
        ? { placement: { ...item.placement, offsetX: item.placement.offsetX + start - s0 } }
        : item.placement
          ? { placement: item.placement }
          : {};
    first = {
      id: firstId,
      design: firstDesign,
      ...base,
      position: at(leftStart),
      ...onAbove(leftStart),
      ...keepLock,
    };
    second = {
      id: secondId,
      design: secondDesign,
      ...base,
      position: at(rightStart),
      ...onAbove(rightStart),
      ...keepLock,
    };
  } else {
    const lower = secondParams.height;
    second = {
      id: secondId,
      design: secondDesign,
      ...base,
      position: { ...item.position },
      ...(item.placement ? { placement: item.placement } : {}),
      ...keepLock,
    };
    first = {
      id: firstId,
      design: firstDesign,
      ...base,
      position: { ...item.position, y: item.position.y + lower },
      // The upper piece sits on the lower one and follows it when it moves; a free piece stays free.
      ...(item.placement
        ? { placement: { kind: 'above' as const, baseId: secondId, gap: 0, offsetX: 0 } }
        : {}),
      ...keepLock,
    };
  }
  first = { ...first, ...own.fields[0] };
  second = { ...second, ...own.fields[1] };
  const records = splitRecords(project, item, first, second, vertical);
  if (records.issues.length) return refused(records.issues);
  const fb = placeItem(first).bounds,
    sb = placeItem(second).bounds;
  const items = project.items.flatMap((i) => {
    if (i.id === id) return vertical ? [first, second] : [second, first];
    if (i.placement?.kind === 'above' && i.placement.baseId === id) {
      // A piece on the original now rests on the new piece under it: the upper one, or the one under its left end.
      if (!vertical) return [{ ...i, placement: { ...i.placement, baseId: firstId } }];
      const ib = placeItem(i).bounds;
      const onFirst = ib.x >= fb.x && ib.x < fb.x + fb.w;
      const target = onFirst ? fb : sb;
      return [
        {
          ...i,
          placement: {
            ...i.placement,
            baseId: onFirst ? firstId : secondId,
            offsetX: i.placement.offsetX + mb.x - target.x,
          },
        },
      ];
    }
    return [i];
  });
  // A 3D model on the original: the same rule as a piece, by the model's own left end.
  const models = project.models?.map((m) => {
    const pl = m.placement;
    if (pl?.kind !== 'above' || pl.baseId !== id) return m;
    if (!vertical) return { ...m, placement: { ...pl, baseId: firstId } };
    const onFirst = m.position.x >= fb.x && m.position.x < fb.x + fb.w;
    const offsetX = pl.offsetX + mb.x - (onFirst ? fb : sb).x;
    return { ...m, placement: { ...pl, baseId: onFirst ? firstId : secondId, offsetX } };
  });
  // The original's connections go with it (ADR-207); the user connects the new pieces again where wanted.
  return {
    project: pruneConnections({
      ...project,
      ...records.fields,
      items,
      ...(models ? { models } : {}),
    }),
    ids: [firstId, secondId],
    issues: [],
  };
}
