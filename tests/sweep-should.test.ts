// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadDictionary, setLang, tr } from '@furniture-builder/i18n';
import { lengthsList, type CutRow } from '@furniture-builder/core/cutlist';
import { fromLocal, shadowOf } from '@furniture-builder/core/catalog/local';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { newId } from '@furniture-builder/core/design';
import {
  defaultOptimizerInput,
  MAX_PART_QUANTITY,
  optimizerJob,
} from '@furniture-builder/core/optimizer';
import { evaluateVariables } from '@furniture-builder/core/variableCore';
import { fileName } from '../src/ui/shell/files';
import { previewPlan } from '../src/store/assistantRun';
import { useDesign } from '../src/store/designStore';

// The Should rows of the cleanup sweep of 2026-12-23 (G-732) that are plain functions.
const row = (over: Partial<CutRow>): CutRow => ({
  materialId: 'oak',
  materialName: 'Oak',
  thickness: 40,
  length: 700,
  width: 40,
  quantity: 4,
  edgesL: 0,
  edgesW: 0,
  grain: true,
  drilling: '',
  solid: true,
  labels: ['Leg'],
  panelIds: [],
  ...over,
});
const labels = (r: CutRow) =>
  lengthsList([r], () => [2400], 4).flatMap((g) =>
    g.bars.flatMap((b) => b.parts.map((p) => p.labels)),
  );

describe('cleanup sweep, plain functions', () => {
  it('a length names a part only when the row says which part it is', () => {
    expect(labels(row({ quantity: 2, labels: ['Side rail left', 'Side rail right'] }))).toEqual([
      ['Side rail left'],
      ['Side rail right'],
    ]);
    // Four equal parts, two names: which is which is not known, so each says both.
    expect(labels(row({ labels: ['Leg', 'Rail'] }))).toEqual(
      Array.from({ length: 4 }, () => ['Leg', 'Rail']),
    );
  });

  it('ids made without crypto differ within one millisecond', () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    const ids = new Set(Array.from({ length: 200 }, newId));
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    expect(ids.size).toBe(200);
  });

  it('a saved template without a Romanian name shows its own name', () => {
    const t = shadowOf(catalogFamilies[0]);
    const family: Partial<typeof t.family> = { ...t.family };
    delete family.nameRo;
    expect(fromLocal({ ...t, family: family as typeof t.family }).nameRo).toBe(t.family.name);
  });

  it('the optimizer refuses a quantity it could not lay out', () => {
    const input = defaultOptimizerInput();
    const part = { ...input.parts[0], length: '100', width: '100' };
    const check = (quantity: string) =>
      optimizerJob({ ...input, parts: [{ ...part, quantity }] }).problems[`${part.id}.quantity`];
    expect(check(String(MAX_PART_QUANTITY))).toBeUndefined();
    expect(check(String(MAX_PART_QUANTITY + 1))).toBe('max');
  });

  it('a file name keeps letters of any alphabet', () => {
    expect(fileName('Кухня 2')).toBe('кухня-2');
    expect(fileName('Dulap înalt / hol')).toBe('dulap-înalt-hol');
    expect(fileName('***')).toBe('design');
  });

  it('a previewed plan does not change the saved "Change all copies" choice', () => {
    localStorage.clear();
    useDesign.getState().setLinkAll(true);
    const stored = JSON.stringify(localStorage);
    expect(previewPlan([{ action: 'setLinkAll', args: { on: false } }]).ok).toBe(true);
    expect(useDesign.getState().linkAll).toBe(true);
    expect(JSON.stringify(localStorage)).toBe(stored);
  });
});

describe('cleanup sweep, in Russian', () => {
  beforeAll(async () => {
    await loadDictionary('ru');
    setLang('ru');
  });
  afterAll(() => setLang('en'));

  it('a piece named like a built-in object property keeps its name', () => {
    expect(tr('constructor')).toBe('constructor');
    expect(tr('toString')).toBe('toString');
  });

  it('every variable of a loop is reported as part of it', () => {
    const v = (id: string, name: string, expr: string) => ({ id, name, expr });
    const out = evaluateVariables([v('a', 'aa', 'bb + 1'), v('b', 'bb', 'aa + 1')] as never);
    expect([out.get('a')?.circular, out.get('b')?.circular]).toEqual([true, true]);
  });

  it('run part reasons are Russian, with the names as typed', () => {
    expect(tr('gap 30 mm between Моя тумба 600 and Стол')).toBe(
      'зазор 30 мм между «Моя тумба 600» и «Стол»',
    );
    expect(tr('gap 30 mm + 5 mm scribe between A and B')).toBe(
      'зазор 30 мм + 5 мм на подгонку между «A» и «B»',
    );
    expect(tr('exposed left end of A')).toBe('открытый левый торец: A');
    expect(tr('run of 3 pieces, 1800 mm long')).toBe('ряд из 3 изделий, длина 1800 мм');
    expect(tr('over 2 pieces, 1200 mm long, overhang 40 mm front, 10 mm sides')).toBe(
      'над 2 изделиями, длина 1200 мм, свес 40 мм спереди, 10 мм по бокам',
    );
    expect(tr('on top, 80 mm high, 1200 mm along 2 pieces')).toBe(
      'сверху, высота 80 мм, 1200 мм вдоль 2 изделий',
    );
  });
});
