// ADR-326: Settings of the open piece (ADR-080): construction, boards, saw cut and the fastener list.
import {
  fastenerCounts,
  fastenerPerOk,
  JOINTS,
  type JointInfo,
} from '@furniture-builder/core/fasteners';
import { buildModel } from '@furniture-builder/core/build';
import { kerfOf } from '@furniture-builder/core/design';
import type { CabinetParams } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { Fragment, useMemo, useState } from 'react';
import { Button } from './Button';
import { phone } from './device';
import type { Edit } from './edit';
import { Choice, Commit, Heading, Note, Page, Status } from './form';
import { patchBoard, patchCabinet, setCabinetNumber, setKerf, whole } from './pieceSettings';
import type { PlaceProps } from './places';
import { fastenerOf, saveFastener } from './savedData';

export default function SettingsPlace({ design, update }: PlaceProps) {
  const [errors, setErrors] = useState<string[]>([]);
  // A refused value leaves the field: it is made again from the stored one.
  const [round, setRound] = useState(0);
  const apply = (edit: Edit) => {
    setRound((n) => n + 1);
    if (!edit.ok) return setErrors(edit.errors);
    setErrors([]);
    if (JSON.stringify(edit.design) !== JSON.stringify(design)) update(edit.design);
  };
  const model = useMemo(() => buildModel(design), [design]);
  const counts = useMemo(
    () => new Map(fastenerCounts(model).map((c) => [c.joint, c.count])),
    [model],
  );
  const p = design.product.kind === 'cabinet' ? design.product.params : undefined;

  const set = (patch: Partial<CabinetParams>) => apply(patchCabinet(design, patch));
  const number = (
    key: keyof CabinetParams,
    label: string,
    value: number,
    min: number,
    max: number,
  ) => (
    <Commit
      key={`${design.id}:${key}:${value}:${round}`}
      label={`${label}, mm`}
      value={String(value)}
      number
      onCommit={(text) => apply(setCabinetNumber(design, key, text, min, max))}
    />
  );
  const none = { value: 'none' as const, label: t('None') };

  return (
    <Page>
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
        <Note>{t('Construction settings of this kind of piece are in the web app.')}</Note>
      )}

      <Heading>{t('Boards, sheets and saw cut')}</Heading>
      <Commit
        key={`${design.id}:kerf:${kerfOf(design)}:${round}`}
        label={`${t('Saw cut (kerf)')}, mm`}
        value={String(kerfOf(design))}
        number
        onCommit={(text) => apply(setKerf(design, text))}
      />
      {design.materials.map((m) => (
        <Fragment key={`${design.id}:${m.id}:${m.name}:${m.thickness}:${round}`}>
          <Commit
            label={t('Board name')}
            value={tr(m.name)}
            onCommit={(name) => apply(patchBoard(design, m.id, { name: name.trim() }))}
          />
          <Commit
            label={t('Thickness, mm')}
            value={String(m.thickness)}
            number
            onCommit={(text) => apply(patchBoard(design, m.id, { thickness: whole(text) }))}
          />
          <Button
            label={t('Grain')}
            name={`${t('Grain')}: ${tr(m.name)}`}
            toggle
            on={m.grain}
            onPress={() => apply(patchBoard(design, m.id, { grain: !m.grain }))}
          />
        </Fragment>
      ))}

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
