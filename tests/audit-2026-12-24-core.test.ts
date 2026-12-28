// Regression tests for the 2026-12-24 audit, batch T1 (goals/audit-2026-12-24.md).
import { afterEach, describe, expect, it } from 'vitest';
import { getLang, loadDictionary, setLang } from '@furniture-builder/i18n';
import { getPrintLang, setPrintLang } from '@furniture-builder/i18n/print';
import { buildModel } from '@furniture-builder/core/build';
import { layoutPresets, applyLayout } from '@furniture-builder/core/catalog/presets';
import { catalogFamilies } from '@furniture-builder/core/catalog/index';
import { cutlist, drillingOnScreen, type CutRow } from '@furniture-builder/core/cutlist';
import { SCHEMA_VERSION, templates, validateDesign } from '@furniture-builder/core/design';
import { applyOwned, ownedKey, withOwned } from '@furniture-builder/core/owned';
import { drillingRo } from '@furniture-builder/core/ro';
import {
  makeItem,
  newProject,
  projectCutlist,
  type Project,
} from '@furniture-builder/core/project';
import { familySize } from '@furniture-builder/core/roomFamilies';
import { suggestRoomMixes } from '@furniture-builder/core/roomfill';
import { shapeOutline, type Room } from '@furniture-builder/core/room';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import { useDesign } from '../src/store/designStore';
import type { Design } from '@furniture-builder/core/types';

const lang = getLang();
const printLang = getPrintLang();
afterEach(() => {
  setLang(lang);
  setPrintLang(printLang);
});

const room: Room = {
  height: 2500,
  features: [],
  outline: shapeOutline('rectangle', {
    width: 3600,
    depth: 3000,
    cutWidth: 0,
    cutDepth: 0,
    offset: 0,
  }),
};

describe('A24-002: every drilling note on screen follows the app language', () => {
  const notes = [
    'handle holes ø5 at 30/100, 30/228 mm from left/bottom',
    'handle hole ø5 at 30/100 mm from left/bottom',
    'cut to template (6 points); cut-out 200 × 100 mm at 10/20 mm from left/bottom',
    'sink cut-out 400 × 300 mm at 100 mm from left and 50 mm from front',
    'hob cut-out 560 × 480 mm',
    'profile 40 × 60 mm, drawn by you; rounded edge R5 mm; bevelled edge 3 mm',
    'mitre joint; fixing holes at 50/60 mm, guidance from your values',
  ];
  it('is translated into Russian, and unchanged in English', async () => {
    for (const n of notes) expect(drillingOnScreen(n)).toBe(n);
    await loadDictionary('ru');
    setLang('ru');
    for (const n of notes) expect(drillingOnScreen(n)).not.toMatch(/[a-z]/);
  });
});

describe('A24-017: a named face says it is seen from the front', () => {
  it('on screen and in print', () => {
    const n =
      'left face: 2 rows × 4 holes ø5, 37 mm from edges, at 80–176 mm from bottom edge, every 32 mm';
    expect(drillingOnScreen(n)).toContain('left face (seen from the front):');
    setPrintLang('ro');
    expect(drillingRo(n)).toContain('fața stângă (văzută din față):');
  });
});

describe('A24-003: a layout with rear panels on a piece with a back', () => {
  const preset = () =>
    layoutPresets(catalogFamilies).find((p) => p.id.endsWith('/room-divider-open'))!;
  // The preset is drawn for 1000 × 1980: the bookcase takes that size so that only the back is in question.
  const bookcase = (): Design => {
    const d = templates.find((x) => x.id === 'bookcase')!.create();
    if (d.product.kind !== 'cabinet') throw new Error('cabinet');
    const params = { ...d.product.params, width: 1000, height: 1980, plinthHeight: 0 };
    return { ...d, product: { ...d.product, params } };
  };
  const saved = (): Design => {
    const d = bookcase();
    if (d.product.kind !== 'cabinet') throw new Error('cabinet');
    const interior = applyLayout(d.product.params.interior, preset().space());
    return {
      ...d,
      schemaVersion: SCHEMA_VERSION,
      product: { ...d.product, params: { ...d.product.params, interior } },
    };
  };
  const rearErrors = (d: Design) =>
    buildModel(d).diagnostics.filter((x) => x.code === 'infill-back');

  it('the store drops the rear panels, says so, and the design still loads', () => {
    const d = bookcase();
    useDesign.getState().load(d);
    const root = d.product.kind === 'cabinet' ? d.product.params.interior.id : '';
    useDesign.getState().updateSpace(root, (s) => applyLayout(s, preset().space()));
    const next = useDesign.getState().design;
    expect(rearErrors(next)).toEqual([]);
    expect(useDesign.getState().notice).toMatch(/rear were left out/);
    expect(validateDesign(JSON.parse(JSON.stringify(next)))).toEqual([]);
  });

  it('a design saved that way is repaired when read', () => {
    const broken = saved();
    expect(rearErrors(broken).length).toBeGreaterThan(0);
    const repaired = repairTwoFaced(broken);
    expect(rearErrors(repaired)).toEqual([]);
    expect(repairTwoFaced(repaired)).toBe(repaired);
  });
});

describe('A24-038: bedroom mixes keep the corners clear', () => {
  it('no door is blocked or clashes in the default room', () => {
    const { depth, height } = familySize('bedroom');
    const r = suggestRoomMixes({
      room,
      use: 'bedroom',
      depth,
      tallHeight: height,
    });
    expect(r.mixes.length).toBeGreaterThan(0);
    for (const m of r.mixes)
      expect(
        m.warnings.filter((w) => w.code === 'opening-blocked' || w.code === 'openings-clash'),
      ).toEqual([]);
  });
});

describe('A24-059: owned marks saved before N599', () => {
  const shelved = () => {
    const d = templates.find((x) => x.id === 'bookcase')!.create();
    if (d.product.kind !== 'cabinet') throw new Error('cabinet');
    const interior = { id: 'in', kind: 'shelves' as const, count: 2, adjustable: true };
    d.product.params.interior = interior;
    return { d, rows: cutlist(buildModel(d), d.materials) };
  };
  const key = (d: Design, r: CutRow, drilling = r.drilling) =>
    ownedKey(
      { ...r, drilling },
      d.materials.find((m) => m.id === r.materialId)!,
    );

  it('carries the mark of a board whose holes did not move, and only of that one', () => {
    const { d, rows } = shelved();
    // Two sides share a row: the left one kept its holes, the right one did not.
    const r = rows.find((x) => x.old?.some((o) => o.kept && o.moved))!;
    const was = r.old!.find((o) => o.kept && o.moved)!;
    expect(was.drilling).toMatch(/rows × \d+ holes ø5, \d+ mm from edges, one face/);
    const oldKey = key(d, r, was.drilling);
    // One marked of two: it may have been the moved one, so nothing is carried.
    expect(applyOwned(rows, { [oldKey]: was.moved }, d.materials).owned).toEqual([]);
    const split = applyOwned(rows, { [oldKey]: was.kept + was.moved }, d.materials);
    expect(split.marks).toEqual({ [key(d, r)]: was.kept, [oldKey]: was.moved });
    expect(split.unmatched).toEqual([{ key: oldKey, count: was.moved }]);
    // More marks than boards: the excess is dropped, so a cleared mark does not come back at the next read.
    const over = applyOwned(rows, { [oldKey]: was.kept + was.moved + 3 }, d.materials);
    const cleared = withOwned(over.marks, key(d, r), 0);
    expect(applyOwned(rows, cleared, d.materials).owned).toEqual([]);
    // Clearing through the carried marks leaves only the moved board's mark.
    expect(withOwned(split.marks, key(d, r), 0)).toEqual({ [oldKey]: was.moved });
  });

  it('carries nothing onto a shared side under a common bottom (N598 moved its holes again)', () => {
    const p = newProject('Shared');
    const items = [0, 800].map((x) => ({
      ...makeItem(p, shelved().d),
      position: { x, y: 0, z: 0 },
    }));
    const ids = items.map((i) => i.id);
    const linked: Project = { ...p, items, sharedSides: [{ id: 's', itemIds: ids }] };
    const kept = (q: Project) =>
      projectCutlist(q)
        .flatMap((r) => r.old ?? [])
        .reduce((n, o) => n + o.kept, 0);
    expect(kept(linked)).toBeGreaterThan(0);
    const under: Project = { ...linked, common: [{ id: 'b', kind: 'bottom', itemIds: ids }] };
    expect(kept(under)).toBeLessThan(kept(linked));
  });
});
