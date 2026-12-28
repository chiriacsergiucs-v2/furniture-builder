import type { ReactNode } from 'react';
import { DEFAULT_MOUNT_HEIGHT } from '@furniture-builder/core/design';
import { t } from '@furniture-builder/i18n';
import type { Mm } from '@furniture-builder/core/types';
import { MmField, Segmented } from './controls';

interface Mounting {
  mount: 'floor' | 'wall';
  mountHeight?: Mm;
  back?: 'inset';
  backInset?: Mm;
}

/** "Stands on": the floor or wall brackets, and the underside height, for the cabinet and corner editors. */
export function StandsOn({
  mount,
  mountHeight,
  railGap,
  hint,
  onChange,
  disabled,
  trailing,
}: {
  mount: 'floor' | 'wall' | undefined;
  mountHeight: Mm | undefined;
  railGap: Mm;
  hint: string;
  onChange: (patch: Partial<Mounting>) => void;
  disabled?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <>
      <Segmented<'floor' | 'wall'>
        label={t('Stands on')}
        value={mount ?? 'floor'}
        options={[
          { value: 'floor', label: t('The floor') },
          { value: 'wall', label: t('Wall brackets') },
        ]}
        onChange={(v) =>
          // Wall brackets hang the piece on the rail with its back set in by the rail gap (ADR-318).
          onChange(
            v === 'wall'
              ? {
                  mount: v,
                  mountHeight: mountHeight ?? DEFAULT_MOUNT_HEIGHT,
                  back: 'inset',
                  backInset: railGap,
                }
              : { mount: v },
          )
        }
      />
      {mount === 'wall' && (
        <MmField
          label={t('Underside above the floor')}
          value={mountHeight ?? DEFAULT_MOUNT_HEIGHT}
          min={0}
          max={2500}
          onChange={(v) => onChange({ mountHeight: v })}
          disabled={disabled}
          hint={hint}
          trailing={trailing}
        />
      )}
    </>
  );
}
