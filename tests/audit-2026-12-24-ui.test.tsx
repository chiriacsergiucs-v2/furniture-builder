// @vitest-environment jsdom
// Regression tests for the 2026-12-24 audit, batch T1: A24-046/047 (Russian terms), A24-065 (sheet count marked).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadDictionary, setLang, t } from '@furniture-builder/i18n';
import { pinWarning } from '@furniture-builder/core/cutlist';
import { pinWarningRo } from '@furniture-builder/core/ro';
import { setPrintLang } from '@furniture-builder/i18n/print';
import { Sheets } from '../src/ui/Sheets';

const stats = { sheetsUsed: 2, leftoversUsed: 0, utilisation: 0.5 };
vi.mock('../src/ui/useNesting', () => ({
  useNesting: () => ({
    status: 'done',
    blocked: false,
    rows: [],
    jobs: [
      {
        materialId: 'm',
        materialName: 'PAL 18 white',
        sheet: { length: 2800, width: 2070 },
        parts: [],
        kerf: 4,
        trim: 10,
        grain: false,
      },
    ],
    results: [
      {
        materialId: 'm',
        valid: true,
        errors: [],
        sheets: [],
        unplaced: [{ key: 'p', reason: 'too large' }],
        stats,
      },
    ],
  }),
}));

afterEach(() => {
  cleanup();
  setLang('en');
  setPrintLang('ro');
});

describe('A24-065: a sheet count that leaves a part out says so', () => {
  it('marks the count in the table and the board heading', () => {
    const { container } = render(<Sheets />);
    expect(container.textContent).toContain('2 (incomplete)');
    expect(container.textContent).toContain(', incomplete');
  });
});

describe('A24-046, A24-047: one Russian name for the cut list and adjustable shelves', () => {
  it('uses «список деталей» in the pin warning, on screen and in print', async () => {
    await loadDictionary('ru');
    setLang('ru');
    setPrintLang('ru');
    for (const text of [pinWarning(), pinWarningRo()]) {
      expect(text).toContain('списку деталей');
      expect(text).not.toContain('карте раскроя');
    }
    const short = t(
      'This space has {holes|# shelf-pin hole height|# shelf-pin hole heights} for {n} adjustable shelves: each needs its own. Use fewer shelves, make them fixed or make the space taller.',
      { holes: 1, n: 2 },
    );
    expect(short).toContain('регулируемых полок 2');
  });
});
