// The parts of a piece for a Part choice (ADR-163), shared by the web and native Material controls.
import { commonPanelCheck, commonTopRole } from './common';
import type { Project } from './projectDoc';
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

/**
 * The project's common tops and bottoms as parts of the Material control (ADR-329): the board is the leftmost member's
 * (not chosen here), only the panel's own edge band is set. One that is not built is not listed.
 */
export function commonPartRows(project: Project) {
  return (project.common ?? []).flatMap((c) => {
    const plan = commonPanelCheck(project, c.itemIds, c.kind);
    const design = plan.reason
      ? undefined
      : project.items.find((i) => i.id === plan.ids[0])?.design;
    if (!design) return [];
    const role = c.kind === 'top' ? commonTopRole(design) : 'bottom';
    const panel = buildModel(design).panels.find((p) => p.role === role);
    const material = design.materials.find((m) => m.id === panel?.materialId);
    if (!material) return [];
    const names = c.itemIds
      .map((id) => project.items.find((i) => i.id === id)?.design.name)
      .flatMap((n) => (n ? [tr(n)] : []))
      .join(', ');
    return [
      {
        id: `common:${c.id}`,
        label: `${c.kind === 'top' ? t('Common top') : t('Common bottom')} — ${names}`,
        materialId: '',
        material,
        common: c,
      },
    ];
  });
}
