/**
 * Reads and writes a bundled seller catalog (`src/core/sellers/<seller>.json`) in its compact form (audit A-ARCH-1,
 * `src/core/sellers/codec.ts`). Every script that touches the file goes through here, so a refresh keeps the form.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { decodeCatalog, encodeCatalog, type CatalogFile } from '../../src/core/sellers/codec.ts';
import type { SellerCatalog } from '../../src/core/sellers/types.ts';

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
