/**
 * MU-02 (architecture audit RC-16): one stored design per readable `schemaVersion` (`tests/fixtures/designs/v<N>.json`,
 * fixed ids, never regenerated from a template) goes through `upgradeDesign` and must equal the committed result in
 * `tests/fixtures/upgrade-golden.json`. Upgrading a current document changes nothing. A new `SCHEMA_VERSION` fails the
 * "every version has a fixture" check until `v<N>.json` is added.
 *
 * The result file is written only on request (`WRITE_CORE_GOLDEN=1`, the switch of `tests/model-golden.test.ts`); a
 * plain run never writes (AUD-023). Only designs are covered: a project document has no upgrade step, every version
 * in `PROJECT_SCHEMAS` loads unchanged (`src/core/projectDoc.ts`).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../src/core/build';
import { SCHEMA_VERSION, upgradeDesign, validateDesign } from '../src/core/design';
import type { Design } from '../src/core/types';

const dir = new URL('./fixtures/designs/', import.meta.url);
const golden = new URL('./fixtures/upgrade-golden.json', import.meta.url);

const names = readdirSync(dir)
  .filter((n) => n.endsWith('.json'))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const load = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as Design;
const versionOf = (name: string) => Number(/^v(\d+)/.exec(name)![1]);

describe('design upgrade matrix (MU-02)', () => {
  it('has a stored design for every version the app still reads', () => {
    for (let v = 1; v <= SCHEMA_VERSION; v++) expect(names, `v${v}.json`).toContain(`v${v}.json`);
    for (const n of names) expect(versionOf(n), n).toBeLessThanOrEqual(SCHEMA_VERSION);
  });

  it('every stored design is valid and says the version its file name says', () => {
    for (const n of names) {
      const d = load(n);
      expect(validateDesign(d), n).toEqual([]);
      expect(d.schemaVersion, n).toBe(versionOf(n));
    }
  });

  it('each upgrades to the committed result, without touching the stored document', () => {
    const now: Record<string, Design> = {};
    for (const n of names) {
      const d = load(n);
      const before = structuredClone(d);
      now[n] = upgradeDesign(d);
      expect(d, `${n} was changed in place`).toEqual(before);
    }
    if (process.env.WRITE_CORE_GOLDEN) {
      const lines = Object.entries(now).map(
        ([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`,
      );
      writeFileSync(golden, `{\n${lines.join(',\n')}\n}\n`);
    }
    expect(existsSync(golden), 'golden missing: run with WRITE_CORE_GOLDEN=1').toBe(true);
    const expected = JSON.parse(readFileSync(golden, 'utf8')) as Record<string, Design>;
    expect(Object.keys(now)).toEqual(Object.keys(expected));
    for (const n of names) expect(now[n], n).toEqual(expected[n]);
  });

  it('every result is current, valid and stays the same when upgraded again', () => {
    for (const n of names) {
      const up = upgradeDesign(load(n));
      expect(up.schemaVersion, n).toBe(SCHEMA_VERSION);
      expect(validateDesign(up), n).toEqual([]);
      expect(up.cutting, n).toBeDefined();
      expect(
        up.materials.every((m) => m.sheet),
        n,
      ).toBe(true);
      expect(upgradeDesign(up), n).toBe(up);
    }
  });

  it('a current document is returned as it is (same object)', () => {
    const d = load(`v${SCHEMA_VERSION}.json`);
    expect(upgradeDesign(d)).toBe(d);
  });

  it('a current document missing its cutting settings or a sheet is completed, nothing else changes', () => {
    const d = load('v15-missing-cutting-and-sheet.json');
    const up = upgradeDesign(d);
    expect(up).not.toBe(d);
    expect(up.cutting).toBeDefined();
    expect(up.materials.every((m) => m.sheet)).toBe(true);
    expect({ ...up, cutting: undefined, materials: [] }).toEqual({
      ...d,
      cutting: undefined,
      materials: [],
    });
  });

  it('the model of an upgraded design is the same for every version that holds the same content', () => {
    const panels = (n: string) => buildModel(upgradeDesign(load(n))).panels;
    const group = (from: number, to: number) =>
      names.filter((n) => /^v\d+\.json$/.test(n) && versionOf(n) >= from && versionOf(n) <= to);
    for (const [from, to] of [
      [1, 8],
      [9, SCHEMA_VERSION],
    ]) {
      const [first, ...rest] = group(from, to);
      expect(panels(first).length, first).toBeGreaterThan(0);
      for (const n of rest) expect(panels(n), `${n} against ${first}`).toEqual(panels(first));
    }
  });
});
