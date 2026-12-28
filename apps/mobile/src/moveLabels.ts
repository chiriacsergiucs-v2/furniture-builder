// The names of the one-tap Move to actions (ADR-147).
import type { MoveToAction } from '@furniture-builder/core/moveTo';
import { t } from '@furniture-builder/i18n';

export const moveToLabel = (a: MoveToAction): string =>
  ({
    wall: t('To wall'),
    left: t('To left piece'),
    right: t('To right piece'),
    corner: t('Into corner'),
    centre: t('Centre'),
    ceiling: t('To ceiling'),
    down: t('Down'),
    alignTopLeft: t('Align top ←'),
    alignTopRight: t('Align top →'),
    alignFrontLeft: t('Align front ←'),
    alignFrontRight: t('Align front →'),
  })[a];
