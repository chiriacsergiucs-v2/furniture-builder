import { t } from '@furniture-builder/i18n';

/** The "Placed" choices of a piece and of a 3D model (ADR-031, ADR-208); "On a piece" needs a piece to stand on. */
export const placementOptions = (hasBases: boolean) => [
  { value: 'floor' as const, label: t('Floor'), title: t('Stands on the floor') },
  { value: 'wall' as const, label: t('Wall'), title: t('Hung on the wall at a height') },
  ...(hasBases
    ? [
        {
          value: 'above' as const,
          label: t('On a piece'),
          title: t('Stands on, or hangs above, another piece and follows it'),
        },
      ]
    : []),
  { value: 'free' as const, label: t('Anywhere'), title: t('Set all three distances yourself') },
];
