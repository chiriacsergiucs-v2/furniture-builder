/**
 * MU-02 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, "MU-02: Core goldens"; RC-16 in
 * testing-audit.md, AUD-028): a corpus of broken project documents and the exact ordered message list
 * `validateProject` returns for each, compared with a committed JSON. A reordered, dropped, merged or reworded check
 * shows as a diff. Written against the unchanged code; every message is pinned as found, including the surprises
 * marked "pinned as-is" below.
 *
 * The golden is written only with `WRITE_GOLDEN=1` (the switch tests/diagnostic-golden.test.ts,
 * tests/project-rows-golden.test.ts and tests/commit-project-golden.test.ts use); the checking run never writes it:
 *   WRITE_GOLDEN=1 pnpm exec vitest run tests/validate-project-golden.test.ts
 *
 * Determinism: the base project is a literal with fixed ids and stamps, and its two pieces are the committed design
 * fixture tests/fixtures/designs/v<SCHEMA_VERSION>.json, so no id or time is drawn. Messages are the English text.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '@furniture-builder/core/design';
import {
  MAX_PROJECT_ITEMS,
  PROJECT_SCHEMA,
  validateProject,
} from '@furniture-builder/core/project';

const golden = new URL('./fixtures/validate-project-golden.json', import.meta.url);

/* eslint-disable @typescript-eslint/no-explicit-any -- the corpus writes broken documents on purpose */
type Doc = Record<string, any>;

const design = (): Doc =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/designs/v${SCHEMA_VERSION}.json`, import.meta.url), 'utf8'),
  ) as Doc;

const item = (id: string, x: number): Doc => ({
  id,
  design: design(),
  quantity: 1,
  position: { x, y: 0, z: 0 },
  rotationY: 0,
  placement: { kind: 'floor' },
});

/** A valid project of the current schema: two sideboards side by side. */
const base = (v: number = PROJECT_SCHEMA): Doc => ({
  schemaVersion: v,
  id: 'project-1',
  name: 'Golden project',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  items: [item('item-a', 0), item('item-b', 1600)],
  cutting: { kerf: 4 },
});
const cur = (fn: (p: Doc) => void, v: number = PROJECT_SCHEMA): Doc => {
  const p = base(v);
  fn(p);
  return p;
};
const a = (p: Doc) => p.items[0] as Doc;

function corpus(): [string, unknown][] {
  return [
    // The document itself.
    ['valid current project', base()],
    ['null', null],
    ['array', []],
    ['empty object', {}],
    ['schemaVersion 0', cur((p) => (p.schemaVersion = 0))],
    ['schemaVersion next', cur((p) => (p.schemaVersion = PROJECT_SCHEMA + 1))],
    ['empty id', cur((p) => (p.id = ''))],
    ['name a number', cur((p) => (p.name = 3))],
    ['cutting kerf 21', cur((p) => (p.cutting = { kerf: 21 }))],
    ['items missing', cur((p) => delete p.items)],
    ['items not a list', cur((p) => (p.items = {}))],
    [
      'too many items',
      cur((p) => (p.items = Array.from({ length: MAX_PROJECT_ITEMS + 1 }, () => ({})))),
    ],
    // Items.
    ['item not an object', cur((p) => (p.items[1] = 'piece'))],
    ['item without id', cur((p) => delete a(p).id)],
    ['duplicate item', cur((p) => (p.items[1].id = 'item-a'))],
    ['quantity 0', cur((p) => (a(p).quantity = 0))],
    ['quantity 100', cur((p) => (a(p).quantity = 100))],
    ['position below the floor', cur((p) => (a(p).position.y = -1))],
    ['position 0.5 mm', cur((p) => (a(p).position.x = 0.5))],
    ['rotation 45', cur((p) => (a(p).rotationY = 45))],
    ['angle 90', cur((p) => (a(p).angle = 90))],
    ['angle at schemaVersion 9', cur((p) => (a(p).angle = 30), 9)],
    ['placement unknown', cur((p) => (a(p).placement = { kind: 'ceiling' }))],
    [
      'placement above itself',
      cur((p) => (a(p).placement = { kind: 'above', baseId: 'item-a', gap: 0, offsetX: 0 })),
    ],
    ['zones invalid', cur((p) => (a(p).zones = 'all'))],
    ['lock false', cur((p) => (a(p).locked = false))],
    ['lock at schemaVersion 5', cur((p) => (a(p).locked = true), 5)],
    ['template revision 0', cur((p) => (a(p).templateSeen = 0))],
    ['template revision at schemaVersion 6', cur((p) => (a(p).templateSeen = 1), 6)],
    ['link empty', cur((p) => (a(p).linkId = ''))],
    ['link at schemaVersion 8', cur((p) => (a(p).linkId = 'l1'), 8)],
    ['turn lock false', cur((p) => (a(p).turnLocked = false))],
    ['turn lock at schemaVersion 18', cur((p) => (a(p).turnLocked = true), 18)],
    // Pinned as-is: the same message once per lock field, so two locks give it twice.
    [
      'boards lock and construction lock at schemaVersion 20',
      cur((p) => {
        a(p).boardsLocked = true;
        a(p).constructionLocked = true;
      }, 20),
    ],
    ['size locks repeated', cur((p) => (a(p).sizeLocks = ['width', 'width']))],
    ['size locks at schemaVersion 18', cur((p) => (a(p).sizeLocks = ['width']), 18)],
    ['size lock false', cur((p) => (a(p).sizeLocked = false))],
    ['size lock at schemaVersion 10', cur((p) => (a(p).sizeLocked = true), 10)],
    ['template reference invalid', cur((p) => (a(p).ref = {}))],
    ['template reference at schemaVersion 11', cur((p) => (a(p).ref = { overrides: {} }), 11)],
    ['bindings invalid', cur((p) => (a(p).bindings = [{ target: 'nowhere', expr: 1 }]))],
    ['value set invalid', cur((p) => (a(p).set = 5))],
    // Pinned as-is: an item's broken design reports only its first message, prefixed with the item id.
    [
      'item design broken',
      cur((p) => {
        a(p).design.materials = [];
        a(p).design.name = '';
      }),
    ],
    ['item design missing', cur((p) => delete a(p).design)],
    // Project-level parts and version gates.
    ['run parts not a list', cur((p) => (p.runParts = {}))],
    ['run part invalid', cur((p) => (p.runParts = [{ id: 'r', kind: 'shelf' }]))],
    ['run requests not a list', cur((p) => (p.runRequests = {}))],
    ['run requests at schemaVersion 3', cur((p) => (p.runRequests = []), 3)],
    ['groups at schemaVersion 7', cur((p) => (p.groups = []), 7)],
    ['groups not a list', cur((p) => (p.groups = {}))],
    ['group invalid', cur((p) => (p.groups = [{ id: 'g' }]))],
    ['variables at schemaVersion 15', cur((p) => (p.variables = []), 15)],
    ['variables not a list', cur((p) => (p.variables = {}))],
    ['common at schemaVersion 16', cur((p) => (p.common = []), 16)],
    ['common invalid', cur((p) => (p.common = [{ id: 'c', kind: 'side' }]))],
    ['shared sides at schemaVersion 19', cur((p) => (p.sharedSides = []), 19)],
    ['shared sides invalid', cur((p) => (p.sharedSides = [{ id: 's', itemIds: ['item-a'] }]))],
    ['connections at schemaVersion 17', cur((p) => (p.connections = []), 17)],
    ['connection invalid', cur((p) => (p.connections = [{ id: 'x' }]))],
    ['settings at schemaVersion 11', cur((p) => (p.settings = {}), 11)],
    ['settings plinth 501', cur((p) => (p.settings = { plinthHeight: 501 }))],
    ['run handles at schemaVersion 12', cur((p) => (p.runHandles = []), 12)],
    ['run handle invalid', cur((p) => (p.runHandles = [{}]))],
    ['sinks invalid', cur((p) => (p.sinks = [{}]))],
    ['owned parts at schemaVersion 20', cur((p) => (p.ownedParts = {}), 20)],
    ['owned parts a list', cur((p) => (p.ownedParts = []))],
    ['hobs not a list', cur((p) => (p.hobs = {}))],
    ['worktop edges not a list', cur((p) => (p.worktopEdges = {}))],
    ['worktop joints not a list', cur((p) => (p.worktopJoints = {}))],
    ['seller items not a list', cur((p) => (p.sellerItems = {}))],
    ['models at schemaVersion 4', cur((p) => (p.models = []), 4)],
    ['room invalid', cur((p) => (p.room = 'kitchen'))],
    ['definition lists not a list', cur((p) => (p.definitionLists = {}))],
    ['definition lists at schemaVersion 22', cur((p) => (p.definitionLists = []), 22)],
    // A project's own leftovers per merged board (ADR-317).
    ['leftovers not an object', cur((p) => (p.leftovers = []))],
    ['leftovers at schemaVersion 23', cur((p) => (p.leftovers = {}), 23)],
    [
      'leftovers bad size',
      cur((p) => (p.leftovers = { 'mat:MDF|18|plain': [{ length: 0, width: 5 }] })),
    ],
    ['leftovers bad board key', cur((p) => (p.leftovers = { MDF: [] }))],
    // The rail gap behind wall-hung pieces (ADR-318).
    ['rail gap at schemaVersion 24', cur((p) => (p.settings = { railGap: 18 }), 24)],
    ['rail gap out of range', cur((p) => (p.settings = { railGap: 101 }))],
    // Pinned as-is: a key the validator does not know is ignored, so a misspelt field passes.
    ['unknown top-level key', cur((p) => (p.lists = {}))],
    // Many problems at once: the order of the list is pinned.
    [
      'many problems at once',
      cur((p) => {
        p.schemaVersion = 2;
        p.name = '';
        p.cutting = { kerf: -1 };
        a(p).quantity = 0;
        a(p).rotationY = 1;
        a(p).locked = true;
        p.items[1].id = 'item-a';
        p.groups = [];
        p.runParts = 'x';
      }),
    ],
  ];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function results(): [string, string[]][] {
  return corpus().map(([name, doc]) => [name, validateProject(doc)]);
}

describe('MU-02 validateProject message golden', () => {
  it('every corpus document gives the committed ordered message list', () => {
    const now = results();
    if (process.env.WRITE_GOLDEN)
      writeFileSync(golden, `${JSON.stringify(Object.fromEntries(now), null, 1)}\n`);
    expect(existsSync(golden), 'golden missing: run WRITE_GOLDEN=1').toBe(true);
    const want = JSON.parse(readFileSync(golden, 'utf8')) as Record<string, string[]>;
    expect(now.map(([k]) => k)).toEqual(Object.keys(want));
    for (const [k, msgs] of now) expect(msgs, k).toEqual(want[k]);
  });

  it('the corpus names are unique and the valid project passes', () => {
    const now = results();
    expect(new Set(now.map(([k]) => k)).size).toBe(now.length);
    expect(now.find(([k]) => k === 'valid current project')![1]).toEqual([]);
  });
});
