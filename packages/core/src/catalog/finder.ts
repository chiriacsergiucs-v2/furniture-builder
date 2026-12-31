// The catalog's pure search, filter and grouping rules, the same in the web app and on the phone (ADR-291, ADR-326).
import { tr } from '@furniture-builder/i18n';
import {
  functionLabel,
  FUNCTIONS,
  insertable,
  ROOM_LABEL,
  ROOMS,
  type CatalogVariant,
  type FunctionGroup,
  type Room,
} from './index';
import type { ViewFamily } from './local';
import { VARIANT_RO } from './ro';

/** An item matches the search when its family or item name, Romanian name or an alias holds the text. */
export const matches = (f: ViewFamily, v: CatalogVariant, q: string) =>
  !q ||
  [
    f.name,
    f.nameRo,
    ...f.aliases,
    v.name,
    VARIANT_RO[v.id] ?? '',
    tr(f.name),
    tr(v.name),
    ...f.aliases.map((a) => tr(a)),
  ].some((s) => s.toLowerCase().includes(q));

export interface FinderFilter {
  /** The search text, trimmed and lower-cased. */
  q: string;
  /** '' = every room; 'other' also keeps families with no room. */
  room: Room | '';
  /** '' = every type. */
  fn: FunctionGroup | '';
  /** Only families with an item that opens right away. */
  ready: boolean;
}

export const NO_FILTER: FinderFilter = { q: '', room: '', fn: '', ready: false };

/** Each family once (never once per room, unlike the grouped page), in catalog order, when it passes every filter. */
export function finderFamilies(families: ViewFamily[], f: FinderFilter): ViewFamily[] {
  return families.filter(
    (fam) =>
      (!f.room || fam.rooms.includes(f.room) || (f.room === 'other' && !fam.rooms.length)) &&
      (!f.fn || fam.function === f.fn) &&
      fam.variants.some((v) => matches(fam, v, f.q) && (!f.ready || insertable(v))),
  );
}

export type Grouping = 'room' | 'type';

export interface Group {
  key: string;
  label: string;
  items: { family: ViewFamily; also?: boolean }[];
}

/** Room view lists a family under every room it carries (badged "also" after the first); Type view once. */
export function groupFamilies(families: ViewFamily[], by: Grouping): Group[] {
  if (by === 'type')
    return FUNCTIONS.map((fn) => ({
      key: fn,
      label: functionLabel(fn),
      items: families.filter((f) => f.function === fn).map((family) => ({ family })),
    })).filter((g) => g.items.length);
  const groups: Group[] = ROOMS.map((r) => ({
    key: r,
    label: tr(ROOM_LABEL[r]),
    items: families
      .filter((f) => f.rooms.includes(r))
      .map((family) => ({ family, also: family.rooms[0] !== r }))
      // The room's own families first; those whose main room is elsewhere follow ("also" here).
      .sort((a, b) => Number(a.also) - Number(b.also)),
  }));
  const other = families.filter((f) => !f.rooms.length);
  if (other.length)
    groups.find((g) => g.key === 'other')!.items.push(...other.map((family) => ({ family })));
  return groups.filter((g) => g.items.length);
}
