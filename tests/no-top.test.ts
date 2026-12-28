import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { cabinet, SCHEMA_VERSION, validateDesign } from '@furniture-builder/core/design';
import { overlaps } from '@furniture-builder/core/geometry';
import type { CabinetParams, Design } from '@furniture-builder/core/types';

// ADR-321: a cabinet with no top under a separate worktop (topKind 'none', design schemaVersion 18).
const cab = (over: Partial<CabinetParams>) =>
  cabinet(
    'T',
    { width: 1070, height: 430, depth: 400, ...over },
    { id: 'in', kind: 'shelves', count: 1 },
  );
const codes = (d: Design) => buildModel(d).diagnostics.map((x) => x.code);

describe('a cabinet with no top (ADR-321)', () => {
  it.each(['over', 'between'] as const)(
    'top joint %s: no top or rail, sides of the full height, a no-top warning, nothing overlaps',
    (top) => {
      const d = cab({ top, topKind: 'none', topLayers: 2 });
      const m = buildModel(d);
      expect(m.panels.filter((p) => p.role === 'top' || p.role === 'rail')).toHaveLength(0);
      const sides = m.panels.filter((p) => p.role === 'side');
      expect(sides.map((s) => s.box.h)).toEqual([430, 430]);
      expect(codes(d)).toContain('no-top');
      expect(m.diagnostics.filter((x) => x.severity === 'error')).toEqual([]);
      const P = m.panels;
      for (let i = 0; i < P.length; i++)
        for (let j = i + 1; j < P.length; j++) expect(overlaps(P[i].box, P[j].box)).toBe(false);
    },
  );

  it('the opening reaches the top edge, so the shelf space is one top thickness taller', () => {
    const t = 18;
    const withTop = buildModel(cab({ top: 'between' })).spaces[0].box.h;
    expect(buildModel(cab({ top: 'between', topKind: 'none' })).spaces[0].box.h).toBe(withTop + t);
  });

  it('no top and no bottom is an error: nothing ties the sides together', () => {
    const m = buildModel(cab({ topKind: 'none', bottom: 'none' }));
    expect(m.diagnostics.filter((x) => x.severity === 'error').map((x) => x.code)).toContain(
      'no-top-or-bottom',
    );
  });

  it('a top panel or rails give no no-top warning', () => {
    expect(codes(cab({}))).not.toContain('no-top');
    expect(codes(cab({ topKind: 'rails', depth: 560 }))).not.toContain('no-top');
  });

  it('validates at schemaVersion 18 and is refused at 17 with the reason', () => {
    const d = cab({ topKind: 'none' });
    expect(SCHEMA_VERSION).toBe(19);
    expect(validateDesign(d)).toEqual([]);
    expect(validateDesign({ ...d, schemaVersion: 17 })).toContain(
      'A cabinet with no top needs schemaVersion 18',
    );
    expect(
      validateDesign({
        ...d,
        product: { ...d.product, params: { ...d.product.params, topKind: 'lid' } },
      } as unknown),
    ).toContain('Invalid top kind');
  });
});
