/**
 * MU-02 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-02: Core goldens"; RC-15 step 2 in
 * testing-audit.md section 6.6, AUD-023): the full ordered panel list `buildModel` gives for every template and every
 * catalog variant, and the project model's panel list for every sample project, compared with a committed JSON.
 * Every field of every panel is pinned (id, node, role, label, board, box, axes, bands, pin rows, handle holes, shape,
 * front, hinge, drawer), so a one-millimetre change to one box fails here. Written against the unchanged code.
 *
 * The golden is written only with `WRITE_GOLDEN=1` (the switch tests/diagnostic-golden.test.ts,
 * tests/project-rows-golden.test.ts and tests/commit-project-golden.test.ts use); the checking run never writes it:
 *   WRITE_GOLDEN=1 pnpm exec vitest run tests/model-golden.test.ts
 *
 * Ids: a panel id is built from its space id (packages/core/src/cabinet.ts), and space ids come from `newId`, which is random
 * (packages/core/src/design.ts). `crypto.randomUUID`, `Math.random` and `Date` are seeded as in
 * tests/commit-project-golden.test.ts, and then every generated id is renamed by its first appearance inside its own
 * entry (`id0`, `id1`, …), as the migration roadmap proposes: the golden pins the structure of an id and which panels
 * share a space, not the id text, and a change in how many ids an earlier entry draws does not shift a later entry.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { catalogFamilies, insertable, insertVariant } from '@furniture-builder/core/catalog';
import { templates } from '@furniture-builder/core/design';
import { buildProjectModel } from '@furniture-builder/core/project';
import type { Panel } from '@furniture-builder/core/types';
import { sampleProjects } from './fixtures/mobila';

const NOW = new Date('2026-12-01T00:00:00.000Z');
const golden = new URL('./fixtures/model-golden.json', import.meta.url);

/** Every id the seeded `randomUUID` handed out (the 8-character prefix `newId` keeps). */
const issued = new Set<string>();
let counter = 0;
let seed = 4242;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(() => {
    counter += 1;
    const hex = (0xb0000000 + counter).toString(16);
    issued.add(hex);
    return `${hex}-0000-4000-8000-000000000000` as `${string}-${string}-${string}-${string}-${string}`;
  });
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  });
});
afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** The generated ids of one entry renamed by first appearance; ids this file's seed did not issue are kept. */
function normalised(panels: Panel[]): unknown[] {
  const names = new Map<string, string>();
  const s = JSON.stringify(panels).replace(/(?<![0-9a-z])[0-9a-f]{8}(?![0-9a-z])/g, (id) => {
    if (!issued.has(id)) return id;
    if (!names.has(id)) names.set(id, `id${names.size}`);
    return names.get(id)!;
  });
  return JSON.parse(s) as unknown[];
}

function entries(): [string, unknown[]][] {
  const out: [string, unknown[]][] = [];
  for (const t of templates)
    out.push([`template:${t.id}`, normalised(buildModel(t.create()).panels)]);
  for (const f of catalogFamilies)
    for (const v of f.variants) {
      const d = insertVariant(f, v, NOW.toISOString());
      // A variant `insertVariant` cannot make is pinned as such, so a variant that starts or stops building shows.
      out.push([
        `catalog:${f.id}/${v.id}`,
        d ? normalised(buildModel(d).panels) : ['not inserted'],
      ]);
    }
  for (const s of sampleProjects)
    out.push([`sample:${s.id}`, normalised(buildProjectModel(s.create()).model.panels)]);
  return out;
}

/** One line per panel, so a diff of the golden names the panel that moved. */
function serialise(rows: [string, unknown[]][]): string {
  const body = rows
    .map(
      ([k, panels]) =>
        `${JSON.stringify(k)}: [\n${panels.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]`,
    )
    .join(',\n');
  return `{\n${body}\n}\n`;
}

describe('MU-02 model golden: every panel of every template, catalog variant and sample project', () => {
  it('the ordered panel lists match the committed golden', () => {
    const rows = entries();
    if (process.env.WRITE_GOLDEN) writeFileSync(golden, serialise(rows));
    expect(existsSync(golden), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
    const want = JSON.parse(readFileSync(golden, 'utf8')) as Record<string, unknown[]>;
    const got = Object.fromEntries(rows);
    // Same entries in the same order first, so a missing or added template or variant is named on its own.
    expect(Object.keys(got)).toEqual(Object.keys(want));
    for (const [k, panels] of rows) expect(panels, k).toEqual(want[k]);
  });

  it('the golden covers every template, catalog variant and sample project, and every built entry has panels', () => {
    const rows = entries();
    const variants = catalogFamilies.flatMap((f) => f.variants.map((v) => [f.id, v] as const));
    expect(rows.length).toBe(templates.length + variants.length + sampleProjects.length);
    // A variant that cannot be built yet (`insertable` false: requirements not built or no design) is pinned as
    // 'not inserted'; at the baseline that is 10 variants (sink false front, blanket chest, beds, bunks and others).
    const skipped = variants
      .filter(([, v]) => !insertable(v))
      .map(([f, v]) => `catalog:${f}/${v.id}`);
    expect(rows.filter(([, p]) => p[0] === 'not inserted').map(([k]) => k)).toEqual(skipped);
    for (const [k, panels] of rows) expect(panels.length, k).toBeGreaterThan(0);
    expect(skipped).toHaveLength(10);
  });
});
