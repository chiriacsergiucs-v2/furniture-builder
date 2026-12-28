/** Starting values of a cabinet and its drawers, apart from design.ts so model files may use them (ADR-219, ADR-331). */
import type { CabinetParams, DrawerSettings, Space } from './types';

export const defaultDrawers = (): DrawerSettings => ({
  sideClearance: 13,
  verticalClearance: 30,
  rearClearance: 10,
  runnerLengths: [250, 300, 350, 400, 450, 500, 550, 600],
  // One PAL 18 for every part by default (ADR-164); the Material dialog changes any role.
  boxMaterialId: 'pal18',
  bottomMaterialId: 'pal18',
});

export const cabinetDefaults = (interior: Space): CabinetParams => ({
  width: 800,
  height: 900,
  depth: 450,
  bodyMaterialId: 'pal18',
  frontMaterialId: 'pal18',
  backMaterialId: 'pal18',
  top: 'over',
  back: 'applied',
  backInset: 15,
  plinthHeight: 80,
  plinthSetback: 40,
  frontGap: 3,
  shelfSetback: 20,
  shelfClearance: 1,
  pinRowSetback: 37,
  drawers: defaultDrawers(),
  interior,
});
