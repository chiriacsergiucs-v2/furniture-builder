import { useMemo, useState } from 'react';
import { insertVariant } from '@furniture-builder/core/catalog';
import type { ViewFamily } from '@furniture-builder/core/catalog/local';
import type { ProjectItem } from '@furniture-builder/core/project';
import {
  designEdited,
  ownWidth,
  placeKind,
  replaceOptions,
  type ReplaceOption,
} from '@furniture-builder/core/replace';
import { useDesign } from '../store/designStore';
import { ItemPicture, useCatalog } from './Catalog';
import { askConfirm } from './Confirm';
import { InfoTip, RowButton, Toggle } from './controls';
import { Dialog } from './Dialogs';
import { Icon } from './icons';
import { useProblem } from '../store/problemStore';
import { useUi } from '../store/uiStore';
import { t, tr } from '@furniture-builder/i18n';

/**
 * "Replace…" on the selected piece (ADR-098): the catalog items that stand the same way and have the same width;
 * "Show other widths" adds the rest. Picking one puts a fresh copy in the piece's place in one undo step and says
 * what changed; a new problem opens with its repairs (ADR-071). Opened from the piece's More actions menu (ADR-160).
 */
export function ReplaceDialog({ item, onClose }: { item: ProjectItem; onClose: () => void }) {
  const families = useCatalog();
  const width = useMemo(() => ownWidth(item.design), [item.design]);
  // A stacked piece gets same-width items only, so it has no "Show other widths" switch (G-102).
  const stacked = placeKind(item) === 'above';
  const [others, setOthers] = useState(false);
  // Built once per open dialog (ADR-004: sizes come from the built models).
  const options = useMemo(() => replaceOptions(item, families), [item, families]);
  const same = options.filter((o) => o.sameWidth);
  const shown = others ? options : same;
  const pick = async (o: ReplaceOption<ViewFamily>) => {
    const name = `${tr(o.family.name)}: ${tr(o.variant.name)}`;
    if (
      designEdited(item.design, families) &&
      !(await askConfirm(
        t(
          '“{name}” was edited after it was added. Its own changes go onto {target} where it has the same setting; the result lists what was kept and what was not. Position, turn, quantity, placement, zones and boards stay.',
          { name: tr(item.design.name), target: name },
        ),
        { confirmLabel: t('Replace') },
      ))
    )
      return;
    // Closed only once the confirm (if any) is accepted: Cancel returns to this dialog (F-08).
    onClose();
    const d = insertVariant(o.family, o.variant);
    if (!d) return;
    const report = useDesign.getState().replaceItem(item.id, d, { families });
    // Refused (a size-locked piece, ADR-122): say why.
    const why = useDesign.getState().notice;
    if (!report) return void (why && useUi.getState().setNotice({ ok: false, text: why }));
    useUi.getState().setNotice({ ok: !report.problems.length, text: report.text });
    const project = useDesign.getState().project;
    if (report.problems[0] && project) useProblem.getState().show(report.problems[0], project.id);
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Replace {name}', { name: tr(item.design.name) })}
      info={
        <InfoTip label={t('About replacing a piece')} align="start">
          {t(
            'The piece keeps its place, turn, quantity, placement, zones and boards; undo puts it back.',
          )}
        </InfoTip>
      }
    >
      <p className="hint">
        {others
          ? t('Items that stand the same way.')
          : t('Items that stand the same way and are {width} mm wide.', { width })}
      </p>
      {!stacked && <Toggle label={t('Show other widths')} checked={others} onChange={setOthers} />}
      {shown.length === 0 ? (
        <p className="empty center">
          <Icon name="info" />
          {others
            ? t('No catalog item stands the same way.')
            : stacked
              ? t('No catalog item has the same width.')
              : t(
                  'No catalog item has the same width. Switch on “Show other widths” to see the rest.',
                )}
        </p>
      ) : (
        <ul className="template-list replace-list" aria-label={t('Alternatives')}>
          {shown.map((o) => (
            <li key={`${o.family.id}:${o.variant.id}`}>
              <RowButton
                onClick={() => void pick(o)}
                media={
                  <ItemPicture
                    f={o.family}
                    v={o.variant}
                    className="thumb"
                    width={64}
                    height={44}
                    alt=""
                  />
                }
                heading={
                  <>
                    {tr(o.family.name)}: {tr(o.variant.name)}
                  </>
                }
                sub={t('{w} × {h} × {d} mm', { w: o.w, h: o.h, d: o.d })}
                subNum
              >
                {!o.sameWidth && <span className="sub">{t('Neighbours may need moving.')}</span>}
              </RowButton>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
