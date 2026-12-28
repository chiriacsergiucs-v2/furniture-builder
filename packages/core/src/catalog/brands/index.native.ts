/**
 * The native app's copy of `index.ts` (ADR-326): Metro has no `import.meta.glob`. No brand product ships today;
 * `tests/native-brands.test.ts` fails as soon as one is added, until this file lists it.
 */
import type { Design } from '../../types';

interface BrandEntry {
  catalogId: string;
  design: Design;
}

export const brandEntries: BrandEntry[] = [];

export function copyBrandEntry(): Design {
  throw new Error('No brand products ship yet');
}
