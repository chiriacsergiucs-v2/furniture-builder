/** What a merge of two cabinets (ADR-047) does with the space ids of the two interiors. */
import { newId } from './design';
import type { CabinetParams, Design, Space } from './types';

const spaceIds = (s: Space, out: string[] = []): string[] => {
  out.push(s.id);
  if (s.kind === 'split') s.children.forEach((c) => spaceIds(c, out));
  return out;
};

const renamed = (s: Space, ids: ReadonlyMap<string, string>): Space => {
  const id = ids.get(s.id) ?? s.id;
  return s.kind === 'split'
    ? { ...s, id, children: s.children.map((c) => renamed(c, ids)) }
    : { ...s, id };
};

const cabinet = (d: Design) =>
  d.product as Design['product'] & { kind: 'cabinet'; params: CabinetParams };

/** New ids for the right piece's spaces that the left piece also uses (a duplicated piece keeps its space ids). */
export function rightSpaceIds(l: Design, r: Design): Map<string, string> {
  const taken = new Set(spaceIds(cabinet(l).params.interior));
  return new Map(
    spaceIds(cabinet(r).params.interior)
      .filter((id) => taken.has(id))
      .map((id) => [id, newId()]),
  );
}

export const rightInterior = (r: Design, ids: ReadonlyMap<string, string>): Space =>
  renamed(structuredClone(cabinet(r).params.interior), ids);
