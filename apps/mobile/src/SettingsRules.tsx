// ADR-035, ADR-326: the piece's warning limits (web ChecksGroup). Typical values the person can change.
import { RULE_DEFAULTS } from '@furniture-builder/core/rules';
import type { Design, RuleSettings } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { Note } from './form';
import { setRules } from './pieceSettings';
import { Fold, Mm, type Apply } from './SettingsFields';

export function WarningLimits({
  design,
  round,
  apply,
}: {
  design: Design;
  round: number;
  apply: Apply;
}) {
  const rules = design.settings?.rules;
  const field = (
    key: keyof RuleSettings,
    label: string,
    value: number,
    min: number,
    max: number,
  ) => (
    <Mm
      label={label}
      value={value}
      min={min}
      max={max}
      round={round}
      apply={apply}
      edit={(v) => setRules(design, { [key]: key === 'roomHeight' && !v ? undefined : v })}
    />
  );
  return (
    <Fold title={t('Warning limits')}>
      <Note>
        {t(
          'Typical values that raise warnings, never errors. Confirm them for your boards and hardware.',
        )}
      </Note>
      {field(
        'shelfSpan',
        t('Longest shelf (18 mm board)'),
        rules?.shelfSpan ?? RULE_DEFAULTS.shelfSpan,
        200,
        2000,
      )}
      {field(
        'doorMaxWidth',
        t('Widest single door'),
        rules?.doorMaxWidth ?? RULE_DEFAULTS.doorMaxWidth,
        200,
        1500,
      )}
      {field(
        'hangerDepth',
        t('Depth for hangers'),
        rules?.hangerDepth ?? RULE_DEFAULTS.hangerDepth,
        200,
        1000,
      )}
      {field('roomHeight', t('Room height (0 = not checked)'), rules?.roomHeight ?? 0, 0, 6000)}
      <Note>{t('For the stand-up check when a tall piece is built lying down.')}</Note>
    </Fold>
  );
}
