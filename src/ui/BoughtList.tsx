import { boughtLine, type CutRow } from '@furniture-builder/core/cutlist';
import { t } from '@furniture-builder/i18n';

/** The bought parts a layout leaves out, named under it so none is missed (G-759). */
export function BoughtList({ rows }: { rows: CutRow[] }) {
  if (!rows.length) return null;
  return (
    <section aria-label={t('Bought, not cut')}>
      <h3 className="list-head">{t('Bought, not cut')}</h3>
      <ul>
        {rows.map((r) => (
          <li key={r.panelIds[0]}>{boughtLine(r)}</li>
        ))}
      </ul>
    </section>
  );
}
