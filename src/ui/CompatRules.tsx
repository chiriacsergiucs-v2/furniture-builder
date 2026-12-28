import { COMPAT_RULES } from '@furniture-builder/core/compat';
import { appliesText, severityText } from '@furniture-builder/core/compatText';
import { t, tr } from '@furniture-builder/i18n';
import { InfoTip } from './controls';

/**
 * Settings › Rules (ADR-100): every compatibility rule with its text, what it applies to and its severity, read from
 * the rule table. Read only; warnings never block export.
 */
export function CompatRules() {
  return (
    <section className="section compat-rules" aria-label={t('Rules')}>
      <div className="card-title">
        <span className="info-row">
          <span>{t('Rules')}</span>
          <InfoTip label={t('About the rules')} align="start">
            {t(
              'Compatibility rules used when snapping on the plan and in Checks. A refused snap is named while dragging; hold Alt (or turn Snap off) to place freely. Warnings never block export.',
            )}
          </InfoTip>
        </span>
      </div>
      <ul className="run-list">
        {COMPAT_RULES.map((r) => (
          <li key={r.id}>
            <span>
              <strong>{tr(r.name)}</strong>
              <span className="sub">{tr(r.text)}</span>
              <span className="sub">{t('Applies to: {list}', { list: appliesText(r) })}</span>
              <span className="sub">{severityText(r)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
