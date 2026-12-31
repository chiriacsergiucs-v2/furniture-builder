// ADR-326: Settings of the open piece (ADR-080): construction, drawers, boards, lists and the fastener list.
import { offFloor } from '@furniture-builder/core/mount';
import { BACK_OVERSIZE_MAX } from '@furniture-builder/core/backOversize';
import {
  fastenerCounts,
  fastenerEdgeOk,
  fastenerPerOk,
  fastenerSpacingOk,
  JOINTS,
  type JointInfo,
} from '@furniture-builder/core/fasteners';
import { buildModel } from '@furniture-builder/core/build';
import { unlockKit } from '@furniture-builder/core/kit';
import type { CabinetParams } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { Button } from './Button';
import { MaterialForm } from './MaterialForm';
import { Bays, Insides } from './SettingsInside';
import { FrameSettings, PanelSetSettings, PanelSettings } from './SettingsProducts';
import { WarningLimits } from './SettingsRules';
import { PieceVariables } from './SettingsVariables';
import { phone } from './device';
import type { Edit } from './edit';
import { Choice, Commit, Heading, Line, Note, Page, Status } from './form';
import { checked, hardwareChosen, patchCabinet, whole } from './pieceSettings';
import { Boards } from './SettingsBoards';
import { Fold, Mm } from './SettingsFields';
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
  const kit = design.catalog?.kit;
  const origin = design.catalog?.origin;
  const unlock = () =>
    Alert.alert(
      t('Unlock this kit? The piece becomes a normal design. You can undo this.'),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Unlock'), onPress: () => apply(checked(design, unlockKit(design))) },
      ],
    );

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
      {origin && (
        <Note>
          {t('Based on {name} (catalog revision {revision})', {
            name: `${origin.brand ? `${origin.brand} ` : ''}${tr(origin.productName)}`,
            revision: origin.revision,
          })}
        </Note>
      )}
      {design.catalog?.hardwareToChoose && (
        <>
          <Line>
            {t('To choose from a datasheet: {list}.', {
              list: design.catalog.hardwareToChoose
                .split('\n')
                .map((x) => tr(x))
                .join('; '),
            })}
          </Line>
          <Button label={t('Chosen')} onPress={() => apply(hardwareChosen(design))} />
        </>
      )}
      {kit && (
        <>
          <Line>{t('Kit: {name}', { name: tr(origin?.productName ?? design.name) })}</Line>
          <Note>{t('Size and boards can be changed. Unlock all edits to change the rest.')}</Note>
          <Button label={t('Unlock all edits')} onPress={unlock} />
        </>
      )}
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
          {(p.topKind ?? 'panel') === 'panel' && (
            <Choice<1 | 2>
              label={t('Top layers')}
              value={p.topLayers ?? 1}
              options={[
                { value: 1, label: t('Single') },
                { value: 2, label: t('Doubled') },
              ]}
              onChange={(topLayers) => set({ topLayers })}
            />
          )}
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
          {p.back === 'applied' &&
            number(
              'backOversize',
              t('Back cut larger by'),
              p.backOversize ?? 0,
              0,
              BACK_OVERSIZE_MAX,
            )}
          {p.back === 'inset' &&
            number('backInset', t('Back set in from rear'), p.backInset, 0, 100)}
          {!offFloor(p.mount) && number('plinthHeight', t('Plinth height'), p.plinthHeight, 0, 250)}
          {!offFloor(p.mount) &&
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
      ) : null}
      <FrameSettings {...fields} />
      <PanelSettings {...fields} />
      <PanelSetSettings {...fields} />
      <Bays {...fields} />
      <Mounting {...fields} />
      <DeskSettings {...fields} />
      <CornerSettings {...fields} />
      <Insides design={design} apply={apply} />
      <Drawers {...fields} />
      <Boards {...fields} />
      <Fold title={t('Material by part')}>
        <MaterialForm design={design} apply={apply} />
      </Fold>
      <PieceVariables design={design} apply={apply} />
      <WarningLimits {...fields} />
    </>
  );
}

function Fastener({ joint, count }: { joint: JointInfo; count: number }) {
  const [saved, setSaved] = useState(() => fastenerOf(phone, joint.id));
  const [failed, setFailed] = useState<string>();
  const back = joint.id === 'back-fixing';
  const drills = joint.id === 'carcass-joint' || back;
  const save = (name: string, per: number, edge = saved?.edge, spacing = saved?.spacing) => {
    const bad = !!name.trim() && !fastenerPerOk(per);
    if (bad) return setFailed(t('Whole number, 1 or more. Not saved until it is.'));
    if (edge !== undefined && !fastenerEdgeOk(edge))
      return setFailed(t('Whole number from 0 to 5000. Not saved until it is.'));
    if (spacing !== undefined && !fastenerSpacingOk(spacing))
      return setFailed(t('Whole number from 1 to 5000. Not saved until it is.'));
    if (!saveFastener(phone, joint.id, name, per, { edge, spacing }))
      return setFailed(t('The fastener could not be saved on this device.'));
    setFailed(undefined);
    setSaved(fastenerOf(phone, joint.id));
  };
  const title = tr(joint.title);
  const distance = (text: string) => (text.trim() ? whole(text) : undefined);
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
      {saved && drills && (
        <>
          <Commit
            key={`edge:${saved.edge}`}
            label={back ? t('In from each edge (mm)') : t('From each end (mm)')}
            value={saved.edge === undefined ? '' : String(saved.edge)}
            number
            onCommit={(text) => save(saved.name, saved.per, distance(text))}
          />
          <Note>
            {back
              ? t(
                  'Guidance: with your fastener named and both distances typed, Parts shows drilling positions round each back from your values. No diameter, depth or screw is given.',
                )
              : t(
                  'Guidance: with your fastener named and this typed, Parts shows drilling positions from your values. No diameter, depth or screw is given.',
                )}
          </Note>
        </>
      )}
      {saved && back && (
        <>
          <Commit
            key={`spacing:${saved.spacing}`}
            label={t('Largest spacing (mm)')}
            value={saved.spacing === undefined ? '' : String(saved.spacing)}
            number
            onCommit={(text) => save(saved.name, saved.per, saved.edge, distance(text))}
          />
          <Note>
            {t(
              'A fixing at each corner, the ones between no more than this apart. Positions only; your count per back is what the shopping list buys.',
            )}
          </Note>
        </>
      )}
      <Status text={failed} error />
    </>
  );
}
