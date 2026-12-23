/**
 * Fill the room beyond the kitchen (G-446): which catalog pieces fill a wall for a room type. A bedroom's walls get
 * wardrobes; a home office's get bookcases, with a desk on its longest stretch. Every piece starts from its catalog
 * template and takes the slot's width; sizes left out are the template's own. Pure.
 */
import { renew, templates } from './design';
import { buildModel } from './build';
import { door, even, hanging, splitX } from './catalog/helpers';
import { exactSplit, MAX_PIECES, type Candidate, type Slot, type WallInput } from './wallfill';
import type { Design, Mm, Space } from './types';

/** What a room is filled for; absent = a kitchen, as before. */
export type RoomUse = 'kitchen' | 'bedroom' | 'office';
export type Family = NonNullable<Slot['family']>;

const template = (id: string): Design => templates.find((x) => x.id === id)!.create();
const TEMPLATE: Record<Family, string> = {
  wardrobe: 'wardrobe',
  bookcase: 'bookcase',
  desk: 'desk-pedestal',
};
const NAME: Record<Family, string> = { wardrobe: 'Wardrobe', bookcase: 'Bookcase', desk: 'Desk' };

/** The cabinet family a room type's walls are filled with. */
const wallFamily = (use: Exclude<RoomUse, 'kitchen'>): Family =>
  use === 'bedroom' ? 'wardrobe' : 'bookcase';

/** The template's own depth and height, the starting values of the wizard's fields for this room type. */
export function familySize(use: Exclude<RoomUse, 'kitchen'>): { depth: Mm; height: Mm } {
  const p = template(TEMPLATE[wallFamily(use)]).product;
  return p.kind === 'cabinet'
    ? { depth: p.params.depth, height: p.params.height }
    : { depth: 0, height: 0 };
}

/** The desk template's width: a desk keeps it. */
const deskWidth = (): Mm => {
  const p = template(TEMPLATE.desk).product;
  return p.kind === 'desk' ? p.params.width : 0;
};

/** Warnings another inside avoids: a sagging shelf or rail, a door wider than the guidance (ADR-035). */
const AVOID = new Set(['shelf-span', 'door-wide']);

/** The piece for a slot that names a family: its template at the slot's width, with the first inside that fits it. */
export function familyPiece(slot: Slot & { family: Family }, input: WallInput): Design {
  const made = template(TEMPLATE[slot.family]);
  const prod = made.product;
  if (prod.kind !== 'cabinet') return made;
  const inner = prod.params.interior;
  const sized = (interior: Space): Design => ({
    ...made,
    name: `${NAME[slot.family]} ${slot.width}`,
    product: {
      ...prod,
      params: {
        ...prod.params,
        width: slot.width,
        depth: input.tallDepth ?? input.depth,
        height: input.tallHeight ?? prod.params.height,
        interior,
      },
    },
  });
  // Half as many doors and one section for a narrow wardrobe; two bays for a wide bookcase.
  const tries: Space[] =
    slot.family === 'wardrobe'
      ? slot.width < 600
        ? [hanging(door(1)), inner]
        : [inner, splitX(even(2), [hanging(door(2)), hanging(door(2))])]
      : [inner, splitX(even(2), [renew(inner), renew(inner)])];
  let last = sized(tries[0]);
  for (const s of tries) {
    last = sized(s);
    if (!buildModel(last).diagnostics.some((d) => AVOID.has(d.code) || d.severity === 'error'))
      return last;
  }
  return last;
}

/** Widths near this rank first: the middle of the default range. */
const NEAR: Mm = 900;

/**
 * Every even split of `input.width` into the family's pieces within the width range, unranked, as `candidates()` gives
 * for a kitchen. `desk`: the stretch also takes a desk, at its left end, when it fits; those rank first.
 */
export function familyCandidates(
  use: Exclude<RoomUse, 'kitchen'>,
  input: WallInput,
  min: Mm,
  max: Mm,
  desk: boolean,
): Candidate[] {
  const family = wallFamily(use);
  const splits = (total: Mm, lead: Slot[]): Candidate[] => {
    const out: Candidate[] = [];
    for (let n = Math.max(1, Math.ceil(total / max)); n <= Math.floor(total / min); n++) {
      if (n + lead.length > MAX_PIECES) break;
      const widths = exactSplit(total, n);
      const slots: Slot[] = [
        ...lead,
        ...widths.map((width): Slot => ({ kind: 'tall', width, family })),
      ];
      const each = Math.floor(total / n);
      out.push({
        slots,
        score: [
          desk && !lead.length ? 1 : 0,
          Math.round(Math.abs(each - NEAR) / 50),
          total % n === 0 ? 0 : 1,
          n,
        ],
        signature: `${lead.length ? 'desk|' : ''}${family}|${widths.join(',')}`,
      });
    }
    return out;
  };
  const out = splits(input.width, []);
  if (desk) {
    const width = deskWidth();
    out.push(
      ...splits(input.width - width, [{ kind: 'shelves', width, family: 'desk' }]),
      ...(input.width === width
        ? [
            {
              slots: [{ kind: 'shelves' as const, width, family: 'desk' as const }],
              score: [0, 0, 0, 1],
              signature: 'desk',
            },
          ]
        : []),
    );
  }
  return out;
}
