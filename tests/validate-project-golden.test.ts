/**
 * MU-02 (architecture audit RC-16): a corpus of broken project documents and the exact ordered message list
 * `validateProject` returns for each, committed in `tests/fixtures/validate-project-golden.json`. A reworded message,
 * or one that moves, appears or disappears, fails here. Messages are English (`t()` without a language set).
 *
 * The golden is written only on request: `WRITE_CORE_GOLDEN=1 pnpm exec vitest run tests/validate-project-golden.test.ts`
 * (a plain run never writes, AUD-023).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { templates } from '../src/core/design';
import { makeItem, newProject } from '../src/core/project';
import { PROJECT_SCHEMA } from '../src/core/projectDoc';
import { validateProject } from '../src/core/projectValidate';

const file = new URL('./fixtures/validate-project-golden.json', import.meta.url);

// Corpus documents are edited into broken shapes on purpose, so they are loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

/** A one-piece project with its random ids and times replaced, so the corpus is the same on every run. */
function base(): Doc {
  let p = newProject('Corpus');
  p = { ...p, items: [makeItem(p, templates.find((t) => t.id === 'base-door')!.create())] };
  let text = JSON.stringify(p);
  const ids = [...new Set([...text.matchAll(/"id":"([0-9a-f]{8})"/g)].map((m) => m[1]))];
  ids.forEach((x, i) => (text = text.split(x).join(`id${i + 1}`)));
  const out = JSON.parse(text) as Doc;
  out.createdAt = out.updatedAt = '2026-12-01T00:00:00.000Z';
  return out;
}

const item = (patch: Doc) => (d: Doc) => Object.assign(d.items[0], patch);
const top = (patch: Doc) => (d: Doc) => Object.assign(d, patch);
const old = (v: number, f: (d: Doc) => unknown) => (d: Doc) => {
  d.schemaVersion = v;
  f(d);
};

/** The optional top-level lists, each tried as garbage and (on schema 1) as an empty list that the version cannot hold. */
const lists = [
  'runParts',
  'runRequests',
  'runHandles',
  'sinks',
  'groups',
  'common',
  'sharedSides',
  'connections',
  'hobs',
  'worktopEdges',
  'worktopJoints',
  'ownedParts',
  'runProducts',
  'runPartsRemoved',
  'room',
  'settings',
  'runSettings',
];

const mutations: [string, (d: Doc) => unknown][] = [
  ['valid project', () => undefined],
  ['schemaVersion 0', top({ schemaVersion: 0 })],
  ['schemaVersion 24', top({ schemaVersion: PROJECT_SCHEMA + 1 })],
  ['schemaVersion a string', top({ schemaVersion: '23' })],
  ['schemaVersion missing', (d) => delete d.schemaVersion],
  ['id missing', (d) => delete d.id],
  ['name empty', top({ name: '' })],
  ['id and name missing', (d) => (delete d.id, delete d.name)],
  ['cutting kerf 21', top({ cutting: { kerf: 21 } })],
  ['cutting kerf negative', top({ cutting: { kerf: -1 } })],
  ['cutting not an object', top({ cutting: 'x' })],
  ['items missing', (d) => delete d.items],
  ['items not a list', top({ items: {} })],
  ['items empty', top({ items: [] })],
  ['too many items', top({ items: Array.from({ length: 2001 }, () => 1) })],
  ['item not an object', top({ items: [3] })],
  ['item without an id', (d) => delete d.items[0].id],
  ['item with an empty id', item({ id: '' })],
  ['two items with the same id', (d) => d.items.push(structuredClone(d.items[0]))],
  ['item quantity 0', item({ quantity: 0 })],
  ['item quantity 100', item({ quantity: 100 })],
  ['item quantity a fraction', item({ quantity: 1.5 })],
  ['item position missing', (d) => delete d.items[0].position],
  ['item position fractional x', item({ position: { x: 0.5, y: 0, z: 0 } })],
  ['item position below the floor', item({ position: { x: 0, y: -1, z: 0 } })],
  ['item rotation 45', item({ rotationY: 45 })],
  ['item rotation missing', (d) => delete d.items[0].rotationY],
  ['item angle 0', item({ angle: 0 })],
  ['item angle 90', item({ angle: 90 })],
  ['item angle 45', item({ angle: 45 })],
  ['item angle 45 on schema 9', old(9, item({ angle: 45 }))],
  ['item placement unknown kind', item({ placement: { kind: 'ceiling' } })],
  ['item placement wall without a height', item({ placement: { kind: 'wall' } })],
  [
    'item placement above itself',
    (d) => (d.items[0].placement = { kind: 'above', baseId: d.items[0].id, gap: 0, offsetX: 0 }),
  ],
  [
    'item placement above with a negative gap',
    item({ placement: { kind: 'above', baseId: 'x', gap: -1, offsetX: 0 } }),
  ],
  ['item zones invalid', item({ zones: 'all' })],
  ['item lock false', item({ locked: false })],
  ['item lock on schema 5', old(5, item({ locked: true }))],
  ['item template revision 0', item({ templateSeen: 0 })],
  ['item template revision on schema 6', old(6, item({ templateSeen: 2 }))],
  ['item link empty', item({ linkId: '' })],
  ['item link too long', item({ linkId: 'x'.repeat(101) })],
  ['item link on schema 8', old(8, item({ linkId: 'l1' }))],
  ['item turn lock false', item({ turnLocked: false })],
  ['item turn lock on schema 18', old(18, item({ turnLocked: true }))],
  ['item boards lock false', item({ boardsLocked: false })],
  ['item construction lock false', item({ constructionLocked: 1 })],
  [
    'item boards and construction locks on schema 10',
    old(10, item({ boardsLocked: true, constructionLocked: true })),
  ],
  ['item size locks empty', item({ sizeLocks: [] })],
  ['item size locks unknown axis', item({ sizeLocks: ['q'] })],
  ['item size locks repeated', item({ sizeLocks: ['width', 'width'] })],
  ['item size locks on schema 10', old(10, item({ sizeLocks: ['width'] }))],
  ['item size lock false', item({ sizeLocked: false })],
  ['item size lock on schema 10', old(10, item({ sizeLocked: true }))],
  ['item reference without overrides', item({ ref: {} })],
  ['item reference on schema 11', old(11, item({ ref: { overrides: {} } }))],
  ['item bindings not a list', item({ bindings: 'x' })],
  ['item bindings on schema 15', old(15, item({ bindings: [] }))],
  ['item value set invalid', item({ set: { id: 1 } })],
  ['item value set on schema 15', old(15, item({ set: { id: 'a', of: 'b' } }))],
  ['item back cut-outs empty', item({ backCuts: [] })],
  ['item back cut-outs repeated', item({ backCuts: ['a', 'a'] })],
  ['item back cut-outs on schema 20', old(20, item({ backCuts: ['a'] }))],
  ['item design missing', (d) => delete d.items[0].design],
  ['item design with a bad width', (d) => (d.items[0].design.product.params.width = 0.5)],
  [
    'item design with two problems',
    (d) => {
      d.items[0].design.product.params.width = 0.5;
      d.items[0].design.product.params.top = 'x';
    },
  ],
  ['item design with an unsupported schemaVersion', (d) => (d.items[0].design.schemaVersion = 99)],
  [
    'two broken items',
    (d) => {
      d.items.push({ ...structuredClone(d.items[0]), id: 'second', quantity: 0 });
      d.items[0].rotationY = 1;
    },
  ],
  ...lists.flatMap<[string, (d: Doc) => unknown]>((k) => [
    [`${k} garbage`, top({ [k]: 5 })],
    [`${k} empty list on schema 1`, old(1, top({ [k]: [] }))],
    [`${k} empty object on schema 1`, old(1, top({ [k]: {} }))],
    [`${k} list with a garbage entry`, top({ [k]: [5] })],
  ]),
];

const primitives: [string, unknown][] = [
  ['null', null],
  ['a number', 5],
  ['a string', 'project'],
  ['an array', []],
  ['an empty object', {}],
];

function listing(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [name, input] of primitives) out[`input: ${name}`] = validateProject(input);
  for (const [name, mutate] of mutations) {
    const d = base();
    mutate(d);
    out[name] = validateProject(d);
  }
  return out;
}

describe('validateProject message golden (MU-02)', () => {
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

  it('the valid project has no message', () => {
    expect(listing()['valid project']).toEqual([]);
  });

  it('is the same on a second call', () => {
    expect(listing()).toEqual(listing());
  });
});
