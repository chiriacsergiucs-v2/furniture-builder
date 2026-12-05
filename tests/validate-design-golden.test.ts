/**
 * MU-02 (architecture audit RC-16): a corpus of broken design documents and the exact ordered message list
 * `validateDesign` returns for each, committed in `tests/fixtures/validate-design-golden.json`. A reworded message, a
 * message that moves, appears or disappears fails here. Messages are English (`t()` without a language set).
 *
 * The golden is written only on request: `WRITE_CORE_GOLDEN=1 pnpm exec vitest run tests/validate-design-golden.test.ts`
 * (a plain run never writes, AUD-023).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { templates, validateDesign } from '../src/core/design';

const file = new URL('./fixtures/validate-design-golden.json', import.meta.url);

// Corpus documents are edited into broken shapes on purpose, so they are loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

/** A template's design with its random ids and times replaced, so the corpus is the same on every run. */
function fixed(id: string): Doc {
  const d = templates.find((t) => t.id === id)!.create();
  let text = JSON.stringify(d);
  const ids = [...new Set([...text.matchAll(/"id":"([0-9a-f]{8})"/g)].map((m) => m[1]))];
  ids.forEach((x, i) => (text = text.split(x).join(`id${i + 1}`)));
  const out = JSON.parse(text) as Doc;
  out.createdAt = out.updatedAt = '2026-12-01T00:00:00.000Z';
  return out;
}

const cabinet = () => fixed('base-door');
const withParams = (patch: Doc) => (d: Doc) => Object.assign(d.product.params, patch);
const withMaterial = (patch: Doc) => (d: Doc) => Object.assign(d.materials[0], patch);

const leaf = (id: string): Doc => ({ id, kind: 'shelves', count: 1 });
const fr = (): Doc => ({ mode: 'fr', value: 1 });
const split = (children: Doc[], sizes: Doc[]): Doc => ({
  id: 's',
  kind: 'split',
  axis: 'x',
  children,
  sizes,
});

const mutations: [string, (d: Doc) => unknown][] = [
  ['valid cabinet', () => undefined],
  ['schemaVersion 1', (d) => (d.schemaVersion = 1)],
  ['schemaVersion 0', (d) => (d.schemaVersion = 0)],
  ['schemaVersion 16', (d) => (d.schemaVersion = 16)],
  ['schemaVersion a string', (d) => (d.schemaVersion = '15')],
  ['schemaVersion missing', (d) => delete d.schemaVersion],
  [
    'schemaVersion 9 with a split remainder order',
    (d) => {
      d.schemaVersion = 9;
      d.product.params.interior.remainderFirst = true;
    },
  ],
  [
    'schemaVersion 8 with a split remainder order',
    (d) => {
      d.schemaVersion = 8;
      d.product.params.interior.remainderFirst = true;
    },
  ],
  [
    'schemaVersion 9 with staggered rows',
    (d) => {
      d.schemaVersion = 9;
      d.product.params.interior.stagger = true;
    },
  ],
  ['cutting kerf 21', (d) => (d.cutting = { kerf: 21 })],
  ['cutting kerf a fraction', (d) => (d.cutting = { kerf: 2.5 })],
  ['cutting not an object', (d) => (d.cutting = 4)],
  ['id missing', (d) => delete d.id],
  ['name a number', (d) => (d.name = 5)],
  ['materials missing', (d) => delete d.materials],
  ['materials empty', (d) => (d.materials = [])],
  ['material thickness 0', withMaterial({ thickness: 0 })],
  ['material thickness 201', withMaterial({ thickness: 201 })],
  ['material thickness a fraction', withMaterial({ thickness: 18.5 })],
  ['material grain a string', withMaterial({ grain: 'yes' })],
  ['material colour a number', withMaterial({ color: 1 })],
  ['material not an object', (d) => (d.materials[1] = 'pal')],
  [
    'material sheet too small',
    withMaterial({ sheet: { length: 50, width: 50, trim: 0, count: null } }),
  ],
  [
    'material sheet trim too large',
    withMaterial({ sheet: { length: 2800, width: 2070, trim: 1100, count: null } }),
  ],
  [
    'material sheet count a fraction',
    withMaterial({ sheet: { length: 2800, width: 2070, trim: 10, count: 1.5 } }),
  ],
  ['material stock unknown', withMaterial({ stock: 'plank' })],
  ['material lengths empty', withMaterial({ lengths: [] })],
  ['material lengths too long', withMaterial({ lengths: [30000] })],
  ['material finish unknown', withMaterial({ finish: 'shiny' })],
  ['material duplicate id', (d) => (d.materials[1].id = d.materials[0].id)],
  ['product missing', (d) => delete d.product],
  ['product params missing', (d) => delete d.product.params],
  ['product id missing', (d) => delete d.product.id],
  ['width a fraction', withParams({ width: 600.5 })],
  ['width 0', withParams({ width: 0 })],
  ['width above 100 m', withParams({ width: 200000 })],
  ['width a string', withParams({ width: '600' })],
  ['height, depth and gap all bad', withParams({ height: -1, depth: 'x', frontGap: 1.5 })],
  ['body material unknown', withParams({ bodyMaterialId: 'nope' })],
  [
    'all three materials unknown',
    withParams({ bodyMaterialId: 'a', frontMaterialId: 'b', backMaterialId: 'c' }),
  ],
  ['top joint unknown', withParams({ top: 'flush' })],
  ['bottom joint unknown', withParams({ bottom: 'flush' })],
  ['top kind unknown', withParams({ topKind: 'glass' })],
  ['rail depth 0', withParams({ railDepth: 0 })],
  ['rail depth 1001', withParams({ railDepth: 1001 })],
  ['top layers 3', withParams({ topLayers: 3 })],
  ['drawer settings missing', (d) => delete d.product.params.drawers],
  ['drawer runner lengths not whole', (d) => (d.product.params.drawers.runnerLengths = [250.5])],
  ['drawer box material unknown', (d) => (d.product.params.drawers.boxMaterialId = 'nope')],
  ['drawer innerFront a string', (d) => (d.product.params.drawers.innerFront = 'yes')],
  ['space kind unknown', (d) => (d.product.params.interior.kind = 'hammock')],
  ['interior missing', (d) => delete d.product.params.interior],
  ['interior not an object', (d) => (d.product.params.interior = 7)],
  ['shelves count a string', (d) => (d.product.params.interior.count = 'two')],
  ['shelves count negative', (d) => (d.product.params.interior.count = -1)],
  ['front kind unknown', (d) => (d.product.params.interior.front = { kind: 'curtain' })],
  ['split with no children', (d) => (d.product.params.interior = split([], []))],
  ['split with one child', (d) => (d.product.params.interior = split([leaf('a')], [fr()]))],
  [
    'split with sizes and children of different length',
    (d) => (d.product.params.interior = split([leaf('a'), leaf('b')], [fr()])),
  ],
  [
    'split axis unknown',
    (d) =>
      (d.product.params.interior = { ...split([leaf('a'), leaf('b')], [fr(), fr()]), axis: 'z' }),
  ],
  [
    'split size invalid',
    (d) =>
      (d.product.params.interior = split([leaf('a'), leaf('b')], [fr(), { mode: 'fr', value: 0 }])),
  ],
  [
    'split remainderFirst false',
    (d) =>
      (d.product.params.interior = {
        ...split([leaf('a'), leaf('b')], [fr(), fr()]),
        remainderFirst: false,
      }),
  ],
  [
    'split stagger on a side by side split',
    (d) =>
      (d.product.params.interior = {
        ...split([leaf('a'), leaf('b')], [fr(), fr()]),
        stagger: [0, 1],
      }),
  ],
  [
    'two spaces with the same id',
    (d) => (d.product.params.interior = split([leaf('a'), leaf('a')], [fr(), fr()])),
  ],
  [
    'space id equal to the parent id',
    (d) => (d.product.params.interior = split([leaf('s'), leaf('b')], [fr(), fr()])),
  ],
  [
    'child space without an id',
    (d) => (d.product.params.interior = split([{ kind: 'empty' }, leaf('b')], [fr(), fr()])),
  ],
  [
    'space tree 14 deep',
    (d) => {
      let s: Doc = leaf('deep');
      for (let i = 0; i < 14; i++) s = { ...split([s, leaf(`l${i}`)], [fr(), fr()]), id: `n${i}` };
      d.product.params.interior = s;
    },
  ],
  [
    'shelf count too large',
    (d) => (d.product.params.interior = { id: 's', kind: 'shelves', count: 100000 }),
  ],
  [
    'shelves adjustable a string',
    (d) => (d.product.params.interior = { id: 's', kind: 'shelves', count: 2, adjustable: 'yes' }),
  ],
  ['drawers count 0', (d) => (d.product.params.interior = { id: 's', kind: 'drawers', count: 0 })],
  [
    'drawers heights of the wrong length',
    (d) => (d.product.params.interior = { id: 's', kind: 'drawers', count: 3, heights: [fr()] }),
  ],
  [
    'drawers fixedTop a string',
    (d) => (d.product.params.interior = { id: 's', kind: 'drawers', count: 2, fixedTop: 'yes' }),
  ],
  [
    'drawers U-cut invalid',
    (d) =>
      (d.product.params.interior = {
        id: 's',
        kind: 'drawers',
        count: 2,
        uCut: { width: 0, depth: 10 },
      }),
  ],
  [
    'hanging rail drop a fraction',
    (d) => (d.product.params.interior = { id: 's', kind: 'hanging', railDrop: 1.5 }),
  ],
  [
    'appliance niche invalid',
    (d) =>
      (d.product.params.interior = {
        id: 's',
        kind: 'empty',
        appliance: { kind: 'toaster', w: 1, h: 1, d: 1 },
      }),
  ],
  ['handle kind unknown', (d) => (d.product.params.interior.handle = { kind: 'ring' })],
  [
    'handle hole spacing 8',
    (d) => (d.product.params.interior.handle = { kind: 'bar', holeSpacing: 8 }),
  ],
  [
    'handle position unknown',
    (d) => (d.product.params.interior.handle = { kind: 'bar', position: 'middle' }),
  ],
  ['partMaterials unknown board', (d) => (d.partMaterials = { 'x/y': 'nope' })],
  ['roleMaterials unknown board', (d) => (d.roleMaterials = { side: 'nope' })],
  ['roleMaterials not an object', (d) => (d.roleMaterials = 3)],
  [
    'schemaVersion 1 with a band guide',
    (d) => {
      d.schemaVersion = 1;
      d.materials[0].band = { thickness: 2 };
    },
  ],
  ['panels: list missing', (d) => (d.product = { kind: 'panels', id: 'p', params: {} })],
  [
    'panels: invalid panel',
    (d) => (d.product = { kind: 'panels', id: 'p', params: { panels: [1] } }),
  ],
  [
    'panels: quantity 0 and unknown material',
    (d) =>
      (d.product = {
        kind: 'panels',
        id: 'p',
        params: {
          panels: [
            { id: 'a', name: 'A', length: 500, width: 300, quantity: 0, materialId: 'nope' },
          ],
        },
      }),
  ],
  [
    'panels: duplicate id',
    (d) => {
      const p = { id: 'a', name: 'A', length: 500, width: 300, quantity: 1, materialId: 'pal18' };
      d.product = { kind: 'panels', id: 'p', params: { panels: [p, { ...p }] } };
    },
  ],
  [
    'panels: placed with quantity 2',
    (d) =>
      (d.product = {
        kind: 'panels',
        id: 'p',
        params: {
          panels: [
            {
              id: 'a',
              name: 'A',
              length: 500,
              width: 300,
              quantity: 2,
              materialId: 'pal18',
              place: { lie: 'flat-x', x: 0, y: 0, z: 0 },
            },
          ],
        },
      }),
  ],
  [
    'panels: place with an unknown lie',
    (d) =>
      (d.product = {
        kind: 'panels',
        id: 'p',
        params: {
          panels: [
            {
              id: 'a',
              name: 'A',
              length: 500,
              width: 300,
              quantity: 1,
              materialId: 'pal18',
              place: { lie: 'tilted' },
            },
          ],
        },
      }),
  ],
  [
    'panels: joint to an unknown panel',
    (d) =>
      (d.product = {
        kind: 'panels',
        id: 'p',
        params: {
          panels: [
            { id: 'a', name: 'A', length: 500, width: 300, quantity: 1, materialId: 'pal18' },
          ],
          joints: [{ kind: 'screwed', a: 'a', b: 'zz' }],
        },
      }),
  ],
  [
    'panels: note a number',
    (d) => (d.product = { kind: 'panels', id: 'p', params: { panels: [], note: 4 } }),
  ],
  [
    'panel: purpose unknown',
    (d) =>
      (d.product = {
        kind: 'panel',
        id: 'p',
        params: { width: 500, height: 700, materialId: 'pal18', purpose: 'door' },
      }),
  ],
  [
    'panel: handle unknown',
    (d) =>
      (d.product = {
        kind: 'panel',
        id: 'p',
        params: {
          width: 500,
          height: 700,
          materialId: 'pal18',
          purpose: 'cover',
          handle: { kind: 'ring' },
        },
      }),
  ],
  [
    'panel: size and material wrong',
    (d) =>
      (d.product = {
        kind: 'panel',
        id: 'p',
        params: { width: 0.5, height: 'x', materialId: 'nope', purpose: 'cover' },
      }),
  ],
];

const primitives: [string, unknown][] = [
  ['null', null],
  ['a number', 5],
  ['a string', 'design'],
  ['an array', []],
  ['an empty object', {}],
];

function listing(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [name, input] of primitives) out[`input: ${name}`] = validateDesign(input);
  for (const [name, mutate] of mutations) {
    const d = cabinet();
    mutate(d);
    out[name] = validateDesign(d);
  }
  for (const t of templates)
    out[`template ${t.id}`] = validateDesign(JSON.parse(JSON.stringify(t.create())));
  return out;
}

describe('validateDesign message golden (MU-02)', () => {
  it('every broken document gets exactly the committed ordered message list', () => {
    const now = listing();
    if (process.env.WRITE_CORE_GOLDEN) {
      const lines = Object.entries(now).map(
        ([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`,
      );
      writeFileSync(file, `{\n${lines.join(',\n')}\n}\n`);
    }
    expect(existsSync(file), 'golden missing: run with WRITE_CORE_GOLDEN=1').toBe(true);
    const golden = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>;
    expect(Object.keys(now)).toEqual(Object.keys(golden));
    for (const key of Object.keys(now)) expect(now[key], key).toEqual(golden[key]);
  });

  it('only the documents named here are accepted; every other corpus entry has at least one message', () => {
    // Accepted today. "width 0" is accepted by the validator (a size of 0 mm passes `isInt`): pinned as it is, not a rule.
    const accepted = new Set([
      'valid cabinet',
      'schemaVersion 1',
      'schemaVersion 9 with a split remainder order',
      'width 0',
    ]);
    for (const [name, msgs] of Object.entries(listing())) {
      if (accepted.has(name) || name.startsWith('template ')) expect(msgs, name).toEqual([]);
      else expect(msgs.length, name).toBeGreaterThan(0);
    }
  });
});
