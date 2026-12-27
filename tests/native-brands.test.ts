import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the native brand list matches the brand folder (ADR-326)', () => {
  expect(readdirSync('src/core/catalog/brands').filter((f) => f.endsWith('.json'))).toEqual([]);
});
