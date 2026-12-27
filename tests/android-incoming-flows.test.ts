// @vitest-environment jsdom
// ADR-322: a file, link or text sent by another app, and the offer to bring back work Android cleared. What each step
// calls is checked; the phone, the questions and the importers are stand-ins.
import 'fake-indexeddb/auto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Incoming } from '@furniture-builder/android-bridge';
import { useUi } from '../src/store/uiStore';

const x = vi.hoisted(() => ({
  incoming: undefined as ((i: unknown) => void) | undefined,
  /** Answers to the questions, in order; yes when none is left. */
  answers: [] as boolean[],
  asked: [] as string[],
  did: [] as string[],
  lost: 0,
  preview: { actions: ['a'], identical: 0, skipped: [] as string[] } as unknown,
  file: 'design.json',
}));
vi.mock('../src/android/first', async () => {
  const { useUi } = await import('../src/store/uiStore');
  return {
    device: {
      readIncoming: () => Promise.resolve(new File(['{}'], x.file)),
      onIncoming: (f: (i: unknown) => void) => (x.incoming = f),
    },
    sayFailed: (text: string) => useUi.getState().setNotice({ ok: false, text }),
    SIGN_IN_RETURN: 'test://auth',
  };
});
vi.mock('../src/ui/Confirm', () => ({
  askConfirm: (text: string) => {
    x.asked.push(text);
    return Promise.resolve(x.answers.shift() ?? true);
  },
}));
vi.mock('../src/persist/backup', async (original) => ({
  ...(await original<typeof import('../src/persist/backup')>()),
  lostWork: () => Promise.resolve(x.lost),
  releaseSafetyCopy: () => Promise.resolve(void x.did.push('release')),
  restoreSafetyCopy: () => Promise.resolve((x.did.push('restore copy'), x.preview)),
  restoreFromZip: (f: File) => Promise.resolve((x.did.push(`restore ${f.name}`), x.preview)),
}));
vi.mock('../src/ui/SavedData', () => ({ restoreText: () => 'restored' }));
vi.mock('../src/store/autosave', () => ({ flushAutosave: () => Promise.resolve() }));
vi.mock('../src/store/accountActions', () => ({
  finishSignIn: (url: string) => Promise.resolve(void x.did.push(`sign in ${url}`)),
}));
vi.mock('../src/ui/ShareCode', () => ({
  openCode: (text: string) =>
    Promise.resolve((x.did.push(`code ${text}`), { opened: true, message: null })),
}));
vi.mock('../src/ui/shell/importFile', () => ({
  importFile: (f: File) =>
    Promise.resolve(
      (x.did.push(`import ${f.name}`), { opened: true, message: { ok: true, text: 'Imported.' } }),
    ),
}));

let afterStart: () => Promise<void>;
beforeAll(async () => {
  ({ afterStart } = await import('../src/android/incoming'));
});
beforeEach(() => {
  Object.assign(x, { answers: [], asked: [], did: [], lost: 0, file: 'design.json' });
  x.preview = { actions: ['a'], identical: 0, skipped: [] };
  location.hash = '';
  useUi.getState().setNotice(null);
});

/** Sends one thing from another app and waits until it has been dealt with. */
async function send(i: Partial<Incoming> & Record<string, unknown>) {
  if (!x.incoming) await afterStart();
  x.incoming!(i);
  await new Promise((r) => setTimeout(r, 10));
}

describe('a file from another app', () => {
  it('asks, then imports it as a new copy and shows the editor', async () => {
    await send({ file: 'content://a', name: 'design.json' });
    expect(x.asked).toEqual(['Open design.json? It is saved on this device as a new copy.']);
    expect(x.did).toEqual(['import design.json']);
    expect(location.hash).toBe('#editor');
    expect(useUi.getState().notice).toEqual({ ok: true, text: 'Imported.' });
  });

  it('is left alone on no', async () => {
    x.answers = [false];
    await send({ file: 'content://a', name: 'design.json' });
    expect(x.did).toEqual([]);
    expect(location.hash).toBe('');
  });

  it('a backup .zip is restored beside what is there', async () => {
    x.file = 'backup.zip';
    await send({ file: 'content://b', name: 'backup.zip' });
    expect(x.asked[0]).toContain('Restore from backup.zip?');
    expect(x.did).toEqual(['restore backup.zip']);
    expect(useUi.getState().notice).toEqual({ ok: true, text: 'restored' });
  });

  it('a .zip with no backup files says so', async () => {
    x.file = 'photos.zip';
    x.preview = { actions: [], identical: 0, skipped: [] };
    await send({ file: 'content://c', name: 'photos.zip' });
    expect(useUi.getState().notice).toEqual({
      ok: false,
      text: 'No backup files found in photos.zip. Choose a backup .zip made by this app.',
    });
  });
});

describe('a link or a text from another app', () => {
  it('the way back from signing in finishes it, asking nothing', async () => {
    await send({ url: 'test://auth?code=1' });
    expect(x.did).toEqual(['sign in test://auth?code=1']);
    expect(x.asked).toEqual([]);
  });

  it('a design link asks and opens it', async () => {
    await send({ url: 'https://example.com/app/#open=abc' });
    expect(x.asked[0]).toContain('Open the design from this link?');
    expect(x.did).toEqual(['code #open=abc']);
  });

  it('a page or share link goes to the address', async () => {
    await send({ url: 'https://example.com/app/#share=xyz' });
    expect(location.hash).toBe('#share=xyz');
    expect(x.did).toEqual([]);
  });

  it('a link among the words of a shared message is found', async () => {
    await send({ text: 'See https://example.com/app/#open=q1 please' });
    expect(x.did).toEqual(['code #open=q1']);
  });

  it('a pasted code is opened, unless the answer is no', async () => {
    await send({ text: '  FBCODE  ' });
    expect(x.did).toEqual(['code FBCODE']);
    x.answers = [false];
    x.did = [];
    await send({ text: 'FBCODE' });
    expect(x.did).toEqual([]);
  });
});

describe('work Android cleared', () => {
  it('is brought back on yes', async () => {
    x.lost = 2;
    await afterStart();
    expect(x.asked[0]).toContain('kept a copy of 2 items');
    expect(x.did).toEqual(['restore copy']);
    expect(useUi.getState().notice).toEqual({ ok: true, text: 'restored' });
  });

  it('is kept when the first answer is no and the drop is not confirmed', async () => {
    x.lost = 1;
    x.answers = [false, false];
    await afterStart();
    expect(x.asked).toHaveLength(2);
    expect(x.did).toEqual([]);
  });

  it('is dropped only after both', async () => {
    x.lost = 1;
    x.answers = [false, true];
    await afterStart();
    expect(x.did).toEqual(['release']);
  });
});
