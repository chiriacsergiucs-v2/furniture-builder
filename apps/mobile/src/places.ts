// The screens behind the More tab (ADR-326). One entry per place; each screen is loaded when first opened.
import { lazy, type ComponentType } from 'react';
import { t } from '@furniture-builder/i18n';
import type { Design } from '@furniture-builder/core/types';

export type PlaceProps = {
  /** The open piece. */
  design: Design;
  /** Saves a new state of the open piece, with undo. */
  update: (next: Design) => void;
  /** Saves a new piece and opens its drawing. False: nothing was saved. */
  addPiece: (next: Design) => boolean;
  /** Rereads what is saved, after a screen wrote to the phone. */
  reload: () => void;
};

export type Place = {
  id: string;
  /** Read when shown, so it follows the language. */
  title: () => string;
  Screen: ComponentType<PlaceProps>;
};

export const PLACES: Place[] = [
  {
    id: 'render',
    title: () => t('Render a picture'),
    Screen: lazy(() => import('./RenderPlace')),
  },
  {
    id: 'mesh',
    title: () => t('Edit meshes'),
    Screen: lazy(() => import('./MeshEditPlace')),
  },
];
