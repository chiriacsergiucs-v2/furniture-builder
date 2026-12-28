import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// ADR-326: Metro picks sources.native.ts, so a seller added to one list and not the other would be missing on a phone.
const ids = (file: string) =>
  [
    ...readFileSync(`packages/core/src/sellers/${file}`, 'utf8').matchAll(/^\s+id: '([^']+)'/gm),
  ].map((m) => m[1]);

describe('the seller lists', () => {
  it('name the same sellers on the web and on the phone', () => {
    expect(ids('sources.ts').length).toBeGreaterThan(0);
    expect(ids('sources.native.ts')).toEqual(ids('sources.ts'));
  });
});
