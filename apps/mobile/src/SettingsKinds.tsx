import { BACK_OVERSIZE_MAX } from '@furniture-builder/core/backOversize';
// ADR-326: the settings of one kind of piece (web Inspector): where it stands, drawers and runners, desk, corner unit.
import { offFloor, type UnitMount } from '@furniture-builder/core/mount';
import { DEFAULT_MOUNT_HEIGHT } from '@furniture-builder/core/design';
import type { CornerParams, Design, DeskSupport } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { Alert } from 'react-native';
import { Button } from './Button';
import { Choice, Commit, Heading, Note } from './form';
import {
  patchCabinet,
  patchCorner,
  patchDesk,
  patchDrawers,
  ranged,
  replacesInside,
  setCornerVariant,
  setMount,
  setRunnerLengths,
} from './pieceSettings';
import { Mm, type Apply } from './SettingsFields';

type Props = { design: Design; round: number; apply: Apply };

/** Floor or wall brackets, for a cabinet or a corner unit. */
export function Mounting({ design, round, apply }: Props) {
  const p = design.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return null;
  const mount = p.params.mount ?? 'floor';
  // A height that follows the piece's own variable is not typed over (ADR-210).
  const bound = design.bindings?.some((b) => b.target === 'mountHeight');
  return (
    <>
      <Choice<UnitMount>
        label={t('Stands on')}
        value={mount}
        options={[
          { value: 'floor', label: t('The floor') },
          { value: 'wall', label: t('Wall brackets') },
          { value: 'wall-fixed', label: t('Anchored to a wall cover') },
        ]}
        onChange={(v) => apply(setMount(design, v))}
      />
      {offFloor(mount) &&
        (bound ? (
          <Note>
            {t('The height above the floor follows a variable. Change it in the web app.')}
          </Note>
        ) : (
          <Commit
            key={`${p.params.mountHeight}:${round}`}
            label={`${t('Underside above the floor')}, mm`}
            value={String(p.params.mountHeight ?? DEFAULT_MOUNT_HEIGHT)}
            number
            onCommit={(text) =>
              apply(
                ranged(text, 0, 2500, (mountHeight) =>
                  p.kind === 'cabinet'
                    ? patchCabinet(design, { mountHeight })
                    : patchCorner(design, { mountHeight }),
                ),
              )
            }
          />
        ))}
    </>
  );
}

export function Drawers({ design, round, apply }: Props) {
  const p = design.product;
  if (p.kind !== 'cabinet' && !(p.kind === 'desk' && p.params.support !== 'gables')) return null;
  const d = p.params.drawers;
  const field = { round, apply };
  return (
    <>
      <Heading>{t('Drawers and runners')}</Heading>
      <Mm
        {...field}
        label={t('Runner clearance each side')}
        value={d.sideClearance}
        min={0}
        max={40}
        edit={(v) => patchDrawers(design, { sideClearance: v })}
      />
      <Note>
        {t("Check your runner's datasheet; 12.5–13 mm is common for side-mount runners.")}
      </Note>
      <Mm
        {...field}
        label={t('Height clearance')}
        value={d.verticalClearance}
        min={0}
        max={100}
        edit={(v) => patchDrawers(design, { verticalClearance: v })}
      />
      <Mm
        {...field}
        label={t('Space behind runner')}
        value={d.rearClearance}
        min={0}
        max={100}
        edit={(v) => patchDrawers(design, { rearClearance: v })}
      />
      <Button
        label={t('Box has an inner front')}
        toggle
        on={d.innerFront !== false}
        onPress={() =>
          apply(patchDrawers(design, { innerFront: d.innerFront !== false ? false : undefined }))
        }
      />
      <Commit
        key={`${d.runnerLengths.join(',')}:${round}`}
        label={t('Runner lengths you can buy')}
        value={d.runnerLengths.join(', ')}
        onCommit={(text) => apply(setRunnerLengths(design, text))}
      />
      <Note>{t('The longest one that fits the depth is chosen.')}</Note>
    </>
  );
}

export function DeskSettings({ design, round, apply }: Props) {
  if (design.product.kind !== 'desk') return null;
  const p = design.product.params;
  const field = { round, apply };
  return (
    <>
      <Choice<DeskSupport>
        label={t('Supports')}
        value={p.support}
        options={[
          { value: 'gables', label: t('Panels') },
          { value: 'pedestal-left', label: t('Drawers left') },
          { value: 'pedestal-right', label: t('Drawers right') },
          { value: 'two-pedestals', label: t('Both') },
        ]}
        onChange={(support) => apply(patchDesk(design, { support }))}
      />
      {p.support !== 'gables' && (
        <Mm
          {...field}
          label={t('Drawer unit width')}
          value={p.pedestal.width}
          min={250}
          max={900}
          edit={(width) => patchDesk(design, { pedestal: { ...p.pedestal, width } })}
        />
      )}
      <Mm
        {...field}
        label={t('Top overhang at the front')}
        value={p.frontOverhang}
        min={0}
        max={300}
        edit={(frontOverhang) => patchDesk(design, { frontOverhang })}
      />
      <Button
        label={t('Modesty panel at the back')}
        toggle
        on={p.modesty.enabled}
        onPress={() =>
          apply(patchDesk(design, { modesty: { ...p.modesty, enabled: !p.modesty.enabled } }))
        }
      />
      {p.modesty.enabled && (
        <>
          <Mm
            {...field}
            label={t('Panel height')}
            value={p.modesty.height}
            min={50}
            max={800}
            edit={(height) => patchDesk(design, { modesty: { ...p.modesty, height } })}
          />
          <Mm
            {...field}
            label={t('Set in from rear')}
            value={p.modesty.setback}
            min={0}
            max={400}
            edit={(setback) => patchDesk(design, { modesty: { ...p.modesty, setback } })}
          />
        </>
      )}
    </>
  );
}

export function CornerSettings({ design, round, apply }: Props) {
  if (design.product.kind !== 'corner') return null;
  const p = design.product.params;
  const field = { round, apply };
  const blind = p.variant === 'blind';
  const variant = (v: CornerParams['variant']) => {
    const run = () => apply(setCornerVariant(design, v));
    if (v === p.variant || !replacesInside(p, v)) return run();
    Alert.alert(
      t('A diagonal corner holds shelves only. Replace what is inside with one shelf and a door?'),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Replace'), style: 'destructive', onPress: run },
      ],
    );
  };
  return (
    <>
      <Choice<CornerParams['variant']>
        label={t('Type')}
        value={p.variant}
        options={[
          { value: 'blind', label: t('Blind corner') },
          { value: 'l-shape', label: t('L-shaped') },
          { value: 'diagonal', label: t('Diagonal') },
        ]}
        onChange={variant}
      />
      <Choice<'left' | 'right'>
        label={t('Corner on the')}
        value={p.side}
        options={[
          { value: 'left', label: t('Left') },
          { value: 'right', label: t('Right') },
        ]}
        onChange={(side) => apply(patchCorner(design, { side }))}
      />
      {blind && (
        <Mm
          {...field}
          label={t('Blind section')}
          value={p.blindWidth}
          min={100}
          max={1500}
          edit={(blindWidth) => patchCorner(design, { blindWidth })}
        />
      )}
      {p.variant === 'l-shape' && (
        <Mm
          {...field}
          label={t('Side wing (incl. corner)')}
          value={p.wingWidth}
          min={300}
          max={3000}
          edit={(wingWidth) => patchCorner(design, { wingWidth })}
        />
      )}
      <Choice
        label={t('Top@@panel')}
        value={p.top}
        options={[
          { value: 'over', label: t('On the sides') },
          { value: 'between', label: t('Between sides') },
        ]}
        onChange={(top) => apply(patchCorner(design, { top }))}
      />
      <Choice<1 | 2>
        label={t('Top layers')}
        value={p.topLayers ?? 1}
        options={[
          { value: 1, label: t('Single') },
          { value: 2, label: t('Doubled') },
        ]}
        onChange={(topLayers) => apply(patchCorner(design, { topLayers }))}
      />
      <Choice
        label={t('Back@@panel')}
        value={p.back}
        options={[
          { value: 'applied', label: t('Nailed on') },
          { value: 'inset', label: t('Set in') },
          { value: 'none', label: t('None') },
        ]}
        onChange={(back) => apply(patchCorner(design, { back }))}
      />
      {p.back === 'applied' && (
        <Mm
          {...field}
          label={t('Back cut larger by')}
          value={p.backOversize ?? 0}
          min={0}
          max={BACK_OVERSIZE_MAX}
          edit={(v) => patchCorner(design, { backOversize: v || undefined })}
        />
      )}
      {!offFloor(p.mount) && (
        <Mm
          {...field}
          label={t('Plinth height')}
          value={p.plinthHeight}
          min={0}
          max={250}
          edit={(plinthHeight) => patchCorner(design, { plinthHeight })}
        />
      )}
      <Mm
        {...field}
        label={t('Gap between fronts')}
        value={p.frontGap}
        min={0}
        max={10}
        edit={(frontGap) => patchCorner(design, { frontGap })}
      />
    </>
  );
}
