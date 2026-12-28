// ADR-326: the lists and template edits behind the native Catalog. Sizes, parts and checks come from the built model
// (ADR-004). No screen code, so the root tests can cover it.
import { buildModel } from '@furniture-builder/core/build';
import {
  catalogFamilies,
  functionLabel,
  FUNCTIONS,
  insertable,
  insertVariant,
  type CatalogVariant,
  ROOM_LABEL,
  ROOMS,
  type FunctionGroup,
  type Room,
} from '@furniture-builder/core/catalog';
import {
  shadowOf,
  templateFromDesign,
  templateProblemText,
  validateLocalTemplate,
  type LocalTemplate,
  type ViewFamily,
} from '@furniture-builder/core/catalog/local';
import { VARIANT_RO } from '@furniture-builder/core/catalog/ro';
import { newId } from '@furniture-builder/core/design';
import { snapshotSvg } from '@furniture-builder/core/snapshot';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';

/** An item matches when its family or item name, Romanian name or an alias holds the text (as the web app). */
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

export interface Filter {
  q: string;
  /** '' = every room; 'other' also keeps families with no room. */
  room: Room | '';
  fn: FunctionGroup | '';
  /** Only families with an item that opens right away. */
  ready: boolean;
}

export const NO_FILTER: Filter = { q: '', room: '', fn: '', ready: false };

export function filterFamilies(families: ViewFamily[], f: Filter): ViewFamily[] {
  const q = f.q.trim().toLowerCase();
  return families.filter(
    (x) =>
      (!f.room || x.rooms.includes(f.room) || (f.room === 'other' && !x.rooms.length)) &&
      (!f.fn || x.function === f.fn) &&
      x.variants.some((v) => matches(x, v, q) && (!f.ready || insertable(v))),
  );
}

export type Grouping = 'room' | 'type';

export interface Group {
  key: string;
  label: string;
  items: { family: ViewFamily; also?: boolean }[];
}

/** By room a family is listed under every room it carries, its own rooms' families first; by type once (web). */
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
      .sort((a, b) => Number(a.also) - Number(b.also)),
  }));
  const other = families.filter((f) => !f.rooms.length);
  if (other.length)
    groups.find((g) => g.key === 'other')!.items.push(...other.map((family) => ({ family })));
  return groups.filter((g) => g.items.length);
}

export const highlighted = (families: ViewFamily[], query: string): ViewFamily[] => {
  const q = query.trim().toLowerCase();
  return families.filter((f) => f.variants.some((v) => v.highlight && matches(f, v, q)));
};

interface Facts {
  svg: string;
  size: string;
  parts: number;
  errors: number;
  warnings: number;
}

const built = new WeakMap<CatalogVariant, Facts>();

/** A variant's picture, size, part count and checks; null when it cannot be built yet. Built once per variant. */
export function variantFacts(f: ViewFamily, v: CatalogVariant): Facts | null {
  if (!insertable(v)) return null;
  const had = built.get(v);
  if (had) return had;
  const d = insertVariant(f, v)!;
  const m = buildModel(d);
  const errors = m.diagnostics.filter((x) => x.severity === 'error').length;
  const facts = {
    svg: snapshotSvg(m, d.materials, 240, true),
    size: `${m.bounds.w} × ${m.bounds.h} × ${m.bounds.d}`,
    parts: m.panels.length,
    errors,
    warnings: m.diagnostics.length - errors,
  };
  built.set(v, facts);
  return facts;
}

export interface TemplateMeta {
  name: string;
  room: Room;
  function: FunctionGroup;
}

/** A new template from a piece (ADR-107), or why it cannot be one, in the person's words. */
export function newTemplate(
  design: Design,
  meta: TemplateMeta,
): { template: LocalTemplate } | { error: string } {
  const name = meta.name.trim();
  if (!name) return { error: t('Give the template a name.') };
  const template = templateFromDesign(design, {
    name,
    function: meta.function,
    rooms: [meta.room],
  });
  const [problem] = validateLocalTemplate(template);
  return problem
    ? {
        error: t('This piece cannot be saved as a template. {why}', {
          why: templateProblemText(problem),
        }),
      }
    : { template };
}

/** What Edit template starts from: a copy of the phone's template, else a new copy of the built-in family. */
export function draftOf(family: ViewFamily, locals: LocalTemplate[]): LocalTemplate | undefined {
  const local = locals.find((x) => x.id === family.localId);
  if (local) return structuredClone(local);
  const shipped = catalogFamilies.find((x) => x.id === family.id);
  return shipped && shadowOf(shipped);
}

/** The draft as its next revision (ADR-096): one save, one revision. */
export const nextRevision = (x: LocalTemplate, now = new Date().toISOString()): LocalTemplate => ({
  ...x,
  revision: x.revision + 1,
  updatedAt: now,
});

type Variant = LocalTemplate['family']['variants'][number];

const withVariants = (x: LocalTemplate, variants: Variant[]): LocalTemplate => ({
  ...x,
  family: { ...x.family, variants },
});

export const patchVariant = (x: LocalTemplate, i: number, patch: Partial<Variant>) =>
  withVariants(
    x,
    x.family.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)),
  );

export function moveVariant(x: LocalTemplate, i: number, by: -1 | 1): LocalTemplate {
  const list = [...x.family.variants];
  const j = i + by;
  if (j < 0 || j >= list.length) return x;
  [list[i], list[j]] = [list[j]!, list[i]!];
  return withVariants(x, list);
}

export function duplicateVariant(x: LocalTemplate, i: number): LocalTemplate {
  const v = x.family.variants[i]!;
  return withVariants(x, [
    ...x.family.variants,
    { ...structuredClone(v), id: `own-${newId()}`, name: t('{name} (copy)', { name: v.name }) },
  ]);
}

export const removeVariant = (x: LocalTemplate, i: number) =>
  withVariants(
    x,
    x.family.variants.filter((_, j) => j !== i),
  );

/** The open piece as a variant's design. Only a piece built the family's way (`root`) may take its place. */
export const designVariant = (x: LocalTemplate, i: number, design: Design) =>
  design.product.kind === x.family.root
    ? patchVariant(x, i, { design: structuredClone({ ...design, catalog: undefined }) })
    : x;

export const commaList = (text: string) =>
  text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
export const lineList = (text: string) =>
  text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
