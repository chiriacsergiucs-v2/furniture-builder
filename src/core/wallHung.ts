/**
 * Wall-hung pieces on a rail (ADR-318): marking a cabinet or corner unit as hung on the wall also sets its back in by
 * the project's rail gap, so the rail and its brackets fit behind it. Pure; never changes its input.
 */
import { t } from '@furniture-builder/i18n';
import { DEFAULT_MOUNT_HEIGHT, SCHEMA_VERSION } from './design';
import { listOf } from './listValues';
import type { Placement, Project, ProjectSettings } from './projectDoc';
import type { Design, Mm } from './types';

/** The rail gap when the project sets none: the user's pick (ADR-318), the inset the catalog's hung units use. */
export const RAIL_GAP_DEFAULT: Mm = 18;
/** Largest rail gap a project file may hold (ADR-318): a document bound, not a physical fact. */
export const RAIL_GAP_MAX: Mm = 100;

/** The rail gap of these settings (a project's or a definition list's); absent = `RAIL_GAP_DEFAULT`. */
export const railGapOf = (s: ProjectSettings | undefined): Mm => s?.railGap ?? RAIL_GAP_DEFAULT;

/**
 * The rail gap for one piece of a project (ADR-318): its definition list's when the list sets one (ADR-307), else the
 * project's, else `RAIL_GAP_DEFAULT`; the default too when there is no project or no such piece.
 */
export function pieceRailGap(project: Project | null | undefined, itemId: string | null): Mm {
  const it = project && itemId ? project.items.find((i) => i.id === itemId) : undefined;
  return (it && listOf(project!, it)?.settings?.railGap) ?? railGapOf(project?.settings);
}

/** Whether the piece can hang on a rail: cabinets and corner units (ADR-025, ADR-177). */
const canHang = (d: Design): boolean => d.product.kind === 'cabinet' || d.product.kind === 'corner';

/** The piece's back inset while it is wall-hung with an inset back; undefined otherwise (ADR-318 following). */
export function hungBackInset(d: Design): Mm | undefined {
  const p = d.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return undefined;
  return p.params.mount === 'wall' && p.params.back === 'inset' ? p.params.backInset : undefined;
}

/** The piece hung on the wall rail: mount wall, back set in by `gap`. Unchanged when it cannot hang or already is. */
export function withWallHung(d: Design, gap: Mm): Design {
  const p = d.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return d;
  const q = p.params;
  if (
    q.mount === 'wall' &&
    q.back === 'inset' &&
    q.backInset === gap &&
    q.mountHeight !== undefined
  )
    return d;
  const params = {
    ...q,
    mount: 'wall' as const,
    mountHeight: q.mountHeight ?? DEFAULT_MOUNT_HEIGHT,
    back: 'inset' as const,
    backInset: gap,
  };
  // A corner's mount is a design schemaVersion 7 field (ADR-177): saved at the current version, as the store does.
  const version = p.kind === 'corner' ? { schemaVersion: SCHEMA_VERSION } : {};
  return { ...d, ...version, product: { ...p, params } } as Design;
}

/** The piece standing on the floor again; its back is left as it is. Unchanged when it cannot hang or already stands. */
export function withFloorStanding(d: Design): Design {
  const p = d.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return d;
  if ((p.params.mount ?? 'floor') === 'floor') return d;
  const version = p.kind === 'corner' ? { schemaVersion: SCHEMA_VERSION } : {};
  return { ...d, ...version, product: { ...p, params: { ...p.params, mount: 'floor' } } } as Design;
}

/** Where a piece marked (un)hung stands in the room: floor ↔ wall at its mount height; on another piece unchanged. */
function placedFor(pl: Placement | undefined, d: Design): Placement | undefined {
  const p = d.product;
  if (pl?.kind === 'above' || (p.kind !== 'cabinet' && p.kind !== 'corner')) return pl;
  if (p.params.mount === 'wall') {
    // Already on the wall: its height is the user's, kept.
    return pl?.kind === 'wall'
      ? pl
      : { kind: 'wall', height: p.params.mountHeight ?? DEFAULT_MOUNT_HEIGHT };
  }
  return pl?.kind === 'floor' ? pl : { kind: 'floor' };
}

interface HangResult {
  project: Project;
  applied: string[];
  skipped: string[];
}

/**
 * Hang (or stand) the listed pieces (ADR-318): each cabinet or corner unit is marked with the project's rail gap (its
 * definition list's, when the list sets one, ADR-307); the other kinds are skipped with a reason. A piece on the floor
 * goes up to its mount height and a hung one comes down to the floor; a piece placed on another keeps its place. Pieces
 * already so are neither applied nor skipped. Never changes `project`.
 */
export function setWallHung(project: Project, ids: readonly string[], on: boolean): HangResult {
  const applied: string[] = [];
  const skipped: string[] = [];
  const items = project.items.map((it) => {
    if (!ids.includes(it.id)) return it;
    if (!canHang(it.design)) {
      skipped.push(t('{name} cannot hang on a wall rail', { name: it.design.name }));
      return it;
    }
    const gap = pieceRailGap(project, it.id);
    const design = on ? withWallHung(it.design, gap) : withFloorStanding(it.design);
    const placement = placedFor(it.placement, design);
    if (design === it.design && placement === it.placement) return it;
    applied.push(it.design.name);
    return { ...it, design, placement };
  });
  return { project: applied.length ? { ...project, items } : project, applied, skipped };
}
