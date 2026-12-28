// The parts of a piece for a Part choice (ADR-163), shared by the web and native Material controls.
import { t, tr } from '@furniture-builder/i18n';
import { buildModel } from './build';
import type { Design } from './types';

/** "Shelf (2)" when a label repeats. */
export function partRows(d: Design) {
  const model = buildModel(d);
  const mats = new Map(d.materials.map((m) => [m.id, m]));
  const seen = new Map<string, number>();
  return model.panels.map((p) => {
    const n = (seen.get(p.label) ?? 0) + 1;
    seen.set(p.label, n);
    const m = mats.get(p.materialId);
    const name = n > 1 ? `${tr(p.label)} (${n})` : tr(p.label);
    return {
      id: p.id,
      label: m ? `${name} — ${t('{name}, {t} mm', { name: tr(m.name), t: m.thickness })}` : name,
      materialId: p.materialId,
    };
  });
}
