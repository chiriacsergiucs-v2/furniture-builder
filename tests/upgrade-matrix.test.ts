/**
 * MU-02 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-02: Core goldens"; RC-17 in
 * testing-audit.md, AUD-028): one stored design per `schemaVersion` (tests/fixtures/designs/v<N>.json, N = 1 to
 * `SCHEMA_VERSION`) is read by today's code: it validates, `upgradeDesign` turns it into the committed result, the
 * result validates and builds; upgrading a current document changes nothing (the same object comes back).
 *
 * The fixtures are frozen inputs: written once from the Sideboard template with fixed ids and stamps, then each
 * version given the fields it introduced, cumulatively, where the shape was simple: 1 has no cutting settings and no
 * stock sheets; 2 has them (ADR-019); 3 a board's edge band; 4 a board per part; 6 a board per role; 8 an edge band
 * per part; 9 a split's remainder order; 12 a kit; 14 a band overhang; 15 a board's leftovers; 16 to 19 the same shape (their fields have their own fixtures).
 * G-667: the fields of 5, 7, 10, 11 and 13 need other shapes, so each has a second fixture (`extras`, v<N>-<tag>.json)
 * built from the same version's Sideboard fixture: 5 seller products on a hardware line and an added seller item
 * (ADR-161); 7 a blind corner hung on the wall (ADR-177); 10 staggered rows (ADR-282); 11 Open both sides (ADR-292);
 * 13 merged assembly steps (ADR-300); 16 a mirrored sliding set (ADR-315); 17 a mirrored sink-drawer notch (ADR-316); 18 a cabinet with no top (ADR-321); 19 a closed cell (ADR-293). Each extra is checked like vN.json and must fail validation one version lower.
 * The fixtures are never rewritten by a test. A new `SCHEMA_VERSION` fails here until its fixture is added.
 *
 * The upgrade golden is written only with `WRITE_GOLDEN=1` (the switch tests/diagnostic-golden.test.ts,
 * tests/project-rows-golden.test.ts and tests/commit-project-golden.test.ts use); the checking run never writes it:
 *   WRITE_GOLDEN=1 pnpm exec vitest run tests/upgrade-matrix.test.ts
 *
 * Pinned as-is: `upgradeDesign` only stamps the current version, adds `cutting` when missing and a stock sheet per
 * board when missing (by the board's name, MDF or not); every other field passes through unchanged. Its doc comment
 * says "Older versions → 19" and it stamps 19 (packages/core/src/design.ts).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { SCHEMA_VERSION, upgradeDesign, validateDesign } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';

const golden = new URL('./fixtures/upgrade-matrix-golden.json', import.meta.url);
const versions = Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1);
const fixtureUrl = (v: number | string) =>
  new URL(`./fixtures/designs/v${v}.json`, import.meta.url);
const fixture = (v: number | string) => JSON.parse(readFileSync(fixtureUrl(v), 'utf8')) as Design;
/** G-667: a fixture per version whose own field the Sideboard fixture cannot carry, with the version it needs. */
const extras: [name: string, version: number][] = [
  ['5-seller', 5],
  ['7-corner', 7],
  ['10-stagger', 10],
  ['11-two-faced', 11],
  ['13-merged', 13],
  ['16-sliding', 16],
  ['17-notch', 17],
  ['18-no-top', 18],
  ['19-infill', 19],
];
/** Every fixture: one per version, then the extras (golden keys keep this order). */
const all: (number | string)[] = [...versions, ...extras.map(([n]) => n)];

function matrix() {
  return Object.fromEntries(
    all.map((v) => {
      const stored = fixture(v);
      const before = structuredClone(stored);
      const upgraded = upgradeDesign(stored);
      // The stored document is never changed in place.
      expect(stored, `v${v} mutated`).toEqual(before);
      const model = buildModel(upgraded);
      return [
        `v${v}`,
        {
          storedMessages: validateDesign(before),
          upgradedMessages: validateDesign(upgraded),
          panels: model.panels.length,
          diagnostics: model.diagnostics.map((d) => [d.severity, d.code]),
          upgraded,
        },
      ];
    }),
  );
}

describe('MU-02 design upgrade matrix', () => {
  it('a fixture exists for every readable schemaVersion, and each is stamped with its own version', () => {
    for (const v of versions) {
      expect(existsSync(fixtureUrl(v)), `tests/fixtures/designs/v${v}.json`).toBe(true);
      expect(fixture(v).schemaVersion).toBe(v);
    }
    expect(existsSync(fixtureUrl(SCHEMA_VERSION + 1))).toBe(false);
  });

  it("each extra fixture is stamped with its version and carries that version's own field (G-667)", () => {
    for (const [name, v] of extras) {
      const d = fixture(name);
      expect(d.schemaVersion, name).toBe(v);
      expect(validateDesign(d), name).toEqual([]);
      // The field is the version's own: the same document stamped one version lower is refused.
      expect(validateDesign({ ...d, schemaVersion: v - 1 }).length, name).toBeGreaterThan(0);
    }
    const d = (n: string) => fixture(n);
    expect(d('5-seller').hardwareProducts).toBeDefined();
    expect(d('5-seller').sellerItems).toBeDefined();
    const corner = d('7-corner').product;
    expect(corner.kind === 'corner' && corner.params.mount).toBe('wall');
    expect(JSON.stringify(d('10-stagger').product)).toContain('"stagger"');
    const open = d('11-two-faced').product;
    expect(open.kind === 'cabinet' && open.params.twoFaced).toBe(true);
    expect(d('13-merged').assembly?.merged?.length).toBeGreaterThan(0);
  });

  it('every stored version validates, upgrades to the committed result and still validates', () => {
    const now = matrix();
    if (process.env.WRITE_GOLDEN) writeFileSync(golden, `${JSON.stringify(now, null, 1)}\n`);
    expect(existsSync(golden), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
    const want = JSON.parse(readFileSync(golden, 'utf8')) as Record<string, unknown>;
    expect(Object.keys(now)).toEqual(Object.keys(want));
    for (const [k, row] of Object.entries(now)) {
      expect(row, k).toEqual(want[k]);
      expect(row.storedMessages, k).toEqual([]);
      expect(row.upgradedMessages, k).toEqual([]);
      expect(row.upgraded.schemaVersion, k).toBe(SCHEMA_VERSION);
    }
  });

  it('upgrading a current document changes nothing and returns the same object', () => {
    const d = fixture(SCHEMA_VERSION);
    const copy = structuredClone(d);
    expect(upgradeDesign(d)).toBe(d);
    expect(d).toEqual(copy);
    // Upgrading twice is the same as once, for every fixture.
    for (const v of all) {
      const once = upgradeDesign(fixture(v));
      expect(upgradeDesign(once), `v${v}`).toBe(once);
    }
  });

  it('an upgraded old version differs from the stored one only by the stamp, cutting and stock sheets', () => {
    for (const v of all) {
      const stored = fixture(v) as unknown as Record<string, unknown>;
      const up = upgradeDesign(fixture(v)) as unknown as Record<string, unknown>;
      const changed = Object.keys(up).filter(
        (k) => JSON.stringify(up[k]) !== JSON.stringify(stored[k]),
      );
      // Pinned as found: version 1 gains cutting and sheets; 2 to 14 change only the stamp; 15 nothing.
      const version = fixture(v).schemaVersion;
      const want =
        version === 1
          ? ['schemaVersion', 'materials', 'cutting']
          : version < SCHEMA_VERSION
            ? ['schemaVersion']
            : [];
      expect(changed.sort(), `v${v}`).toEqual(want.sort());
    }
  });
});
