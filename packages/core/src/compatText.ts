// Each compatibility rule's "applies to" and severity in words (ADR-100), read from the rule table.
import { t, tr } from '@furniture-builder/i18n';
import { functionLabel } from './catalog';
import type { CompatRule } from './compat';

const KIND_LABEL: Record<string, string> = {
  get cabinet() {
    return t('cabinets');
  },
  get corner() {
    return t('corner units');
  },
  get desk() {
    return t('desks');
  },
  get panel() {
    return t('panels');
  },
  get frame() {
    return t('frames');
  },
  get panels() {
    return t('panel sets');
  },
};
const PLACEMENT_LABEL: Record<string, string> = {
  get floor() {
    return t('on the floor');
  },
  get wall() {
    return t('on the wall');
  },
  get above() {
    return t('on another piece');
  },
};

/** "Applies to" in words, from the rule's data. */
export function appliesText(r: CompatRule): string {
  const a = r.appliesTo;
  const parts = [
    a.productKinds
      ? a.productKinds.map((k) => KIND_LABEL[k] ?? k).join(t(' and '))
      : t('any piece'),
    a.functions
      ? t('in {list}', { list: a.functions.map((f) => functionLabel(f)).join(', ') })
      : '',
    a.placements ? a.placements.map((p) => PLACEMENT_LABEL[p]).join(t(' or ')) : '',
    a.when ? tr(a.when) : '',
  ];
  return parts.filter(Boolean).join(', ');
}

/** Severity and where it runs, in words. */
export function severityText(r: CompatRule): string {
  const snap = r.where.includes('snap'),
    checks = r.where.includes('checks');
  if (r.severity === 'refuse')
    return checks ? t('Refuses a snap; a warning in Checks') : t('Refuses a snap');
  if (snap && checks) return t('Named in the snap preview; a warning in Checks');
  if (snap) return t('Named in the snap preview');
  return checks ? t('A warning in Checks') : '';
}
