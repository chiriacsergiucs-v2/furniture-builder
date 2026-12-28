import { describe, expect, it } from 'vitest';
import { parsePricesCsv } from '@furniture-builder/core/prices';

// A price file without a header row, whose names hold more commas than the line has semicolons.
describe('headerless price lists', () => {
  it('keeps `;` as the separator when the first row has commas in its name', () => {
    const { prices, problems } = parsePricesCsv('board:Oak, light, matte, 18;sheet;100\n');
    expect(problems).toEqual([]);
    expect(prices).toEqual([{ id: 'board:Oak, light, matte, 18', unit: 'sheet', amount: 10000 }]);
  });
  it('still reads a comma file', () => {
    expect(parsePricesCsv('board:Oak,sheet,100\n').prices).toHaveLength(1);
  });
});
