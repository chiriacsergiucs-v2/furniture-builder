import { beforeEach, describe, expect, it, vi } from 'vitest';

// ADR-135, ADR-136, ADR-128: the Supabase adapter asks Google only for sign-in data, returns to the app, sends the
// reset link back to the app, and maps the server's conflict to "keep both". The client library is mocked: no network.
const calls: Record<string, unknown[]> = {};
const rec =
  (name: string) =>
  (...args: unknown[]) => {
    calls[name] = args;
    return result[name] ?? Promise.resolve({ data: {}, error: null });
  };
const result: Record<string, Promise<unknown>> = {};
/** 1200 records, answered as the API does: in id order, after the last id, at most 1000 at a time. */
const stored = Array.from({ length: 1200 }, (_, i) => ({
  id: String(i).padStart(5, '0'),
  // Made in the reverse of id order.
  created_at: String(1200 - i).padStart(5, '0'),
}));
function recordsQuery() {
  let ids: string[] | undefined;
  let after = '';
  let limit = 1000;
  const q = {
    select: () => q,
    order: () => q,
    limit: (n: number) => ((limit = Math.min(n, 1000)), q),
    gt: (_: string, id: string) => ((after = id), q),
    in: (_: string, wanted: string[]) => ((ids = wanted), q),
    then: (done: (v: unknown) => void) =>
      done({
        data: stored.filter((r) => r.id > after && (!ids || ids.includes(r.id))).slice(0, limit),
        error: null,
      }),
  };
  return q;
}
vi.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => {
    calls.createClient = args;
    return {
      auth: {
        signInWithOAuth: rec('signInWithOAuth'),
        resetPasswordForEmail: rec('resetPasswordForEmail'),
        signInWithPassword: rec('signInWithPassword'),
        signOut: rec('signOut'),
        getSession: async () => ({ data: { session: {} }, error: null }),
      },
      rpc: rec('rpc'),
      from: () => recordsQuery(),
      functions: { invoke: rec('invoke') },
    };
  },
}));

const { supabaseBackend } = await import('../src/online/supabase');
const APP = 'https://chiriacsergiucs-v2.github.io/furniture-builder/';

describe('Supabase adapter', () => {
  beforeEach(() => {
    for (const k of Object.keys(calls)) delete calls[k];
    for (const k of Object.keys(result)) delete result[k];
  });
  it('keeps the session on the device and uses the PKCE redirect flow (G-234, G-247)', () => {
    supabaseBackend('https://x.supabase.co', 'anon', APP);
    const opts = calls.createClient[2] as { auth: Record<string, unknown> };
    expect(opts.auth).toMatchObject({
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    });
  });
  it('Google: only openid, email and profile; back to the app (ADR-135)', async () => {
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    await b.signInWithGoogle();
    expect(calls.signInWithOAuth[0]).toEqual({
      provider: 'google',
      options: { redirectTo: APP, scopes: 'openid email profile' },
    });
  });
  it('reads every record, past the 1000 rows one answer holds', async () => {
    const got = await supabaseBackend('https://x.supabase.co', 'anon', APP).listRecords();
    expect(new Set(got.map((r) => r.id)).size).toBe(1200);
  });
  it('reads every share link too, past one answer (A24-070)', async () => {
    const got = await supabaseBackend('https://x.supabase.co', 'anon', APP).listShares();
    expect(new Set(got.map((s) => s.id)).size).toBe(1200);
    expect(got[0].id).toBe('01199');
  });
  it('says a link was opened too often, not the server’s words (A24-018)', async () => {
    result.rpc = Promise.resolve({
      data: null,
      error: { code: '53400', message: 'too many opens' },
    });
    await expect(
      supabaseBackend('https://x.supabase.co', 'anon', APP).openShare('id'),
    ).rejects.toThrow('This link was opened too many times in the last hour. Try again later.');
  });
  it.each([
    [429, {}, 'You reached today’s limit of assistant requests. Try again tomorrow.'],
    [
      429,
      { code: 'budget' },
      'The assistant reached its daily limit for all users. Try again tomorrow.',
    ],
    [500, {}, 'The assistant could not run. Try again in a while.'],
    [502, {}, 'The assistant got no answer from the model. Try again in a while.'],
    [503, {}, 'The model is busy. Try again.'],
    [504, {}, 'The assistant could not run. Try again in a while.'],
    [546, {}, 'The assistant could not run. Try again in a while.'],
  ])('assistant status %i %o is said in plain words (A24-019, 020)', async (status, body, text) => {
    result.invoke = Promise.resolve({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: { status, json: async () => body },
      },
    });
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    expect(await b.askAssistant({})).toEqual({ ok: false, error: text });
  });
  it.each([
    [{ code: '53100', message: 'account full' }, 'Your account is full.'],
    [
      { code: '54000', message: 'item too large' },
      'This item is too large for your account (over 2 MB).',
    ],
    [
      { code: '23514', message: 'violates check constraint "records_name_check"' },
      'This item’s name is too long for your account (over 200 characters).',
    ],
  ])('a refused save %o is said in plain words (A24-010)', async (error, text) => {
    result.rpc = Promise.resolve({ data: null, error });
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    expect(await b.saveRecord({ kind: 'design', name: 'x', body: {}, bodySchema: 3 })).toEqual({
      ok: false,
      error: text,
    });
  });
  it('reset link returns to the app; the answer is the same for an unknown email (ADR-136)', async () => {
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    result.resetPasswordForEmail = Promise.resolve({
      data: {},
      error: { message: 'User not found' },
    });
    expect(await b.sendPasswordReset('nobody@example.com')).toEqual({ ok: true });
    expect(calls.resetPasswordForEmail[1]).toEqual({ redirectTo: `${APP}#reset-password` });
  });
  it('plain words for a wrong password', async () => {
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    result.signInWithPassword = Promise.resolve({
      data: {},
      error: { message: 'Invalid login credentials' },
    });
    expect(await b.signInWithPassword('a@b.c', 'x')).toEqual({
      ok: false,
      error: 'Email or password is wrong.',
    });
  });
  it('a stale revision (40001) is a conflict, a full account says so (ADR-129, G-223)', async () => {
    const b = supabaseBackend('https://x.supabase.co', 'anon', APP);
    result.rpc = Promise.resolve({ data: null, error: { code: '40001', message: 'conflict' } });
    expect(
      await b.saveRecord({
        id: 'r',
        kind: 'design',
        name: 'n',
        body: {},
        bodySchema: 3,
        baseRevision: 1,
      }),
    ).toEqual({ ok: false, conflict: true });
    result.rpc = Promise.resolve({ data: null, error: { code: '53100', message: 'account full' } });
    expect(await b.saveRecord({ kind: 'design', name: 'n', body: {}, bodySchema: 3 })).toEqual({
      ok: false,
      error: 'Your account is full.',
    });
    expect(calls.rpc[0]).toBe('save_record');
  });
});
