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
  /** Saves the backup .zip to a chosen folder. */
  backUp: () => void;
  /** Imports a chosen backup .zip. */
  restore: () => void;
  /** A backup or a restore is running. */
  busy: boolean;
  /** The states of the open piece before this one, which undo can bring back. */
  past: Design[];
  /** What Redo would bring back. */
  future: Design[];
  /** Opens another place. */
  go: (id: string) => void;
};

export type Place = {
  id: string;
  /** Read when shown, so it follows the language. */
  title: () => string;
  Screen: ComponentType<PlaceProps>;
};

export const PLACES: Place[] = [
  { id: 'projects', title: () => t('Projects'), Screen: lazy(() => import('./Projects')) },
  { id: 'wizard', title: () => t('New piece'), Screen: lazy(() => import('./Wizard')) },
  { id: 'catalog', title: () => t('Catalog'), Screen: lazy(() => import('./CatalogScreen')) },
  {
    id: 'parts',
    title: () => t('Parts and assembly'),
    Screen: lazy(() => import('./PartsScreen')),
  },
  {
    id: 'print',
    title: () => t('Print and parts CSV'),
    Screen: lazy(() => import('./PrintScreen')),
  },
  {
    id: 'shopping',
    title: () => t('Shopping list'),
    Screen: lazy(() => import('./ShoppingScreen')),
  },
  {
    id: 'sheets',
    title: () => t('Sheet layouts'),
    Screen: lazy(() => import('./SheetsScreen')),
  },
  {
    id: 'optimizer',
    title: () => t('Cut list optimizer'),
    Screen: lazy(() => import('./OptimizerScreen')),
  },
  { id: 'settings', title: () => t('Settings'), Screen: lazy(() => import('./SettingsPlace')) },
  { id: 'saved', title: () => t('Saved data'), Screen: lazy(() => import('./SavedDataPlace')) },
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
  {
    id: 'appearance',
    title: () => t('Appearance'),
    Screen: lazy(() => import('./AppearancePlace')),
  },
  {
    id: 'info',
    title: () => t('Information and guides'),
    Screen: lazy(() => import('./InfoPlace')),
  },
  // The ledger is not translated (user 2026-10-29).
  { id: 'gaps', title: () => 'Gaps', Screen: lazy(() => import('./GapsPlace')) },
  {
    id: 'licences',
    title: () => t('Third-party licences'),
    Screen: lazy(() => import('./LicencesPlace')),
  },
];
