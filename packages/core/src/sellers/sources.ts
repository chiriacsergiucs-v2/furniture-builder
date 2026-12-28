/**
 * The bundled seller files. A new seller adds its converted file and one line here and in `sources.native.ts`, which
 * Metro picks instead of this file: it has no `?raw` import (ADR-326).
 */
import type { CatalogFile } from './codec';

export const SOURCES: { id: string; load: () => Promise<CatalogFile> }[] = [
  {
    id: 'regency',
    load: () => import('./regency.json?raw').then((m) => JSON.parse(m.default) as CatalogFile),
  },
];
