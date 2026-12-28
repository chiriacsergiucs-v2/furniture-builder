// ADR-166, ADR-210: the fields of a piece a variable can drive: its sizes, mount height, and every fixed size of a
// split. Pure.
import { offFloor } from '@furniture-builder/core/mount';
import { findInProduct, productRoots } from '@furniture-builder/core/design';
import { sizeFields } from '@furniture-builder/core/pieceSize';
import type { Design, Space } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';

function splits(s: Space, out: string[]): string[] {
  if (s.kind === 'split') {
    s.sizes.forEach((z, i) => z.mode === 'mm' && out.push(`split:${s.id}:${i}`));
    s.children.forEach((c) => splits(c, out));
  }
  return out;
}

export function designTargets(d: Design): string[] {
  const p = d.product;
  return [
    ...sizeFields(p).map((f) => f.key),
    ...((p.kind === 'cabinet' || p.kind === 'corner') && offFloor(p.params.mount)
      ? ['mountHeight']
      : []),
    ...productRoots(p).reduce<string[]>((all, r) => splits(r.root, all), []),
    // A binding whose field is gone stays listed, so it can be unbound.
    ...(d.bindings ?? []).map((b) => b.target),
  ].filter((x, i, all) => all.indexOf(x) === i);
}

/** A split's part is named with its direction and size, since several splits have a "Division 1". */
export function targetName(d: Design, target: string, label: string): string {
  const [kind, id, index] = target.split(':');
  if (kind !== 'split' || !id) return label;
  const s = findInProduct(d.product, id)?.space;
  const size = s?.kind === 'split' ? s.sizes[Number(index)] : undefined;
  if (s?.kind !== 'split' || size?.mode !== 'mm') return label;
  return `${label}, ${s.axis === 'x' ? t('left to right') : t('bottom to top')}, ${size.value} mm`;
}
