/**
 * MU-02 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-02: Core goldens"; RC-16 in
 * testing-audit.md, AUD-028): a corpus of broken design documents and the exact ordered message list
 * `validateDesign` returns for each, compared with a committed JSON. A reordered, dropped, merged or reworded check
 * shows as a diff. Written against the unchanged code; every message is pinned as found, including the surprises
 * marked "pinned as-is" below.
 *
 * The golden is written only with `WRITE_GOLDEN=1` (the switch tests/diagnostic-golden.test.ts,
 * tests/project-rows-golden.test.ts and tests/commit-project-golden.test.ts use); the checking run never writes it:
 *   WRITE_GOLDEN=1 pnpm exec vitest run tests/validate-design-golden.test.ts
 *
 * Determinism: the corpus starts from the committed fixtures in tests/fixtures/designs/ (fixed ids and stamps);
 * the few cases built from a template (corner, desk, panel, loose panels, frame) run with `crypto.randomUUID`,
 * `Math.random` and `Date` seeded as tests/commit-project-golden.test.ts does, and none of their messages names an
 * id. Messages are the English text (`t()` with no language chosen).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION, templates, validateDesign } from '@furniture-builder/core/design';

const golden = new URL('./fixtures/validate-design-golden.json', import.meta.url);

let counter = 0;
let seed = 777;
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T00:00:00.000Z'));
  vi.spyOn(globalThis.crypto, 'randomUUID').mockImplementation(() => {
    counter += 1;
    const hex = (0xc0000000 + counter).toString(16);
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

/* eslint-disable @typescript-eslint/no-explicit-any -- the corpus writes broken documents on purpose */
type Doc = Record<string, any>;

/** A committed fixture of schemaVersion `v` (tests/fixtures/designs/v<v>.json), as a fresh object. */
const fixture = (v: number): Doc =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/designs/v${v}.json`, import.meta.url), 'utf8'),
  ) as Doc;
/** The current fixture changed by `fn`. */
const cur = (fn: (d: Doc) => void, v = SCHEMA_VERSION): Doc => {
  const d = fixture(v);
  fn(d);
  return d;
};
const params = (d: Doc) => d.product.params as Doc;
const fromTemplate = (id: string, fn: (d: Doc) => void): Doc => {
  const d = structuredClone(templates.find((x) => x.id === id)!.create()) as unknown as Doc;
  fn(d);
  return d;
};

/** The corpus: name → document. Order is the golden's order. */
function corpus(): [string, unknown][] {
  return [
    // Shape of the document itself.
    ['valid current fixture', fixture(SCHEMA_VERSION)],
    ['null', null],
    ['array', []],
    ['string', 'design'],
    ['empty object', {}],
    ['schemaVersion 0', cur((d) => (d.schemaVersion = 0))],
    ['schemaVersion next', cur((d) => (d.schemaVersion = SCHEMA_VERSION + 1))],
    ['schemaVersion as text', cur((d) => (d.schemaVersion = String(SCHEMA_VERSION)))],
    ['missing id', cur((d) => delete d.id)],
    ['empty name', cur((d) => (d.name = ''))],
    ['cutting kerf 21', cur((d) => (d.cutting = { kerf: 21 }))],
    ['cutting not an object', cur((d) => (d.cutting = 'thin'))],
    // Materials.
    ['materials missing', cur((d) => delete d.materials)],
    ['materials empty', cur((d) => (d.materials = []))],
    // Pinned as-is: a material that fails its check is not added to the known ids, so every reference to it reports
    // "refers to an unknown material" as well (the fixture's part and role boards and the cabinet's five references).
    // Likewise `schemaVersion 0` reports every version gate the fixture's fields cross.
    ['material thickness 0', cur((d) => (d.materials[0].thickness = 0))],
    ['material thickness 201', cur((d) => (d.materials[0].thickness = 201))],
    ['material grain as text', cur((d) => (d.materials[0].grain = 'yes'))],
    ['material not an object', cur((d) => (d.materials[2] = 7))],
    ['sheet trim too large', cur((d) => (d.materials[0].sheet.trim = 1100))],
    ['sheet length 99', cur((d) => (d.materials[0].sheet.length = 99))],
    ['leftovers at schemaVersion 14', cur((d) => (d.schemaVersion = 14))],
    [
      'leftovers 51 pieces',
      cur((d) => (d.materials[1].leftovers = Array(51).fill({ length: 100, width: 100 }))),
    ],
    ['leftover 0.5 mm', cur((d) => (d.materials[1].leftovers = [{ length: 100.5, width: 100 }]))],
    ['leftover 20 001 mm', cur((d) => (d.materials[1].leftovers = [{ length: 20001, width: 1 }]))],
    ['stock roll', cur((d) => (d.materials[2].stock = 'roll'))],
    ['stock lengths 50', cur((d) => (d.materials[2].lengths = [50]))],
    ['stock lengths empty', cur((d) => (d.materials[2].lengths = []))],
    ['finish shiny', cur((d) => (d.materials[2].finish = 'shiny'))],
    ['band unknown kind', cur((d) => (d.materials[0].band.kind = 'tape'))],
    [
      'band every field wrong',
      cur(
        (d) =>
          (d.materials[0].band = {
            kind: 'x',
            thickness: 0,
            width: 101,
            code: 5,
            allowance: -1,
            overhang: 11,
            edgebander: ' ',
          }),
      ),
    ],
    [
      'front band width 0',
      cur((d) => (d.materials[2].frontBand = { kind: 'abs', thickness: 10, width: 0 })),
    ],
    ['duplicate material', cur((d) => (d.materials[1].id = 'pal18'))],
    // Pinned as-is: the first failing check of a material hides the later ones (an `else if` chain), so a material
    // with a bad sheet and a bad finish reports the sheet only.
    [
      'material with bad sheet and bad finish',
      cur((d) => {
        d.materials[0].sheet.length = 1;
        d.materials[0].finish = 'shiny';
      }),
    ],
    // Product.
    ['product missing', cur((d) => delete d.product)],
    ['product params missing', cur((d) => delete d.product.params)],
    ['unknown product kind', cur((d) => (d.product.kind = 'sofa'))],
    ['width 600.5', cur((d) => (params(d).width = 600.5))],
    ['height negative', cur((d) => (params(d).height = -1))],
    ['depth over 100 m', cur((d) => (params(d).depth = 100_001))],
    ['body material unknown', cur((d) => (params(d).bodyMaterialId = 'oak'))],
    ['drawer settings missing', cur((d) => delete params(d).drawers)],
    ['drawer box material unknown', cur((d) => (params(d).drawers.boxMaterialId = 'nope'))],
    ['top joint wrong', cur((d) => (params(d).top = 'under'))],
    ['bottom joint wrong', cur((d) => (params(d).bottom = 'over'))],
    ['top kind wrong', cur((d) => (params(d).topKind = 'glass'))],
    ['top layers 3', cur((d) => (params(d).topLayers = 3))],
    ['shelf clearance 21', cur((d) => (params(d).shelfClearance = 21))],
    ['pin row setback 7', cur((d) => (params(d).pinRowSetback = 7))],
    ['front style wrong', cur((d) => (params(d).frontStyle = 'flush'))],
    ['mount wrong', cur((d) => (params(d).mount = 'ceiling'))],
    ['back wrong', cur((d) => (params(d).back = 'glued'))],
    ['open both sides with a back', cur((d) => (params(d).twoFaced = true))],
    [
      'open both sides at schemaVersion 10',
      cur((d) => {
        params(d).twoFaced = true;
        params(d).back = 'none';
      }, 10),
    ],
    // Spaces.
    ['unknown space kind', cur((d) => (params(d).interior.children[0].kind = 'bin'))],
    ['split with one size short', cur((d) => params(d).interior.sizes.pop())],
    ['drawers count 0', cur((d) => (params(d).interior.children[1].count = 0))],
    ['duplicate space id', cur((d) => (params(d).interior.children[2].id = 'left-1'))],
    ['interior missing', cur((d) => delete params(d).interior)],
    // Version gates.
    [
      'remainder order at schemaVersion 8',
      cur((d) => (params(d).interior.remainderFirst = true), 8),
    ],
    ['stagger at schemaVersion 9', cur((d) => (params(d).interior.stagger = {}), 9)],
    ['band guide at schemaVersion 13', cur((d) => (d.materials[0].band.overhang = 5), 13)],
    ['part boards at schemaVersion 3', cur((d) => (d.partMaterials = { x: 'pal18' }), 3)],
    ['part board unknown material', cur((d) => (d.partMaterials = { x: 'nope' }))],
    ['part boards not an object', cur((d) => (d.partMaterials = []))],
    ['role boards at schemaVersion 5', cur((d) => (d.roleMaterials = { side: 'pal18' }), 5)],
    ['role board unknown role', cur((d) => (d.roleMaterials = { lid: 'pal18' }))],
    [
      'part bands at schemaVersion 7',
      cur((d) => (d.partBands = { x: { kind: 'abs', thickness: 10, width: 22 } }), 7),
    ],
    [
      'role band unknown role',
      cur((d) => (d.roleBands = { lid: { kind: 'abs', thickness: 10, width: 22 } })),
    ],
    ['part band invalid', cur((d) => (d.partBands = { x: { kind: 'abs' } }))],
    ['owned parts at schemaVersion 8', cur((d) => (d.ownedParts = 'all'), 8)],
    ['variables at schemaVersion 8', cur((d) => (d.variables = []), 8)],
    ['variables not a list', cur((d) => (d.variables = {}))],
    ['seller products at schemaVersion 4', cur((d) => (d.sellerItems = []), 4)],
    ['hardware product invalid', cur((d) => (d.hardwareProducts = { hinge: { per: 0 } }))],
    ['seller items not a list', cur((d) => (d.sellerItems = {}))],
    // Catalog metadata.
    ['catalog not an object', cur((d) => (d.catalog = 'x'))],
    ['catalog brand a number', cur((d) => (d.catalog = { brand: 5 }))],
    ['kit at schemaVersion 11', cur((d) => (d.catalog = { kit: { allow: ['size'] } }), 11)],
    ['kit empty', cur((d) => (d.catalog = { kit: { allow: [] } }))],
    ['kit edit twice', cur((d) => (d.catalog = { kit: { allow: ['size', 'size'] } }))],
    ['catalog origin invalid', cur((d) => (d.catalog = { origin: { catalogId: 'x' } }))],
    [
      'origin room Custom at schemaVersion 11',
      cur((d) => {
        d.catalog = {
          origin: {
            catalogId: 'c',
            revision: 1,
            productName: 'p',
            takenAt: 't',
            rooms: ['custom'],
          },
        };
      }, 11),
    ],
    [
      'origin rooms at schemaVersion 8',
      cur((d) => {
        d.catalog = {
          origin: { catalogId: 'c', revision: 1, productName: 'p', takenAt: 't', rooms: ['attic'] },
        };
      }, 8),
    ],
    [
      'origin link javascript',
      cur((d) => {
        d.catalog = {
          origin: {
            catalogId: 'c',
            revision: 1,
            productName: 'p',
            takenAt: 't',
            sourceUrl: 'javascript:alert(1)',
          },
        };
      }),
    ],
    // Assembly steps.
    ['assembly at schemaVersion 8', cur((d) => (d.assembly = { order: [] }), 8)],
    ['assembly not an object', cur((d) => (d.assembly = 'x'))],
    // Many problems at once: the order of the list is pinned.
    [
      'many problems at once',
      cur((d) => {
        d.schemaVersion = 3;
        d.cutting = { kerf: 50 };
        d.name = 5;
        d.materials[0].thickness = 0;
        d.materials[1].id = 'mdf18';
        params(d).width = 1.5;
        params(d).bodyMaterialId = 'nope';
        params(d).top = 'x';
        params(d).interior.kind = 'nothing';
      }),
    ],
    // Other product kinds, from templates.
    [
      'corner mount at schemaVersion 6',
      fromTemplate('corner-l', (d) => {
        d.schemaVersion = 6;
        d.product.params.mount = 'wall';
      }),
    ],
    [
      'corner variant wrong',
      fromTemplate('corner-blind', (d) => (d.product.params.variant = 'round')),
    ],
    [
      'corner wing interior missing',
      fromTemplate('corner-l', (d) => delete d.product.params.wingInterior),
    ],
    [
      'desk support wrong',
      fromTemplate('desk-pedestal', (d) => (d.product.params.support = 'legs')),
    ],
    [
      'desk pedestal missing',
      fromTemplate('desk-pedestal', (d) => delete d.product.params.pedestal),
    ],
    ['desk modesty wrong', fromTemplate('desk-gables', (d) => (d.product.params.modesty = {}))],
    ['loose panels not a list', fromTemplate('panels', (d) => (d.product.params.panels = {}))],
    [
      'loose panel quantity 0 and a bad joint',
      fromTemplate('panels', (d) => {
        d.product.params.panels[0].quantity = 0;
        d.product.params.joints = [{ kind: 'glued', a: 'x', b: 'x' }];
      }),
    ],
  ];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function results(): [string, string[]][] {
  return corpus().map(([name, doc]) => [name, validateDesign(doc)]);
}

describe('MU-02 validateDesign message golden', () => {
  it('every corpus document gives the committed ordered message list', () => {
    const now = results();
    if (process.env.WRITE_GOLDEN)
      writeFileSync(golden, `${JSON.stringify(Object.fromEntries(now), null, 1)}\n`);
    expect(existsSync(golden), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
    const want = JSON.parse(readFileSync(golden, 'utf8')) as Record<string, string[]>;
    expect(now.map(([k]) => k)).toEqual(Object.keys(want));
    for (const [k, msgs] of now) expect(msgs, k).toEqual(want[k]);
  });

  it('the corpus names are unique, the valid fixture passes and every broken case reports at least one message', () => {
    const now = results();
    expect(new Set(now.map(([k]) => k)).size).toBe(now.length);
    for (const [k, msgs] of now)
      if (k === 'valid current fixture') expect(msgs, k).toEqual([]);
      else expect(msgs.length, k).toBeGreaterThan(0);
  });
});
