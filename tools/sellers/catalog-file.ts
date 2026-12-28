/**
 * Reads and writes a bundled seller catalog (`packages/core/src/sellers/<seller>.json`) in its compact form (audit A-ARCH-1,
 * `packages/core/src/sellers/codec.ts`). Every script that touches the file goes through here, so a refresh keeps the form.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import {
  decodeCatalog,
  encodeCatalog,
  type CatalogFile,
} from '@furniture-builder/core/sellers/codec';
import type { SellerCatalog } from '@furniture-builder/core/sellers/types';

/** A catalog saved before the compact form (no `columns`) reads as it is: the price check compares with such files. */
export function readCatalog(path: string): SellerCatalog {
  const file = JSON.parse(readFileSync(path, 'utf8')) as CatalogFile | SellerCatalog;
  return 'columns' in file ? decodeCatalog(file) : file;
}

/** Writes the catalog, and fails before writing when reading it back would not give the same catalog. */
export function writeCatalog(path: string, catalog: SellerCatalog): void {
  const text = JSON.stringify(encodeCatalog(catalog));
  if (!isDeepStrictEqual(decodeCatalog(JSON.parse(text) as CatalogFile), catalog))
    throw new Error('the compact catalog does not read back the same: nothing written');
  writeFileSync(path, text + '\n');
}
