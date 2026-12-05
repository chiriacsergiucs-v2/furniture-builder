/**
 * MU-02 (architecture audit RC-15, RC-17): the full ordered panel list of every template, every catalog variant and
 * every sample project, compared with `tests/fixtures/model-golden.json`. Every panel field is pinned (id, role, label,
 * box, board, bands, pin rows, handle holes, shape, front and drawer fields), so a one-millimetre change to one box
 * fails here.
 *
 * Ids: a panel id is built from its space's id and space ids are random (`newId`), so each random id is replaced by
 * `#1`, `#2`… in order of first appearance before the list is written or compared. The golden then pins which panels
 * share a space, not the id text.
 *
 * The golden is written only on request: `pnpm exec vitest run tests/model-golden.test.ts` with
 * `WRITE_CORE_GOLDEN=1` rewrites it; a plain run never writes (AUD-023). The same switch rewrites
 * `tests/fixtures/upgrade-golden.json` for `tests/upgrade-matrix.test.ts`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../src/core/build';
import { catalogFamilies, insertVariant } from '../src/core/catalog';
import { templates } from '../src/core/design';
import { buildProjectModel } from '../src/core/project';
import type { Panel } from '../src/core/types';
import { sampleProjects } from './fixtures/mobila';

const NOW = '2026-11-07T00:00:00.000Z';
const file = new URL('./fixtures/model-golden.json', import.meta.url);

/** The random ids of one listing replaced by `#1`, `#2`… in order of first appearance (8 hex characters, as `newId`). */
function normalise(lines: string[]): string[] {
  const seen = new Map<string, string>();
  return lines.map((line) =>
    line.replace(/(?<=["/:])[0-9a-f]{8}(?=["/])/g, (id) => {
      if (!seen.has(id)) seen.set(id, `#${seen.size + 1}`);
      return seen.get(id)!;
    }),
  );
}

/** The panels in model order with their ids numbered across the whole entry. */
const rows = (panels: Panel[]): unknown[] =>
  normalise(panels.map((p) => JSON.stringify(p))).map((l) => JSON.parse(l) as unknown);

function listing(): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  for (const t of templates) out[`template:${t.id}`] = rows(buildModel(t.create()).panels);
  for (const f of catalogFamilies)
    for (const v of f.variants) {
      const d = insertVariant(f, v, NOW);
      if (d) out[`catalog:${f.id}/${v.id}`] = rows(buildModel(d).panels);
    }
  for (const s of sampleProjects)
    out[`sample:${s.id}`] = rows(buildProjectModel(s.create()).model.panels);
  return out;
}

/** One entry per line, so a change shows as a readable diff. */
const serialise = (g: Record<string, unknown[]>): string =>
  `{\n${Object.entries(g)
    .map(([k, v]) => `${JSON.stringify(k)}: [\n${v.map((l) => JSON.stringify(l)).join(',\n')}\n]`)
    .join(',\n')}\n}\n`;

describe('model golden (MU-02)', () => {
  it('the ordered panels of every template, catalog variant and sample project match the committed golden', () => {
    const now = listing();
    if (process.env.WRITE_CORE_GOLDEN) writeFileSync(file, serialise(now));
    expect(existsSync(file), 'golden missing: run with WRITE_CORE_GOLDEN=1').toBe(true);
    const golden = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown[]>;
    expect(Object.keys(now)).toEqual(Object.keys(golden));
    for (const key of Object.keys(now)) expect(now[key], key).toEqual(golden[key]);
  });

  it('is the same on a second call (ids are numbered, not copied)', () => {
    expect(listing()).toEqual(listing());
  });

  it('covers every template, catalog variant that opens and sample project', () => {
    const keys = Object.keys(listing());
    expect(keys.filter((k) => k.startsWith('template:'))).toHaveLength(templates.length);
    expect(keys.filter((k) => k.startsWith('sample:'))).toHaveLength(sampleProjects.length);
    expect(keys.length).toBeGreaterThan(100);
  });
});
