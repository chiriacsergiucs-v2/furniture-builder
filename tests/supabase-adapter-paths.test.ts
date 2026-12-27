// The Supabase adapter's remaining paths (ADR-127, ADR-135, ADR-136, ADR-322): sign-in results in plain words, never the
// provider's own text; the download cache of the sync; shares; account deletion. The client library is mocked: no network.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Answer = { data?: unknown; error?: unknown };
let auth: Record<string, ReturnType<typeof vi.fn>>;
let rpc: ReturnType<typeof vi.fn>;
let invoke: ReturnType<typeof vi.fn>;
let created: unknown[];
let rows: { id: string; revision: number; updated_at: string; body: unknown }[];
/** Ids whose bodies were asked for, one entry per request. */
let bodyRequests: string[][];
let listError: unknown;

function query() {
  let ids: string[] | undefined;
  let after = '';
  let columns = '';
  const q = {
    select: (c: string) => ((columns = c), q),
    order: () => q,
    limit: () => q,
    gt: (_: string, id: string) => ((after = id), q),
    in: (_: string, wanted: string[]) => ((ids = wanted), q),
    then: (done: (v: unknown) => void) => {
      if (listError) return done({ data: null, error: listError });
      if (ids) bodyRequests.push(ids);
      done({
        data: rows
          .filter((r) => r.id > after && (!ids || ids.includes(r.id)))
          .map((r) => (columns.includes('body,') ? r : { ...r, body: undefined })),
        error: null,
      });
    },
  };
  return q;
}

vi.mock('@supabase/supabase-js', () => ({
  isAuthRetryableFetchError: (e: unknown) => (e as { retry?: boolean } | null)?.retry === true,
  createClient: (...args: unknown[]) => {
    created = args;
    return { auth, rpc, from: () => query(), functions: { invoke } };
  },
}));

const { supabaseBackend } = await import('../src/online/supabase');
const APP = 'https://chiriacsergiucs-v2.github.io/furniture-builder/';
const make = (outside?: { returnTo: string; open(url: string): Promise<void> }) =>
  supabaseBackend('https://x.supabase.co', 'anon', APP, outside);
const answer = (a: Answer) => vi.fn(async () => ({ data: null, error: null, ...a }));
const user = {
  id: 'u1',
  email: 'a@example.com',
  user_metadata: { full_name: 'Ana' },
  app_metadata: { provider: 'google' },
};

beforeEach(() => {
  auth = {
    getSession: answer({ data: { session: null } }),
    signInWithPassword: answer({ data: { user } }),
    signUp: answer({ data: { user, session: {} } }),
    signInWithOAuth: answer({ data: { url: 'https://accounts.example/o' } }),
    exchangeCodeForSession: answer({ data: { user } }),
    resetPasswordForEmail: answer({}),
    updateUser: answer({ data: { user } }),
    signOut: answer({}),
  };
  rpc = answer({});
  invoke = answer({});
  rows = [];
  bodyRequests = [];
  listError = undefined;
});

describe('who is signed in', () => {
  it('a session gives the account; no session gives none', async () => {
    expect(await make().currentUser()).toBeNull();
    auth.getSession = answer({ data: { session: { user } } });
    expect(await make().currentUser()).toEqual({
      id: 'u1',
      email: 'a@example.com',
      name: 'Ana',
      provider: 'google',
    });
  });
  it('a token refresh that failed on the network does not forget the account', async () => {
    auth.getSession = answer({ data: { session: null }, error: { retry: true } });
    await expect(make().currentUser()).rejects.toThrow('Check your connection and try again.');
  });
  it('an account without a name or email still reads, as an email account', async () => {
    auth.getSession = answer({ data: { session: { user: { id: 'u2' } } } });
    expect(await make().currentUser()).toEqual({
      id: 'u2',
      email: '',
      name: undefined,
      provider: 'email',
    });
  });
});

describe('sign-in failures are said in plain words', () => {
  it.each([
    ['Invalid login credentials', 'Email or password is wrong.'],
    ['User already registered', 'An account with this email already exists.'],
    ['Failed to fetch', 'Check your connection and try again.'],
    ['email rate limit exceeded', 'Too many tries. Wait a while and try again.'],
    ['Token has expired or is invalid', 'This link has expired. Ask for a new one.'],
    [
      'New password should be different from the old password.',
      'Choose a password different from the old one.',
    ],
    [
      'Password should be at least 8 characters',
      'This password is too short or too weak. Choose a longer one.',
    ],
    ['Unable to validate email address', 'Enter a valid email address.'],
    ['pq: relation "x" does not exist', 'Something went wrong. Try again.'],
  ])('%s', async (message, said) => {
    auth.signInWithPassword = answer({ data: { user: null }, error: { message } });
    expect(await make().signInWithPassword('a@example.com', 'p')).toEqual({
      ok: false,
      error: said,
    });
  });
});

describe('sign up, password and sign out', () => {
  it('a sign up that returns no session asks to check the inbox', async () => {
    auth.signUp = answer({ data: { user, session: null } });
    expect(await make().signUp('a@example.com', 'long-password')).toEqual({
      ok: false,
      error: 'Check your inbox to finish creating the account.',
    });
  });
  it('a sign up with a session signs in', async () => {
    expect(await make().signUp('a@example.com', 'long-password')).toMatchObject({
      ok: true,
      user: { id: 'u1' },
    });
  });
  it('a reset for an unknown address answers like a known one, a real failure does not', async () => {
    auth.resetPasswordForEmail = answer({ error: { message: 'User not found' } });
    expect(await make().sendPasswordReset('n@example.com')).toEqual({ ok: true });
    auth.resetPasswordForEmail = answer({ error: { message: 'rate limit' } });
    expect(await make().sendPasswordReset('n@example.com')).toEqual({
      ok: false,
      error: 'Too many tries. Wait a while and try again.',
    });
  });
  it('a new password that is refused says why', async () => {
    auth.updateUser = answer({ data: { user: null }, error: { message: 'weak password' } });
    expect(await make().updatePassword('1')).toEqual({
      ok: false,
      error: 'This password is too short or too weak. Choose a longer one.',
    });
  });
  it('sign out ends this device only, and says when the server was not reached', async () => {
    await make().signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    auth.signOut = answer({ error: { message: 'x' } });
    await expect(make().signOut()).rejects.toThrow('The sign-in could not be ended on the server.');
  });
});

describe('Google from the Android app (ADR-322)', () => {
  it('opens the system browser instead of redirecting the WebView', async () => {
    const open = vi.fn(async () => {});
    expect(await make({ returnTo: 'app://signin', open }).signInWithGoogle()).toEqual({ ok: true });
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'app://signin',
        scopes: 'openid email profile',
        skipBrowserRedirect: true,
      },
    });
    expect(open).toHaveBeenCalledWith('https://accounts.example/o');
  });
  it('a refused start opens nothing', async () => {
    const open = vi.fn(async () => {});
    auth.signInWithOAuth = answer({ data: { url: null }, error: { message: 'x' } });
    expect((await make({ returnTo: 'app://s', open }).signInWithGoogle()).ok).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
  it('the code that comes back is exchanged on this device', async () => {
    expect(await make().finishSignIn!('app://signin?code=abc')).toMatchObject({ ok: true });
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });
  it.each([
    ['app://signin', 'Google sign-in did not finish. Try again.'],
    ['app://signin/reset', 'This password link did not work. Ask for a new one.'],
  ])('%s without a code is refused with no exchange', async (address, error) => {
    expect(await make().finishSignIn!(address)).toEqual({ ok: false, error });
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
  it('a code the server refuses is the same failure', async () => {
    auth.exchangeCodeForSession = answer({ data: { user: null }, error: { message: 'bad' } });
    expect(await make().finishSignIn!('app://signin?code=abc')).toEqual({
      ok: false,
      error: 'Google sign-in did not finish. Try again.',
    });
  });
});

describe('the sync downloads a body only when its record changed', () => {
  const row = (id: string, revision: number) => ({
    id,
    revision,
    updated_at: 't1',
    body: { id, revision },
  });
  it('a second read asks only for the changed record and keeps the other body', async () => {
    rows = [row('a', 1), row('b', 1)];
    const b = make();
    await b.listRecords();
    rows = [row('a', 1), row('b', 2)];
    const second = await b.listRecords();
    expect(bodyRequests).toEqual([['a', 'b'], ['b']]);
    expect(second.map((r) => r.body)).toEqual([
      { id: 'a', revision: 1 },
      { id: 'b', revision: 2 },
    ]);
  });
  it('signing out drops the cached bodies', async () => {
    rows = [row('a', 1)];
    const b = make();
    await b.listRecords();
    await b.signOut();
    await b.listRecords();
    expect(bodyRequests).toEqual([['a'], ['a']]);
  });
  it('a failed read is an error, not an empty account', async () => {
    listError = { message: 'Failed to fetch' };
    await expect(make().listRecords()).rejects.toThrow('Check your connection and try again.');
    await expect(make().listShares()).rejects.toThrow('Check your connection and try again.');
  });
});

describe('records, shares and the account', () => {
  const stored = {
    id: 'r1',
    kind: 'design',
    name: 'N',
    body: {},
    body_schema: 3,
    revision: 4,
    updated_at: 't',
    deleted_at: null,
  };
  const save = () =>
    make().saveRecord({
      id: 'r1',
      kind: 'design',
      name: 'N',
      body: {},
      bodySchema: 3,
      baseRevision: 3,
    });

  it('a save returns the stored record, sending the revision it was based on', async () => {
    rpc = answer({ data: stored });
    expect(await save()).toMatchObject({ ok: true, record: { revision: 4, bodySchema: 3 } });
    expect(rpc).toHaveBeenCalledWith('save_record', expect.objectContaining({ p_base: 3 }));
  });
  it('a save over a newer server copy is a conflict, not an overwrite (ADR-128)', async () => {
    rpc = answer({ error: { code: '40001', message: 'x' } });
    expect(await save()).toEqual({ ok: false, conflict: true });
  });
  it('trash, purge and stop sharing call their functions and report failures', async () => {
    const b = make();
    await b.trashRecord('r1', true);
    expect(rpc).toHaveBeenCalledWith('trash_record', { p_id: 'r1', p_trash: true });
    rpc.mockResolvedValueOnce({ data: 3, error: null });
    expect(await b.purgeTrash()).toBe(3);
    await b.stopShare('s1');
    expect(rpc).toHaveBeenLastCalledWith('stop_share', { p_id: 's1' });
    rpc.mockResolvedValue({ data: null, error: { message: 'Failed to fetch' } });
    for (const call of [
      () => b.trashRecord('r1', false),
      () => b.purgeTrash(),
      () => b.stopShare('s'),
    ])
      await expect(call()).rejects.toThrow('Check your connection and try again.');
  });
  it('a new share link is returned, and the limits are named', async () => {
    rpc = answer({ data: { id: 's1', record_id: 'r1', created_at: 'c', stopped_at: null } });
    expect(await make().createShare('r1', 's1')).toEqual({
      id: 's1',
      recordId: 'r1',
      createdAt: 'c',
      stoppedAt: null,
    });
    rpc = answer({ error: { code: '53400' } });
    await expect(make().createShare('r1', 's1')).rejects.toThrow(
      'Too many links in the last hour.',
    );
    rpc = answer({ error: { code: '54000' } });
    await expect(make().createShare('r1', 's1')).rejects.toThrow('You have too many shared links.');
  });
  it('an opened link gives the shared item, or nothing when it was stopped', async () => {
    rpc = answer({
      data: [{ name: 'N', kind: 'design', body: { a: 1 }, body_schema: 3, updated_at: 'u' }],
    });
    expect(await make().openShare('s1')).toEqual({
      name: 'N',
      kind: 'design',
      body: { a: 1 },
      bodySchema: 3,
      updatedAt: 'u',
    });
    rpc = answer({ data: [] });
    expect(await make().openShare('s1')).toBeNull();
  });
  it('a server without the newer functions gives no pictures and no usage, not an error', async () => {
    rpc = answer({ error: { code: 'PGRST202' } });
    expect(await make().openSharePictures('s1')).toBeNull();
    expect(await make().assistantUsage()).toBeNull();
  });
  it('shared pictures and usage come back; other errors are errors', async () => {
    rpc = answer({ data: [{ body: 'p1' }, { body: 'p2' }] });
    expect(await make().openSharePictures('s1')).toEqual(['p1', 'p2']);
    rpc = answer({ data: [{ day: 'd', count: 2 }] });
    expect(await make().assistantUsage()).toEqual([{ day: 'd', count: 2 }]);
    rpc = answer({ error: { code: '53400' } });
    await expect(make().openSharePictures('s1')).rejects.toThrow('opened too many times');
    await expect(make().assistantUsage()).rejects.toThrow('Something went wrong.');
  });
  it('deleting the account signs out only after the server deleted it', async () => {
    rpc = answer({ error: { message: 'x' } });
    expect((await make().deleteAccount()).ok).toBe(false);
    expect(auth.signOut).not.toHaveBeenCalled();
    rpc = answer({});
    expect(await make().deleteAccount()).toEqual({ ok: true });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});

describe('asking the assistant', () => {
  it('asks nothing without a session and says why', async () => {
    expect(await make().askAssistant({})).toEqual({
      ok: false,
      error: 'Sign in to use the assistant.',
    });
    auth.getSession = answer({ data: { session: null }, error: { retry: true } });
    expect(await make().askAssistant({})).toEqual({
      ok: false,
      error: 'Check your connection and try again.',
    });
    expect(invoke).not.toHaveBeenCalled();
  });
  it('returns the reply, and names 401, 404 and 413', async () => {
    auth.getSession = answer({ data: { session: {} } });
    invoke = answer({ data: { kind: 'question' } });
    expect(await make().askAssistant({})).toEqual({ ok: true, reply: { kind: 'question' } });
    for (const [status, error] of [
      [401, 'Sign in to use the assistant.'],
      [404, 'The assistant is not set up on this server yet.'],
      [413, 'This design is too large to send to the assistant.'],
    ] as const) {
      invoke = answer({ error: { context: { status } } });
      expect(await make().askAssistant({})).toEqual({ ok: false, error });
    }
  });
});

describe('every request has a time limit', () => {
  it('the assistant function gets longer than other requests, and a caller signal still aborts', async () => {
    const seen: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_: unknown, init: RequestInit) => {
        seen.push(init.signal!);
        return new Response();
      }),
    );
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    make();
    const timed = (created[2] as { global: { fetch: typeof fetch } }).global.fetch;
    await timed('https://x.supabase.co/rest/v1/records');
    const own = new AbortController();
    await timed('https://x.supabase.co/functions/v1/assistant', { signal: own.signal });
    expect(timeout.mock.calls.map((c) => c[0])).toEqual([30_000, 160_000]);
    own.abort();
    expect(seen[1].aborted).toBe(true);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
