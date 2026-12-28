import { create } from 'zustand';
import type { LocalTemplate } from '@furniture-builder/core/catalog/local';
import { setUnsaved } from './unloadGuard';

export type CatalogSource = 'templates' | 'saved' | 'brands' | 'highlights';

/** A template open in the editor, with the stored text it started from (null: it was never saved as it is). */
interface TemplateEditing {
  tpl: LocalTemplate;
  base: string | null;
}

/** What the Catalog page keeps while the app is open, so leaving the page and returning loses nothing. */
interface CatalogPageState {
  source: CatalogSource;
  query: string;
  editing: TemplateEditing | null;
  setSource: (source: CatalogSource) => void;
  setQuery: (query: string) => void;
  setEditing: (editing: TemplateEditing | null) => void;
}

export const useCatalogPage = create<CatalogPageState>((set) => ({
  source: 'templates',
  query: '',
  editing: null,
  setSource: (source) => set({ source }),
  setQuery: (query) => set({ query }),
  setEditing: (editing) => set({ editing }),
}));

export const templateDirty = (e: TemplateEditing | null): boolean =>
  !!e && JSON.stringify(e.tpl) !== e.base;

useCatalogPage.subscribe((s) => setUnsaved('template', templateDirty(s.editing)));
