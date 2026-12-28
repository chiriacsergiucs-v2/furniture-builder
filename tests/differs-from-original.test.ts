import { describe, expect, it } from 'vitest';
import { catalogFamilies, insertVariant } from '@furniture-builder/core/catalog';
import { templates } from '@furniture-builder/core/design';
import { differsFromOriginal } from '@furniture-builder/core/ownEdits';
import type { Design } from '@furniture-builder/core/types';

/** G-620: what a catalog piece changed from the catalog item it was taken from, as data for the editor's list. */
const NOW = '2026-12-09T00:00:00.000Z';
const family = catalogFamilies.find(
  (f) => insertVariant(f, f.variants[0], NOW)?.product.kind === 'cabinet',
)!;
const fresh = () => insertVariant(family, family.variants[0], NOW)!;
type Params = Record<string, unknown>;
const withParams = (d: Design, patch: Params): Design =>
  ({ ...d, product: { ...d.product, params: { ...d.product.params, ...patch } } }) as Design;

describe('differsFromOriginal (G-620)', () => {
  it('a fresh catalog piece differs in nothing', () => {
    expect(differsFromOriginal({ design: fresh() }, catalogFamilies)).toEqual([]);
  });

  it('a width edit lists width', () => {
    const d = fresh();
    const w = (d.product.params as unknown as Params).width as number;
    const edited = withParams(d, { width: w + 100 });
    expect(differsFromOriginal({ design: edited }, catalogFamilies)).toEqual([
      { path: 'width', label: 'width' },
    ]);
  });

  it('several edits are listed sorted by path, with readable labels', () => {
    const d = fresh();
    const p = d.product.params as unknown as Params;
    const edited = withParams(d, {
      width: (p.width as number) + 100,
      height: (p.height as number) - 50,
    });
    const out = differsFromOriginal({ design: edited }, catalogFamilies);
    expect(out.map((x) => x.path)).toEqual(['height', 'width']);
  });

  it('a piece of the user own design lists nothing', () => {
    const own = templates[0].create();
    expect(own.catalog?.origin).toBeUndefined();
    expect(differsFromOriginal({ design: own }, catalogFamilies)).toEqual([]);
  });

  it('a piece whose template is gone lists its stored overrides', () => {
    const d = { ...fresh(), catalog: { origin: { ...fresh().catalog!.origin!, revision: -1 } } };
    const out = differsFromOriginal(
      { design: d as Design, ref: { overrides: { 'interior.children.1.handle': 'knob' } } },
      catalogFamilies,
    );
    expect(out).toEqual([{ path: 'interior.children.1.handle', label: 'interior space 2 handle' }]);
  });
});
