/**
 * The native app's copy of `sources.ts` (ADR-326). Metro puts the JSON in the app's bundle; `require` runs it only when
 * the catalogs are first asked for. No request.
 */
import type { CatalogFile } from './codec';

// Metro's `require`, declared here: the core has no type for it, and a JSON import would type-check the whole file.
declare const require: (path: string) => unknown;

export const SOURCES: { id: string; load: () => Promise<CatalogFile> }[] = [
  {
    id: 'regency',
    load: async () => require('./regency.json') as CatalogFile,
  },
];
