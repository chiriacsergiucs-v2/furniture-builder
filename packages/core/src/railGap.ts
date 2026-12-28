/**
 * The rail gap behind wall-hung pieces (ADR-318): its default, its bound and how a piece's gap is found. A leaf the
 * project model can read without joining the model import cycle (tests/core-boundary.test.ts): it names the project
 * only by the fields it reads.
 */
import type { Design, Mm } from './types';

/** The rail gap when the project sets none: the user's pick (ADR-318), the inset the catalog's hung units use. */
export const RAIL_GAP_DEFAULT: Mm = 18;
/** Largest rail gap a project file may hold (ADR-318): a document bound, not a physical fact. */
export const RAIL_GAP_MAX: Mm = 100;

interface GapSettings {
  railGap?: Mm;
}
interface GapProject {
  settings?: GapSettings;
  items: { id: string; list?: { id: string } }[];
  definitionLists?: { id: string; settings?: GapSettings }[];
}

/** The rail gap of these settings (a project's or a definition list's); absent = `RAIL_GAP_DEFAULT`. */
export const railGapOf = (s: GapSettings | undefined): Mm => s?.railGap ?? RAIL_GAP_DEFAULT;

/**
 * The rail gap for one piece of a project (ADR-318): its definition list's when the list sets one (ADR-307), else the
 * project's, else `RAIL_GAP_DEFAULT`; the default too when there is no project or no such piece.
 */
export function pieceRailGap(project: GapProject | null | undefined, itemId: string | null): Mm {
  const it = project && itemId ? project.items.find((i) => i.id === itemId) : undefined;
  const list = it?.list ? project!.definitionLists?.find((l) => l.id === it.list!.id) : undefined;
  return list?.settings?.railGap ?? railGapOf(project?.settings);
}

/** The piece's back inset while it is wall-hung with an inset back; undefined otherwise (ADR-318 following). */
export function hungBackInset(d: Design): Mm | undefined {
  const p = d.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return undefined;
  return p.params.mount === 'wall' && p.params.back === 'inset' ? p.params.backInset : undefined;
}
