// ADR-077, ADR-301, ADR-326: a typed edge band of a board (web src/ui/BoardBand.tsx). Nothing is filled in.
import {
  canonBand,
  draftOfBand,
  parseBandDraft,
  type BandDraft,
} from '@furniture-builder/core/bandDraft';
import {
  BAND_KINDS,
  BAND_MAX_ALLOWANCE,
  BAND_MAX_WIDTH,
  bandText,
  COMMON_BAND_THICKNESS,
  tenthsText,
} from '@furniture-builder/core/materials';
import type { EdgeBand, EdgeBandKind } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Choice, Commit, Line, Note } from './form';

export function BandEditor(props: {
  title: string;
  value: EdgeBand | undefined;
  /** What an unnamed band means. */
  empty: string;
  /** `undefined` removes the band. */
  onChange: (band: EdgeBand | undefined) => void;
}) {
  const { value } = props;
  const key = canonBand(value);
  const [typed, setTyped] = useState(() => ({ over: key, draft: draftOfBand(value) }));
  // Changed from outside (undo, a pick from a list): the fields show it.
  if (typed.over !== key) setTyped({ over: key, draft: draftOfBand(value) });
  const draft = typed.over === key ? typed.draft : draftOfBand(value);
  const parsed = parseBandDraft(draft);
  const set = (patch: Partial<BandDraft>) => {
    const next = { ...draft, ...patch };
    setTyped({ over: key, draft: next });
    if (!next.kind) return value && props.onChange(undefined);
    const r = parseBandDraft(next);
    if (r.band && canonBand(r.band) !== key) props.onChange(r.band);
  };
  const field = (
    k: Exclude<keyof BandDraft, 'kind'>,
    label: string,
    error: string,
    numeric = true,
  ) => (
    <>
      <Commit
        key={`${k}:${draft[k]}`}
        label={`${props.title}: ${label}`}
        value={draft[k]}
        onCommit={(text) => set({ [k]: numeric ? text.replace(',', '.') : text })}
      />
      {parsed.bad.has(k) && <Note>{error}</Note>}
    </>
  );
  const tenths = t('From 0.1 to 10 mm, one decimal.');
  const missing = {
    type: () => t('type'),
    thickness: () => t('thickness'),
    width: () => t('width'),
  };
  return (
    <>
      <Line>{`${props.title}: ${parsed.band ? bandText(parsed.band) : draft.kind ? '' : props.empty}`}</Line>
      <Choice<EdgeBandKind | ''>
        label={t('Band type')}
        value={draft.kind}
        options={[
          { value: '', label: t('Not named') },
          ...BAND_KINDS.map((k) => ({ value: k.value, label: tr(k.label) })),
        ]}
        onChange={(kind) => set({ kind })}
      />
      {draft.kind && (
        <>
          <Choice<number>
            label={t('Band thickness, common supplier sizes')}
            value={COMMON_BAND_THICKNESS.find((v) => tenthsText(v) === draft.thickness) ?? -1}
            options={COMMON_BAND_THICKNESS.map((v) => ({
              value: v,
              label: t('{n} mm', { n: tenthsText(v) }),
            }))}
            onChange={(v) => set({ thickness: tenthsText(v) })}
          />
          {field(
            'width',
            t('Band width (mm)'),
            t('Whole mm from 1 to {max}.', { max: BAND_MAX_WIDTH }),
          )}
          {field('thickness', t('Band thickness (mm)'), tenths)}
          {field('code', t('Band code (optional)'), '', false)}
          {field(
            'allowance',
            t('Trim allowance per edge (mm)'),
            t('Whole mm from 0 to {max}.', { max: BAND_MAX_ALLOWANCE }),
          )}
          <Note>
            {t(
              "Optional, from your band's datasheet. The app fills nothing in and checks nothing against them; they print on the cut sheet.",
            )}
          </Note>
          {field('thicknessTolerance', t('Thickness tolerance ± (mm)'), tenths)}
          {field('widthTolerance', t('Width tolerance ± (mm)'), tenths)}
          {field('overhang', t('Overhang to trim per side (mm)'), tenths)}
          {field('edgebander', t('Edgebander settings'), '', false)}
          {!parsed.band && parsed.missing.length > 0 && (
            <Note>
              {t('Enter the band {list} to name it.', {
                list: parsed.missing.map((w) => missing[w]()).join(t(' and ')),
              })}
            </Note>
          )}
        </>
      )}
    </>
  );
}
