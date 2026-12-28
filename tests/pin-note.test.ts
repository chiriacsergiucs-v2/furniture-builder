// The drilling note of a board states its shelf-pin holes as the model has them: per face, heights from the board's own
// bottom edge (N599). A fixed "offset 16 mm" was false once the holes of a space were levelled (N597).
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { loadPrintTables, setPrintLang } from '@furniture-builder/i18n/print';
import { loadDictionary, setLang } from '@furniture-builder/i18n';
import { buildModel } from '@furniture-builder/core/build';
import { cutlist, drillingOnScreen, drillingText } from '@furniture-builder/core/cutlist';
import { templates, validateDesign } from '@furniture-builder/core/design';
import { ownedKey } from '@furniture-builder/core/owned';
import { cutlistCsvRo, drillingRo } from '@furniture-builder/core/ro';
import type { Face, Panel, Space } from '@furniture-builder/core/types';
import { withCab } from './helpers/cabinet';

const fr = { mode: 'fr' as const, value: 1 };
const loose = (id: string): Space => ({ id, kind: 'shelves', count: 1, adjustable: true });
const empty = (id: string): Space => ({ id, kind: 'empty' });
const split = (id: string, axis: 'x' | 'y', ...children: Space[]): Space => ({
  id,
  kind: 'split',
  axis,
  sizes: children.map(() => fr),
  children,
});
const bookcase = (interior: Space, width = 1200) =>
  withCab(templates.find((x) => x.id === 'bookcase')!.create(), { width, interior });
const staggered = () =>
  bookcase(
    split(
      'r',
      'x',
      split('l', 'y', loose('a'), empty('b')),
      split('m', 'y', empty('c'), loose('d')),
    ),
  );

/** Every hole height a note states for one face's part of it. */
function stated(note: string): number[] {
  return [...note.matchAll(/at ([\d–, ]+) mm from bottom edge(?:, every (\d+) mm)?/g)]
    .flatMap(([, at, every]) =>
      at.split(', ').flatMap((x) => {
        const [from, to = from] = x.split('–').map(Number);
        const out = [];
        for (let h = from; h <= to; h += Number(every ?? 1)) out.push(h);
        return out;
      }),
    )
    .sort((a, b) => a - b);
}
const holes = (p: Panel, face?: Face) =>
  p
    .pinRows!.filter((r) => !face || r.face === face)
    .flatMap((r) => r.holes)
    .sort((a, b) => a - b);

beforeAll(async () => {
  await loadPrintTables();
  await loadDictionary('ru');
});
afterEach(() => {
  setPrintLang('ro');
  setLang('en');
});

describe('shelf-pin drilling note (N599)', () => {
  it('names the heights of each face of a divider whose bays are drilled at different heights', () => {
    const d = staggered();
    const m = buildModel(d);
    const div = m.panels.find((p) => p.label === 'Divider 1')!;
    const note = cutlist(m, d.materials).find((r) => r.panelIds.includes(div.id))!.drilling;
    expect(note).not.toContain('offset');
    const [left, right] = note.split('right face:');
    expect(left).toMatch(/^left face:/);
    expect(stated(left)).toEqual(holes(div, '-x'));
    expect(stated(right)).toEqual(holes(div, '+x'));
    expect(holes(div, '-x')).not.toEqual(holes(div, '+x'));
  });

  it('sides drilled at different heights are separate rows, equal ones stay one', () => {
    const d = staggered();
    const m = buildModel(d);
    const rowOf = (label: string) => cutlist(m, d.materials).find((r) => r.labels.includes(label))!;
    for (const label of ['Left side', 'Right side']) {
      const row = rowOf(label);
      expect(row.quantity).toBe(1);
      expect(row.drilling).toMatch(/one face$/);
      expect(stated(row.drilling)).toEqual(holes(m.panels.find((p) => p.label === label)!));
    }
    const same = bookcase(loose('a'), 800);
    const row = cutlist(buildModel(same), same.materials).find((r) =>
      r.labels.includes('Left side'),
    )!;
    expect(row.labels).toEqual(['Left side', 'Right side']);
  });

  it('mirrored dividers are separate rows', () => {
    const d = bookcase(split('r', 'x', loose('a'), empty('b'), loose('c')), 1500);
    const rows = cutlist(buildModel(d), d.materials).filter((r) => r.labels.includes('Divider'));
    expect(rows.map((r) => r.drilling.split(':')[0]).sort()).toEqual(['left face', 'right face']);
  });

  const board = (over: Partial<Panel>, at: number[], rows = [37, 263]): Panel => ({
    id: 'p',
    nodeId: 'n',
    role: 'divider',
    label: 'Divider 1',
    materialId: 'm',
    box: { x: 0, y: 0, z: 0, w: 18, h: 900, d: 300 },
    thicknessAxis: 'x',
    grainAxis: 'y',
    banded: ['+z'],
    pinRows: [{ face: '+x', rows, holes: at, diameter: 5 }],
    ...over,
  });

  it('a changeover, a lone hole and uneven edges are stated', () => {
    expect(drillingText(board({}, [64, 96, 128, 176, 208, 240, 272], [37, 243]))).toBe(
      'right face: 2 rows × 7 holes ø5, 37 mm from rear edge and 57 mm from front edge, at 64–128, 176–272 mm from bottom edge, every 32 mm',
    );
    expect(drillingText(board({}, [80]))).toBe(
      'right face: 2 rows × 1 hole ø5, 37 mm from edges, at 80 mm from bottom edge',
    );
  });

  it("names a turned board's faces from its own front", () => {
    const turned = (front: Face, face: Face) =>
      drillingText(
        board(
          {
            box: { x: 0, y: 0, z: 0, w: 300, h: 900, d: 18 },
            thicknessAxis: 'z',
            banded: [front],
            pinRows: [{ face, rows: [37, 263], holes: [80], diameter: 5 }],
          },
          [],
        ),
      ).split(':')[0];
    expect(turned('+x', '-z')).toBe('right face');
    expect(turned('+x', '+z')).toBe('left face');
    expect(turned('-x', '+z')).toBe('right face');
  });

  it('a side drilled on its outer face says which, not "one face"', () => {
    expect(drillingText(board({ role: 'side', label: 'Right side' }, [80]))).toMatch(
      /^right face:/,
    );
    expect(drillingText(board({ role: 'side', label: 'Left side' }, [80]))).toMatch(/, one face$/);
  });

  it('prints in Romanian, Russian and English, in the CSV and on screen, with nothing left untranslated', () => {
    const d = staggered();
    const rows = cutlist(buildModel(d), d.materials);
    const note = rows.find((r) => r.labels.includes('Divider'))!.drilling;
    const uneven = drillingText(board({}, [80, 112, 144], [37, 243]));
    for (const text of [note, uneven, ...rows.map((r) => r.drilling)]) {
      expect(drillingRo(text)).not.toMatch(/face:|holes|edge|every/);
      setPrintLang('en');
      // A24-017: a named face says from where it is seen.
      const shown = text.replace(/\b(left|right) face:/g, '$1 face (seen from the front):');
      expect(drillingRo(text)).toBe(shown);
      setPrintLang('ru');
      expect(drillingRo(text)).not.toMatch(/[a-z]/);
      expect(drillingOnScreen(text)).toBe(shown);
      setLang('ru');
      expect(drillingOnScreen(text)).toBe(drillingRo(text));
      setLang('en');
      setPrintLang('ro');
    }
    expect(cutlistCsvRo(rows)).toContain(drillingRo(note));
    expect(drillingRo(uneven)).toBe(
      'fața dreaptă (văzută din față): 2 rânduri × 3 găuri ø5, la 37 mm de marginea din spate și 57 mm de marginea din față, la 80–144 mm de marginea de jos, din 32 în 32 mm',
    );
  });

  it('a mark for an owned board with a long note still saves, one per drilling', () => {
    const d = staggered();
    d.materials = d.materials.map((m) => ({ ...m, name: m.name.padEnd(200, 'x') }));
    const rows = cutlist(buildModel(d), d.materials).filter((r) => r.drilling);
    const keys = rows.map((r) =>
      ownedKey(
        r,
        d.materials.find((m) => m.id === r.materialId)!,
      ),
    );
    expect(new Set(keys).size).toBe(rows.length);
    expect(
      validateDesign({ ...d, ownedParts: Object.fromEntries(keys.map((k) => [k, 1])) }),
    ).toEqual([]);
  });
});

describe('the warning about boards drilled from an older cut list (owner 2026-12-24)', () => {
  it('is a cell note in the parts CSV for pin rows only', () => {
    const d = bookcase(loose('a'));
    const csv = cutlistCsvRo(cutlist(buildModel(d), d.materials));
    const warned = csv.split('\r\n').filter((l) => l.includes('s-au schimbat'));
    expect(warned.length).toBeGreaterThan(0);
    expect(warned.every((l) => l.includes('găuri ø'))).toBe(true);
  });
});

describe('fewer hole heights than adjustable shelves (G-741)', () => {
  const few = (height: number, count: number) => {
    const d = bookcase({ id: 'a', kind: 'shelves', count, adjustable: true });
    return buildModel(withCab(d, { height })).diagnostics.filter((x) => x.code === 'pin-rows-few');
  };
  it('is an error when the shelves cannot each have their own', () => {
    expect(few(300, 4).map((x) => x.severity)).toEqual(['error']);
    expect(few(1800, 4)).toEqual([]);
  });
});
