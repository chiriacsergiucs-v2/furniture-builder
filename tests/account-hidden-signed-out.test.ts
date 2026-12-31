// ADR-142: another account's items stay hidden on a signed-out start, read from this device only (ADR-126).
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

const loaded = vi.fn();
vi.mock('../src/online/client', () => {
  loaded();
  return {};
});

const { db, otherAccountsItems, saveAccountLink } = await import('../src/persist/db');
const { useAccount } = await import('../src/store/accountStore');
const { initAccount } = await import('../src/store/accountActions');

const link = (accountId: string, localId: string, remoteId?: string) =>
  saveAccountLink({ accountId, table: 'designs', localId, remoteId } as never);

describe('another account’s items (ADR-142)', () => {
  it('are those linked to an account other than this one, and not also to this one', async () => {
    await db.accountLinks.clear();
    await link('a', 'theirs', 'r1');
    await link('a', 'shared', 'r2');
    await link('b', 'shared', 'r3');
    await link('a', 'never-uploaded');
    expect([...(await otherAccountsItems(null))].sort()).toEqual([
      'designs:shared',
      'designs:theirs',
    ]);
    expect([...(await otherAccountsItems('b'))]).toEqual(['designs:theirs']);
    expect([...(await otherAccountsItems('a'))]).toEqual([]);
  });

  it('a signed-out start hides them without loading the online code or requesting', async () => {
    await db.accountLinks.clear();
    await link('a', 'theirs', 'r1');
    const request = vi.spyOn(globalThis, 'fetch');
    useAccount.setState({ configured: true, user: null, hidden: new Set() });
    await initAccount();
    expect([...useAccount.getState().hidden]).toEqual(['designs:theirs']);
    expect(loaded).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    request.mockRestore();
  });
});
