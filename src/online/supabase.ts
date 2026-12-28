import {
  createClient,
  isAuthRetryableFetchError,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
import {
  UserError,
  type AccountUser,
  type Backend,
  type RemoteRecord,
  type SaveResult,
  type ShareLink,
} from '@furniture-builder/core/account';
import { t } from '@furniture-builder/i18n';

/**
 * The Supabase backend (ADR-127): auth with Google and email/password, the `records` and `shares` tables and their
 * functions (`supabase/migrations/`). Only the public (anon) key ships; the server enforces every rule (ADR-131).
 * The session is kept in this device's storage (G-234), so a reload or an offline start stays signed in.
 */

/** A stalled request fails instead of blocking every later sync; the assistant's answer takes longer. */
const TIMEOUT_MS = 30_000;
const FUNCTION_TIMEOUT_MS = 160_000;
const timedFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  const limit = AbortSignal.timeout(
    url.includes('/functions/v1/') ? FUNCTION_TIMEOUT_MS : TIMEOUT_MS,
  );
  const signal =
    init?.signal && 'any' in AbortSignal ? AbortSignal.any([init.signal, limit]) : limit;
  return fetch(input, { ...init, signal });
};

/** Rows asked for at a time, below the API's own limit (`max_rows`), so a short page means the end. */
const RECORDS_PAGE = 500;
const toUser = (u: User): AccountUser => ({
  id: u.id,
  email: u.email ?? '',
  name:
    (u.user_metadata?.full_name as string | undefined) ??
    (u.user_metadata?.name as string | undefined),
  provider: u.app_metadata?.provider === 'google' ? 'google' : 'email',
});

type Row = {
  id: string;
  kind: RemoteRecord['kind'];
  name: string;
  body: unknown;
  body_schema: number;
  revision: number;
  updated_at: string;
  deleted_at: string | null;
};
const toRecord = (r: Row): RemoteRecord => ({
  id: r.id,
  kind: r.kind,
  name: r.name,
  body: r.body,
  bodySchema: r.body_schema,
  revision: r.revision,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at,
});
type ShareRow = { id: string; record_id: string; created_at: string; stopped_at: string | null };
const toShare = (s: ShareRow): ShareLink => ({
  id: s.id,
  recordId: s.record_id,
  createdAt: s.created_at,
  stoppedAt: s.stopped_at,
});

/** Plain words for the messages the user sees; never the provider's own text. */
function said(e: { message?: string; code?: string } | null | undefined): string {
  const m = e?.message ?? '';
  if (/invalid login credentials/i.test(m)) return t('Email or password is wrong.');
  if (/already registered|already exists/i.test(m))
    return t('An account with this email already exists.');
  if (/fetch|network|failed to|abort|timeout|timed out/i.test(m))
    return t('Check your connection and try again.');
  if (/rate limit/i.test(m)) return t('Too many tries. Wait a while and try again.');
  if (/expired|invalid.*(token|link)/i.test(m))
    return t('This link has expired. Ask for a new one.');
  if (/password.*different|different.*password/i.test(m))
    return t('Choose a password different from the old one.');
  if (/password.*(at least|weak|short|characters)|weak.password/i.test(m))
    return t('This password is too short or too weak. Choose a longer one.');
  if (/validate email|invalid email|email.*invalid/i.test(m))
    return t('Enter a valid email address.');
  return t('Something went wrong. Try again.');
}

export function supabaseBackend(
  url: string,
  anonKey: string,
  appUrl: string,
  /** The Android app: Google refuses to sign in inside a WebView, so the system browser does it (ADR-322). */
  outside?: { returnTo: string; open(url: string): Promise<void> },
  /** The native app (ADR-326): where the session is kept, as it has no `localStorage`; no address brings one back. */
  storage?: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
  },
): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    global: { fetch: timedFetch },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      ...(storage ? { storage, detectSessionInUrl: false } : {}),
    },
  });
  // Record bodies by revision: a sync lists metadata first and downloads only the bodies that changed.
  const known = new Map<string, Row>();
  const stamp = (r: Row) => `${r.revision} ${r.updated_at}`;
  return {
    async currentUser() {
      const { data, error } = await sb.auth.getSession();
      // A token refresh that failed on the network says nothing about the session: the account is not forgotten.
      if (!data.session && isAuthRetryableFetchError(error))
        throw new UserError(t('Check your connection and try again.'));
      return data.session?.user ? toUser(data.session.user) : null;
    },
    async signInWithPassword(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      return error || !data.user
        ? { ok: false, error: said(error) }
        : { ok: true, user: toUser(data.user) };
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error || !data.user) return { ok: false, error: said(error) };
      // No email verification (G-254): the project's "Confirm email" setting is off, so a session comes back.
      if (!data.session)
        return { ok: false, error: t('Check your inbox to finish creating the account.') };
      return { ok: true, user: toUser(data.user) };
    },
    async signInWithGoogle() {
      // Full-page redirect (G-247); scopes only what sign-in needs (ADR-135).
      const { data, error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: outside?.returnTo ?? appUrl,
          scopes: 'openid email profile',
          ...(outside ? { skipBrowserRedirect: true } : {}),
        },
      });
      if (error) return { ok: false, error: said(error) };
      if (outside && data.url) await outside.open(data.url);
      return { ok: true };
    },
    async finishSignIn(address) {
      const code = new URL(address).searchParams.get('code');
      const failed = {
        ok: false as const,
        error: address.includes('/reset')
          ? t('This password link did not work. Ask for a new one.')
          : t('Google sign-in did not finish. Try again.'),
      };
      if (!code) return failed;
      // PKCE: only this device holds the verifier, so a code another app sees is of no use to it.
      const { data, error } = await sb.auth.exchangeCodeForSession(code);
      return error || !data.user ? failed : { ok: true, user: toUser(data.user) };
    },
    async sendPasswordReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        // The app holds the PKCE verifier, so the link must come back to the app that asked (ADR-322).
        redirectTo: outside ? `${outside.returnTo}/reset` : `${appUrl}#reset-password`,
      });
      // The same answer whether or not the account exists (ADR-136); only real failures are reported.
      return error && !/not found|no user/i.test(error.message)
        ? { ok: false, error: said(error) }
        : { ok: true };
    },
    async updatePassword(password) {
      const { data, error } = await sb.auth.updateUser({ password });
      return error || !data.user
        ? { ok: false, error: said(error) }
        : { ok: true, user: toUser(data.user) };
    },
    async signOut() {
      known.clear();
      const { error } = await sb.auth.signOut({ scope: 'local' });
      if (error)
        throw new UserError(
          t('The sign-in could not be ended on the server. Check your connection and try again.'),
        );
    },
    async listRecords() {
      // The API gives at most 1000 rows an answer (`max_rows`): read on after the last id until a page is short, so sync
      // never takes a record it did not see for one that is gone.
      const rows: Row[] = [];
      for (;;) {
        const page = sb
          .from('records')
          .select('id, kind, name, body_schema, revision, updated_at, deleted_at')
          .order('id')
          .limit(RECORDS_PAGE);
        const last = rows.at(-1)?.id;
        const { data, error } = await (last === undefined ? page : page.gt('id', last));
        if (error) throw new UserError(said(error));
        rows.push(...(data as Row[]));
        if (data.length < RECORDS_PAGE) break;
      }
      const changed = rows.filter((r) => {
        const k = known.get(r.id);
        return !k || stamp(k) !== stamp(r);
      });
      const fresh = new Map<string, Row>();
      // 100 ids at a time keep the request's address short.
      for (let i = 0; i < changed.length; i += 100) {
        const { data, error } = await sb
          .from('records')
          .select('id, kind, name, body, body_schema, revision, updated_at, deleted_at')
          .in(
            'id',
            changed.slice(i, i + 100).map((r) => r.id),
          );
        if (error) throw new UserError(said(error));
        for (const r of data as Row[]) fresh.set(r.id, r);
      }
      // A record removed between the two reads has no body and is left out: it is gone.
      const full = rows.flatMap((r) => {
        const got = fresh.get(r.id);
        if (got) return [got];
        const k = known.get(r.id);
        return k && stamp(k) === stamp(r) ? [{ ...r, body: k.body }] : [];
      });
      known.clear();
      for (const r of full) known.set(r.id, r);
      return full.map(toRecord);
    },
    async saveRecord(r): Promise<SaveResult> {
      const { data, error } = await sb.rpc('save_record', {
        p_id: r.id ?? null,
        p_kind: r.kind,
        p_name: r.name,
        p_body: r.body,
        p_schema: r.bodySchema,
        p_base: r.baseRevision ?? null,
      });
      if (error?.code === '40001') return { ok: false, conflict: true };
      if (error)
        return {
          ok: false,
          error:
            error.code === '53100'
              ? t('Your account is full.')
              : error.code === '54000'
                ? t('This item is too large for your account (over 2 MB).')
                : /records_name_check/.test(error.message)
                  ? t('This item’s name is too long for your account (over 200 characters).')
                  : said(error),
        };
      return { ok: true, record: toRecord(data as Row) };
    },
    async trashRecord(id, trash) {
      const { error } = await sb.rpc('trash_record', { p_id: id, p_trash: trash });
      if (error) throw new UserError(said(error));
    },
    async purgeTrash() {
      const { data, error } = await sb.rpc('purge_trash');
      if (error) throw new UserError(said(error));
      return (data as number) ?? 0;
    },
    async createShare(recordId, shareId) {
      const { data, error } = await sb.rpc('create_share', { p_record: recordId, p_id: shareId });
      if (error)
        throw new UserError(
          error.code === '53400'
            ? t('Too many links in the last hour.')
            : error.code === '54000'
              ? t('You have too many shared links. Stop sharing some, then try again.')
              : said(error),
        );
      return toShare(data as ShareRow);
    },
    async listShares() {
      // Paged like `listRecords`, past the 1000 rows one answer holds (A24-070).
      const rows: ShareRow[] = [];
      for (;;) {
        const page = sb
          .from('shares')
          .select('id, record_id, created_at, stopped_at')
          .order('id')
          .limit(RECORDS_PAGE);
        const last = rows.at(-1)?.id;
        const { data, error } = await (last === undefined ? page : page.gt('id', last));
        if (error) throw new UserError(said(error));
        rows.push(...(data as ShareRow[]));
        // Read in id order for the paging, shown in the order they were made.
        if (data.length < RECORDS_PAGE)
          return rows.map(toShare).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      }
    },
    async assistantUsage() {
      const { data, error } = await sb.rpc('my_assistant_usage');
      // A server without the 20261224 migration has no such function: the export says so with `null`.
      if (error?.code === 'PGRST202') return null;
      if (error) throw new UserError(said(error));
      return data as { day: string; count: number }[];
    },
    async stopShare(shareId) {
      const { error } = await sb.rpc('stop_share', { p_id: shareId });
      if (error) throw new UserError(said(error));
    },
    async openShare(shareId) {
      const { data, error } = await sb.rpc('open_share', { p_id: shareId });
      if (error)
        throw new UserError(
          error.code === '53400'
            ? t('This link was opened too many times in the last hour. Try again later.')
            : said(error),
        );
      const row = (
        data as (Omit<Row, 'id' | 'revision' | 'deleted_at'> & { updated_at: string })[]
      )[0];
      return row
        ? {
            name: row.name,
            kind: row.kind,
            body: row.body,
            bodySchema: row.body_schema,
            updatedAt: row.updated_at,
          }
        : null;
    },
    async openSharePictures(shareId) {
      const { data, error } = await sb.rpc('open_share_pictures', { p_id: shareId });
      // A server without the 20261226 migration has no such function: links work there without pictures (ADR-325).
      if (error?.code === 'PGRST202') return null;
      if (error)
        throw new UserError(
          error.code === '53400'
            ? t('This link was opened too many times in the last hour. Try again later.')
            : said(error),
        );
      return (data as { body: unknown }[]).map((r) => r.body);
    },
    async deleteAccount() {
      const { error } = await sb.rpc('delete_my_account');
      if (error) return { ok: false, error: said(error) };
      known.clear();
      await sb.auth.signOut({ scope: 'local' });
      return { ok: true };
    },
    async askAssistant(body) {
      const { data: session, error: lost } = await sb.auth.getSession();
      if (!session.session && isAuthRetryableFetchError(lost))
        return { ok: false, error: t('Check your connection and try again.') };
      if (!session.session) return { ok: false, error: t('Sign in to use the assistant.') };
      const { data, error } = await sb.functions.invoke('assistant', {
        body: body as Record<string, unknown>,
      });
      if (!error) return { ok: true, reply: data };
      // The function's own status: 429 = a daily limit, 413 = too large, 401 = no session (ADR-239).
      const context = (error as { context?: { status?: number; json?: () => Promise<unknown> } })
        .context;
      const status = context?.status;
      if (status === 429) {
        const body = (await context?.json?.().catch(() => null)) as { code?: string } | null;
        return {
          ok: false,
          error:
            body?.code === 'budget'
              ? t('The assistant reached its daily limit for all users. Try again tomorrow.')
              : t('You reached today’s limit of assistant requests. Try again tomorrow.'),
        };
      }
      if (status === 503) return { ok: false, error: t('The model is busy. Try again.') };
      if (status === 502)
        return {
          ok: false,
          error: t('The assistant got no answer from the model. Try again in a while.'),
        };
      // 500, and the gateway's own failures (504 timeout, 546 resource limit).
      if (status !== undefined && status >= 500)
        return { ok: false, error: t('The assistant could not run. Try again in a while.') };
      if (status === 413)
        return { ok: false, error: t('This design is too large to send to the assistant.') };
      if (status === 401) return { ok: false, error: t('Sign in to use the assistant.') };
      if (status === 404)
        return { ok: false, error: t('The assistant is not set up on this server yet.') };
      return { ok: false, error: said(error) };
    },
  };
}
