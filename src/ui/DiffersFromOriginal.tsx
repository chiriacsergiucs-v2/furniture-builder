import { useMemo } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import { differsFromOriginal } from '@furniture-builder/core/ownEdits';
import type { ProjectItem } from '@furniture-builder/core/projectDoc';
import { useCatalog } from './Catalog';

/**
 * "Differs from original (N)" (G-620): a folded list of the settings the piece changed from the catalog item it was
 * taken from, from its own edits (`ownEdits`, ADR-124); nothing when it changed nothing or is the user's own design.
 */
export function DiffersFromOriginal({ item }: { item: Pick<ProjectItem, 'design' | 'ref'> }) {
  const families = useCatalog();
  const { design, ref } = item;
  const diffs = useMemo(
    () => differsFromOriginal({ design, ref }, families),
    [design, ref, families],
  );
  if (!diffs.length) return null;
  return (
    <details className="hint differs-from-original">
      <summary>{t('Differs from original ({n})', { n: diffs.length })}</summary>
      <ul aria-label={t('Differs from original')}>
        {diffs.map((d) => (
          <li key={d.path}>{tr(d.label)}</li>
        ))}
      </ul>
    </details>
  );
}
