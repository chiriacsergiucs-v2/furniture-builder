// ADR-326: Settings of the open piece (ADR-080): construction, drawers, boards, lists and the fastener list.
import {
  fastenerCounts,
  fastenerPerOk,
  JOINTS,
  type JointInfo,
} from '@furniture-builder/core/fasteners';
import { buildModel } from '@furniture-builder/core/build';
import type { CabinetParams } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { phone } from './device';
import type { Edit } from './edit';
import { Choice, Commit, Heading, Note, Page, Status } from './form';
import { patchCabinet, whole } from './pieceSettings';
import { Boards } from './SettingsBoards';
import { Mm } from './SettingsFields';
import { CornerSettings, DeskSettings, Drawers, Mounting } from './SettingsKinds';
import type { PlaceProps } from './places';
import { fastenerOf, saveFastener } from './savedData';

export default function SettingsPlace({ design, update }: PlaceProps) {
  const model = useMemo(() => buildModel(design), [design]);
  const counts = useMemo(
    () => new Map(fastenerCounts(model).map((c) => [c.joint, c.count])),
    [model],
  );
  return (
    <Page>
      <PieceSettings design={design} update={update} />

      <Heading>{t('Fasteners')}</Heading>
      <Note>
        {t(
          'Name what you fix each joint type with and how many per joint. The app counts the joints from the model as guidance; it never chooses a screw, dowel, length or spacing.',
        )}
      </Note>
      {JOINTS.map((j) => (
        <Fastener key={j.id} joint={j} count={counts.get(j.id) ?? 0} />
      ))}
    </Page>
  );
}

/** A piece's own settings: construction by its kind, drawers, boards and lists. Also used on a template's design. */
export function PieceSettings({ design, update }: Pick<PlaceProps, 'design' | 'update'>) {
  const [errors, setErrors] = useState<string[]>([]);
  // A refused value leaves the field: it is made again from the stored one.
  const [round, setRound] = useState(0);
  const apply = (edit: Edit) => {
    setRound((n) => n + 1);
    if (!edit.ok) return setErrors(edit.errors);
    setErrors([]);
    if (JSON.stringify(edit.design) !== JSON.stringify(design)) update(edit.design);
  };
  const p = design.product.kind === 'cabinet' ? design.product.params : undefined;
  const kind = design.product.kind;

  const set = (patch: Partial<CabinetParams>) => apply(patchCabinet(design, patch));
  const number = (
    key: keyof CabinetParams,
    label: string,
    value: number,
    min: number,
    max: number,
  ) => (
    <Mm
      key={`${design.id}:${key}`}
      label={label}
      value={value}
      min={min}
      max={max}
      round={round}
      apply={apply}
      edit={(v) => patchCabinet(design, { [key]: v })}
    />
  );
  const none = { value: 'none' as const, label: t('None') };
  const fields = { design, round, apply };

  return (
    <>
      <Status text={errors.join('. ') || undefined} error />
      {p ? (
        <>
          {p.topKind !== 'none' && (
            <Choice
              label={t('Top@@panel')}
              value={p.top}
              options={[
                { value: 'over', label: t('On the sides') },
                { value: 'between', label: t('Between sides') },
              ]}
              onChange={(top) => set({ top })}
            />
          )}
          <Choice<'panel' | 'rails' | 'none'>
            label={t('Top made of')}
            value={p.topKind ?? 'panel'}
            options={[
              { value: 'panel', label: t('A full panel') },
              { value: 'rails', label: t('Two rails') },
              none,
            ]}
            onChange={(topKind) => set({ topKind })}
          />
          {p.topKind === 'rails' &&
            number('railDepth', t('Rail depth'), p.railDepth ?? 100, 30, 300)}
          <Choice<'between' | 'under' | 'none'>
            label={t('Bottom')}
            value={p.bottom ?? 'between'}
            options={[
              { value: 'between', label: t('Between sides') },
              { value: 'under', label: t('Under the sides') },
              none,
            ]}
            onChange={(bottom) => set({ bottom })}
          />
          <Choice<CabinetParams['back'] | 'both'>
            label={t('Back@@panel')}
            value={p.twoFaced ? 'both' : p.back}
            options={[
              { value: 'applied', label: t('Nailed on') },
              { value: 'inset', label: t('Set in') },
              none,
              { value: 'both', label: t('Open both sides') },
            ]}
            onChange={(v) =>
              set(
                v === 'both' ? { back: 'none', twoFaced: true } : { back: v, twoFaced: undefined },
              )
            }
          />
          {p.back === 'inset' &&
            number('backInset', t('Back set in from rear'), p.backInset, 0, 100)}
          {p.mount !== 'wall' && number('plinthHeight', t('Plinth height'), p.plinthHeight, 0, 250)}
          {p.mount !== 'wall' &&
            p.plinthHeight > 0 &&
            number('plinthSetback', t('Plinth set back'), p.plinthSetback, 0, 200)}
          <Choice
            label={t('Doors and drawer fronts')}
            value={p.frontStyle ?? 'overlay'}
            options={[
              { value: 'overlay', label: t('Overlay') },
              { value: 'half', label: t('Half overlay') },
              { value: 'inset', label: t('Inset') },
            ]}
            onChange={(frontStyle) => set({ frontStyle })}
          />
          {number(
            'frontGap',
            p.frontStyle === 'inset' ? t('Gap around fronts') : t('Gap between fronts'),
            p.frontGap,
            0,
            10,
          )}
          {number('shelfSetback', t('Shelf set back'), p.shelfSetback, 0, 100)}
          {number(
            'shelfClearance',
            t('Adjustable shelf gap, each side'),
            p.shelfClearance ?? 1,
            0,
            5,
          )}
          {number('pinRowSetback', t('Pin rows from edges'), p.pinRowSetback ?? 37, 20, 100)}
        </>
      ) : (
        kind !== 'desk' &&
        kind !== 'corner' && (
          <Note>{t('Construction settings of this kind of piece are in the web app.')}</Note>
        )
      )}
      <Mounting {...fields} />
      <DeskSettings {...fields} />
      <CornerSettings {...fields} />
      <Drawers {...fields} />
      <Boards {...fields} />
    </>
  );
}

function Fastener({ joint, count }: { joint: JointInfo; count: number }) {
  const [saved, setSaved] = useState(() => fastenerOf(phone, joint.id));
  const [failed, setFailed] = useState(false);
  const save = (name: string, per: number) => {
    const ok = (!name.trim() || fastenerPerOk(per)) && saveFastener(phone, joint.id, name, per);
    setFailed(!ok);
    if (ok) setSaved(fastenerOf(phone, joint.id));
  };
  const title = tr(joint.title);
  return (
    <>
      <Note>{`${title}: ${count}`}</Note>
      <Commit
        key={`name:${saved?.name}`}
        label={t('Fixing for {joint}', { joint: title })}
        value={saved?.name ?? ''}
        onCommit={(name) => save(name, saved?.per ?? 1)}
      />
      {saved && (
        <Commit
          key={`per:${saved.per}`}
          label={t('Per joint: {joint}', { joint: title })}
          value={String(saved.per)}
          number
          onCommit={(text) => save(saved.name, whole(text))}
        />
      )}
      <Status
        text={failed ? t('The fastener could not be saved on this device.') : undefined}
        error
      />
    </>
  );
}
