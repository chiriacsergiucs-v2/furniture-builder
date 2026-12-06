// MU-33 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, section "MU-33: Stored-model invariant and
// undo property tests"; AUD-004, RC-14, AD-09): after every store action of the hand-made table in
// tests/helpers/storeActions.ts, the stored `model` equals `buildModel(design)`, the stored `projectModel` equals
// `buildProjectModel(project)`, and a piece open from the project equals its project item. Written against the
// unchanged store: where an action breaks the invariant today, it is pinned below as a known exception, not fixed.
//
// Completeness: every function-valued key of `useDesign` is in the table or in its skip list (`SKIPPED`), so a new
// store action fails this file until it gets a case or a skip line with its reason.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CASES,
  dropDeterminism,
  invariantBreaks,
  setUp,
  SKIPPED,
  st,
  storeActions,
  useDeterminism,
  type ActionCase,
} from './helpers/storeActions';

beforeAll(useDeterminism);
afterAll(dropDeterminism);

const caseName = (c: ActionCase) => `${c.fixture}: ${c.action}`;

/**
 * Known exceptions, pinned as they are (AUD-004): a piece edit made in the piece editor (`editItem`) writes the
 * project's copy of the piece (`commit`, src/store/designStore.ts, the `project && editingItemId` branch, and
 * `syncItem` after `undo` and `redo`) without rebuilding `projectModel`, so the project view's model stays the one
 * from before the editor opened until `backToProject` commits the session. Not fixed here (RC-14, AD-09: do nothing).
 */
const KNOWN_BREAKS: Record<string, string[]> = {
  'editing: rename': ['projectModel'],
  'editing: updateCabinet': ['projectModel'],
  'editing: resizePiece': ['projectModel'],
  'editing: redo': ['projectModel'],
};

/**
 * Cases whose call leaves both documents (`design` and `project`) the same objects: view state, selection, gestures
 * that only start or cancel, `setLinkAll` (a preference), a history step undone again, and two calls that come back
 * to the document they started from (`undo` after one edit, `finishTemplateEdit` back to the piece open before).
 * Every other case changes a document, so its call is a real one and not refused by the fixture.
 */
const NO_DOCUMENT_CHANGE = [
  'piece: select',
  'piece: tapPiece',
  'piece: finishTemplateEdit',
  'piece: undo',
  'piece: setHighlight',
  'piece: setShowFronts',
  'piece: setExploded',
  'piece: setTab',
  'piece: toggleTab',
  'piece: setLit',
  'piece: markPristine',
  'drill: tapPiece',
  'project: setLinkAll',
  'project: selectItems',
  'project: selectAll',
  'project: setMultiSelect',
  'project: undoProject',
  'project: jumpProject',
  'project: startDrawRoom',
  'project: addRoomCorner',
  'project: cancelDrawRoom',
  'project: selectRoomWall',
  'project: startScalePlan',
  'project: cancelScalePlan',
];

describe('MU-33 stored-model invariant (AUD-004)', () => {
  it('the table covers every store action, or the skip list names it with a reason', () => {
    const named = new Set(CASES.map((c) => c.action));
    const missing = storeActions().filter((a) => !named.has(a) && !(a in SKIPPED));
    expect(missing).toEqual([]);
    // The skip list holds only real actions, none of which also has a case, each with a reason.
    for (const [name, why] of Object.entries(SKIPPED)) {
      expect(storeActions()).toContain(name);
      expect(named.has(name)).toBe(false);
      expect(why.trim()).not.toBe('');
    }
    // Every case names a real action.
    expect([...named].filter((a) => !storeActions().includes(a))).toEqual([]);
  });

  it('every fixture holds the invariant before any action', () => {
    for (const f of ['piece', 'project', 'drill', 'editing'] as const) {
      setUp(f);
      expect(invariantBreaks(), f).toEqual([]);
    }
  });

  for (const c of CASES) {
    const name = caseName(c);
    it(`${name}: model and projectModel equal their rebuilds`, () => {
      setUp(c.fixture, c.design);
      const d0 = st().design;
      const p0 = st().project;
      expect(() => c.run()).not.toThrow();
      expect(invariantBreaks()).toEqual(KNOWN_BREAKS[name] ?? []);
      const changed = st().design !== d0 || st().project !== p0;
      expect(changed, 'changes a document').toBe(!NO_DOCUMENT_CHANGE.includes(name));
    });
  }

  it('the pinned lists name only cases of the table', () => {
    const names = new Set(CASES.map(caseName));
    expect(Object.keys(KNOWN_BREAKS).filter((n) => !names.has(n))).toEqual([]);
    expect(NO_DOCUMENT_CHANGE.filter((n) => !names.has(n))).toEqual([]);
  });

  it('the piece editor session ends with the invariant holding again (backToProject)', () => {
    setUp('editing');
    st().rename('Edited in the piece editor');
    expect(invariantBreaks()).toEqual(['projectModel']);
    st().backToProject();
    expect(invariantBreaks()).toEqual([]);
  });
});
