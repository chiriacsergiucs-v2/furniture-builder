import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

it('the native brand list matches the brand folder (ADR-326)', () => {
  expect(
    readdirSync('packages/core/src/catalog/brands').filter((f) => f.endsWith('.json')),
  ).toEqual([]);
});
