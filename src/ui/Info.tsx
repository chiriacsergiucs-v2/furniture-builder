import { useState } from 'react';
import { FEATURES, type FeatureDomain } from '@furniture-builder/core/features';
import { t } from '@furniture-builder/i18n';
import { Icon } from './icons';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';

function count(d: FeatureDomain): number {
  return (d.features?.length ?? 0) + (d.children ?? []).reduce((n, c) => n + count(c), 0);
}

function Domain({ d, open }: { d: FeatureDomain; open: boolean }) {
  return (
    <details className="info-domain" open={open}>
      <summary>
        {t(d.name)} <span className="count">{count(d)}</span>
      </summary>
      {d.features && (
        <ul>
          {d.features.map((f) => (
            <li key={f.name}>
              <strong>{t(f.name)}</strong>
              {f.detail && <> — {t(f.detail)}</>}{' '}
              <small className="hint adr-ids">{f.adrs.join(', ')}</small>
            </li>
          ))}
        </ul>
      )}
      {d.children?.map((c) => (
        <Domain key={c.name} d={c} open={open} />
      ))}
    </details>
  );
}

/**
 * Information and guides (ADR-158): what the app can do, as a tree of domains with each feature's ADRs. Domains
 * start open on a wide screen and closed on a phone.
 */
/** `designOpen`: Back to the editor only when there is a design to go back to (ADR-120 item 5, ADR-266). */
export function InfoPage({
  onDone,
  designOpen = true,
  onGaps,
}: {
  onDone: () => void;
  designOpen?: boolean;
  /** Opens the Gaps page (ADR-101); the button shows only when this is given. */
  onGaps?: () => void;
}) {
  const wide = !useMediaQuery(PHONE);
  // The ADR numbers are for the people who build the app; they stay out of the way until asked for.
  const [showAdrs, setShowAdrs] = useState(false);
  const total = FEATURES.reduce((n, d) => n + count(d), 0);
  return (
    <main
      className={`catalog-page info-page${showAdrs ? ' show-adrs' : ''}`}
      aria-label={t('Information and guides')}
    >
      <header className="catalog-head">
        <div>
          <h1>{t('Information and guides')}</h1>
          <p className="hint">
            {t(
              'What this version of the app can do: {n|# feature|# features}, grouped by domain.',
              {
                n: total,
              },
            )}
          </p>
        </div>
        <a
          className="btn outline"
          href={`${import.meta.env.BASE_URL}third-party-licences.txt`}
          target="_blank"
          rel="noreferrer"
        >
          {t('Third-party licences')}
        </a>
        {onGaps && (
          <button type="button" className="btn outline" onClick={onGaps}>
            <Icon name="alert-triangle" className="sm" />
            {t('Gaps')} <small>{t('what is not built yet')}</small>
          </button>
        )}
        {designOpen && (
          <button type="button" className="btn outline" onClick={onDone}>
            <Icon name="chevron-left" className="sm" />
            {t('Back to the editor')}
          </button>
        )}
      </header>
      <section aria-labelledby="info-features">
        <h2 id="info-features">{t('Features')}</h2>
        <label className="toggle info-adrs">
          <input
            type="checkbox"
            checked={showAdrs}
            onChange={(e) => setShowAdrs(e.target.checked)}
          />
          {t('Show ADR numbers')}
        </label>
        {FEATURES.map((d) => (
          <Domain key={d.name} d={d} open={wide} />
        ))}
      </section>
    </main>
  );
}
