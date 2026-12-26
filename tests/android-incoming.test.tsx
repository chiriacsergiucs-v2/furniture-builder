// @vitest-environment jsdom
// ADR-322: a file from another app that is too large to read is said by its size, not as a file that cannot be opened.
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Incoming } from '@furniture-builder/android-bridge';
import { useUi } from '../src/store/uiStore';

const phone = vi.hoisted(() => ({
  error: undefined as unknown,
  incoming: undefined as ((i: unknown) => void) | undefined,
}));
vi.mock('../src/android/first', async () => {
  const { useUi } = await import('../src/store/uiStore');
  return {
    device: {
      readIncoming: () => Promise.reject(phone.error),
      onIncoming: (f: (i: unknown) => void) => (phone.incoming = f),
    },
    sayFailed: (text: string) => useUi.getState().setNotice({ ok: false, text }),
    SIGN_IN_RETURN: 'test://auth',
  };
});

async function arrive(name: string, error: unknown) {
  phone.error = error;
  useUi.getState().setNotice(null);
  phone.incoming!({ file: 'content://x', name } as Incoming);
  await vi.waitFor(() => expect(useUi.getState().notice).not.toBeNull());
  return useUi.getState().notice;
}

beforeAll(async () => {
  const { afterStart } = await import('../src/android/incoming');
  await afterStart();
});

describe('an incoming file that is too large', () => {
  const tooLarge = Object.assign(new Error('The file is too large.'), { code: 'TOO_LARGE' });

  it('a design or project file: its name and that it is too large', async () => {
    expect(await arrive('big.json', tooLarge)).toEqual({
      ok: false,
      text: 'big.json is too large to open.',
    });
  });
  it('a backup .zip: also where to restore it instead', async () => {
    expect(await arrive('backup.ZIP', tooLarge)).toEqual({
      ok: false,
      text: 'backup.ZIP is too large to open this way. Restore it in More › Saved data and backup, with Restore a .zip.',
    });
  });
  it('any other failure keeps the general message', async () => {
    expect(await arrive('big.json', new Error('gone'))).toEqual({
      ok: false,
      text: 'What the other app sent could not be opened.',
    });
  });
});
