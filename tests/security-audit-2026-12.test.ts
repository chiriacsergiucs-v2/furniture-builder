// Fixes of docs/research/2026-12-23-security-audit.md: S1, S5, S6, S8, S11.
import { describe, expect, it } from 'vitest';
import { ACTION_NAMES, checkedRequest } from '../supabase/functions/assistant/validate';
import { CATALOG, actionSpecs } from '../src/store/assistantActions';
import { makeSpace, splitSpace, templates } from '@furniture-builder/core/design';
import { MAX_SPLIT_CHILDREN, sizeProblem } from '@furniture-builder/core/sizeBudget';
import { planSync, type AccountLink, type LocalItem } from '@furniture-builder/core/sync';
import { MAX_BACKUP_BYTES, restoreFromZip } from '../src/persist/backup';
import { isFramed } from '../src/ui/framed';

const request = () => ({
  message: 'wider',
  history: [],
  document: { kind: 'design', value: templates[0].create() },
  selection: { itemIds: [], spaceId: null },
  actions: actionSpecs(),
});

describe('the assistant request (S1)', () => {
  it("knows exactly the app's actions and keeps them all", () => {
    expect([...ACTION_NAMES].sort()).toEqual(Object.keys(CATALOG).sort());
    expect(checkedRequest(request())?.actions).toEqual(JSON.parse(JSON.stringify(actionSpecs())));
  });
  it('leaves out unknown actions and refuses oversized fields', () => {
    const extra = { name: 'anything', description: 'x'.repeat(100_000), args: [] };
    expect(checkedRequest({ ...request(), actions: [extra] })?.actions).toEqual([]);
    const long = { ...actionSpecs()[0], description: 'x'.repeat(501) };
    expect(checkedRequest({ ...request(), actions: [long] })).toBeNull();
    const big = { kind: 'design', value: { x: 'x'.repeat(600_000) } };
    expect(checkedRequest({ ...request(), document: big })).toBeNull();
    const selection = { itemIds: ['x'.repeat(101)], spaceId: null };
    expect(checkedRequest({ ...request(), selection })).toBeNull();
  });
});

describe('the size of an opened document (S5)', () => {
  it('accepts every template and refuses a huge split', () => {
    for (const tpl of templates) expect(sizeProblem(tpl.create())).toBeNull();
    const split = splitSpace(makeSpace('empty'), 'x', 2);
    if (split.kind !== 'split') throw new Error('not a split');
    split.children = Array.from({ length: MAX_SPLIT_CHILDREN + 1 }, () => makeSpace('empty'));
    const doc = { product: { params: { root: split } } };
    expect(sizeProblem(doc)).toContain(String(MAX_SPLIT_CHILDREN));
    expect(sizeProblem({ items: [{ design: doc }] })).not.toBeNull();
  });
  it('accepts the most loose panels one piece may hold, and refuses too many in one file', () => {
    const panels = Array.from({ length: 100 }, () => ({ quantity: 100 }));
    const design = { product: { kind: 'panels', params: { panels } } };
    expect(sizeProblem(design)).toBeNull();
    expect(sizeProblem({ items: Array.from({ length: 6 }, () => ({ design })) })).not.toBeNull();
  });
});

describe('keep on this device only, across accounts (S6)', () => {
  const item: LocalItem = {
    table: 'designs',
    id: 'd1',
    name: 'Piece',
    body: {},
    bodySchema: 1,
    hash: 'h',
  };
  const other: AccountLink = { accountId: 'a', table: 'designs', localId: 'd1', deviceOnly: true };
  it("does not upload another account's device-only item", () => {
    expect(planSync([item], [], [other], 'b')).toEqual([]);
  });
  it('uploads it once this account asks to', () => {
    const mine: AccountLink = { accountId: 'b', table: 'designs', localId: 'd1' };
    expect(planSync([item], [], [other, mine], 'b')).toEqual([{ type: 'create', item }]);
  });
});

it('knows when it is framed (S8)', () => {
  const win = {};
  expect(isFramed({ top: win, self: win })).toBe(false);
  expect(isFramed({ top: {}, self: win })).toBe(true);
});

it('refuses an oversized backup unread (S11)', async () => {
  const file = new File([''], 'huge.zip');
  Object.defineProperty(file, 'size', { value: MAX_BACKUP_BYTES + 1 });
  const plan = await restoreFromZip(file);
  expect(plan.actions).toEqual([]);
  expect(plan.skipped).toHaveLength(1);
});
