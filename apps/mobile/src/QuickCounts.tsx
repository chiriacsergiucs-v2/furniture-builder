// The counts of the selected space as − N + (ADR-084): dividers, shelves, drawers, doors.
import { countRows, stepCount, stepDrops, type CountKey } from '@furniture-builder/core/counts';
import { findInProduct } from '@furniture-builder/core/design';
import { t } from '@furniture-builder/i18n';
import { updateSpace } from './edit';
import { Stepper, type Editor } from './editorParts';
import { confirm } from './projectFields';

export function QuickCounts({ edit, id, keys }: { edit: Editor; id: string; keys: CountKey[] }) {
  const { design } = edit;
  return countRows(design.product, id)
    .filter((r) => keys.includes(r.key))
    .map((r) => {
      const step = (delta: 1 | -1) => {
        const go = () =>
          edit.run((d) => updateSpace(d, r.target, (s) => stepCount(s, r.key, delta)));
        // "−" on dividers that would drop a part holding something asks first (ADR-246, ADR-249).
        const space = findInProduct(design.product, r.target)?.space;
        const drops = space ? stepDrops(space, r.key, delta) : null;
        if (!drops) return go();
        confirm(
          drops === 'last'
            ? t('Remove the last parts and what is in them?')
            : t('Remove the dividers? Only the first part keeps what is in it.'),
          t('Remove'),
          go,
        );
      };
      const what = r.label.toLowerCase();
      return (
        <Stepper
          key={r.key}
          label={r.label}
          value={r.value}
          min={r.min}
          max={r.max}
          fewer={t('Fewer {what}', { what })}
          more={t('More {what}', { what })}
          spoken={t('{what}: {n}', { what: r.label, n: r.value })}
          onStep={step}
        />
      );
    });
}
