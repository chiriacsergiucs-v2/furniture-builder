import { plainError, type AccountUser, type AuthResult } from '@furniture-builder/core/account';
import { t } from '@furniture-builder/i18n';
import type { LocalTable } from '@furniture-builder/core/sync';
import { online, rememberAccount, useAccount } from './accountStore';
import { useUi } from './uiStore';
import { otherAccountsItems } from '../persist/db';
import { flushAutosave } from './autosave';
import { useDesign } from './designStore';
import { loadDesign, rememberLast } from './libraryStore';
import { templates } from '@furniture-builder/core/design';
import { saveFile } from '../shared/platform';

/**
 * What the account UI does (ADR-134 to ADR-138, ADR-142). Each action loads the online chunk on first use.
 */

const st = () => useAccount.getState();
let unsubscribe: (() => void) | null = null;

/** Read from this device only: signed out, the online chunk is not loaded and nothing is requested. */
async function refreshHidden(): Promise<void> {
  st().set({ hidden: await otherAccountsItems(st().user?.id ?? null) });
}

/** Signed in: remember the account, follow its sync status and sync now and after each save. */
async function started(user: AccountUser): Promise<void> {
  rememberAccount(user);
  const c = await online();
  unsubscribe?.();
  unsubscribe = c.onSyncStatus((s) => st().set({ sync: { ...s } }));
  c.setEditorHooks((await import('./syncEditor')).editorHooks);
  c.startAutoSync();
  await refreshHidden();
}

const authParams = () =>
  typeof location !== 'undefined' &&
  (/[?&]code=/.test(location.search) ||
    /access_token=|#reset-password/.test(location.hash) ||
    /[?#&]error_description=/.test(location.search + location.hash));

let waiting: (() => void) | null = null;
/** The session could not be checked offline: check it once when the connection returns. */
function retryWhenOnline(): void {
  if (typeof window === 'undefined') return;
  if (waiting) window.removeEventListener('online', waiting);
  waiting = () => void initAccount();
  window.addEventListener('online', waiting, { once: true });
}

/** Why the sign-in service sent the app back with an error, if it did. */
function returnError(): 'expired' | 'other' | null {
  if (typeof location === 'undefined') return null;
  const all = location.search + location.hash;
  if (!/[?#&]error_description=/.test(all)) return null;
  return /[?#&]error_code=otp_expired|[?#&]error_description=[^&#]*expired/i.test(all)
    ? 'expired'
    : 'other';
}

/**
 * At start: a remembered account shows at once (no request); then, or when coming back from Google or a reset link,
 * the session is checked. Offline, the remembered account stays and every offline feature works (ADR-134).
 */
export async function initAccount(): Promise<void> {
  if (!st().configured) return;
  // Read before the await: a sign-in that happens while the links load is handled by signing in, not here.
  const idle = !st().user && !authParams();
  // Before anything online, so a signed-out or offline start hides another account's items too (ADR-142).
  await refreshHidden().catch((e) => console.error('account links read failed', e));
  if (idle) return;
  try {
    const c = await online();
    const user = await c.currentUser();
    if (user) await started(user);
    else if (typeof navigator === 'undefined' || navigator.onLine !== false) rememberAccount(null);
    else retryWhenOnline();
    const failed = returnError();
    if (failed === 'expired')
      st().set({ dialog: 'forgot', error: t('This link has expired. Ask for a new one.') });
    else if (failed && !user)
      st().set({ dialog: 'sign-in', error: t('Google sign-in did not finish. Try again.') });
    else if (typeof location !== 'undefined' && location.hash === '#reset-password')
      st().setDialog('reset');
    if (typeof history !== 'undefined' && authParams())
      history.replaceState(null, '', `${location.pathname}#projects`);
  } catch {
    /* offline or not set up: the remembered account stays */
    retryWhenOnline();
  }
}

async function run(f: () => Promise<AuthResult | { ok: true } | { ok: false; error: string }>) {
  st().set({ busy: true, error: null });
  try {
    const r = await f();
    if (!r.ok) st().set({ error: r.error });
    return r;
  } catch (e) {
    const error = plainError(e);
    st().set({ error });
    return { ok: false as const, error };
  } finally {
    st().set({ busy: false });
  }
}

export async function signInWithPassword(email: string, password: string): Promise<boolean> {
  const r = await run(async () => (await online()).signIn(email, password));
  if (r.ok && 'user' in r) {
    await started((r as { user: AccountUser }).user);
    st().setDialog(null);
  }
  return r.ok;
}

export async function createAccount(email: string, password: string): Promise<boolean> {
  const r = await run(async () => (await online()).signUp(email, password));
  if (r.ok && 'user' in r) {
    await started((r as { user: AccountUser }).user);
    st().setDialog(null);
  }
  return r.ok;
}

/** Full-page redirect to Google (G-247): the app comes back and `initAccount` finishes it. */
export async function continueWithGoogle(): Promise<void> {
  const r = await run(async () => (await online()).signInWithGoogle());
  if (r.ok) {
    // A fake backend signs in at once; Supabase leaves the page.
    const user = await (await online()).currentUser().catch(() => null);
    if (user) {
      await started(user);
      st().setDialog(null);
    }
  }
}

/** Back in the Android app from the browser sign-in (ADR-322). */
export async function finishSignIn(address: string): Promise<void> {
  const r = await run(async () => (await online()).finishSignIn(address));
  if (r.ok && 'user' in r) {
    await started((r as { user: AccountUser }).user);
    // From a password mail: the new password is asked now.
    st().setDialog(/\/reset(\?|#|$)/.test(address) ? 'reset' : null);
  } else st().set({ dialog: 'sign-in' });
}

export async function sendReset(email: string): Promise<void> {
  const r = await run(async () => (await online()).sendReset(email));
  if (r.ok) st().set({ dialog: 'forgot-sent', email });
}

export async function saveNewPassword(password: string): Promise<boolean> {
  const r = await run(async () => (await online()).updatePassword(password));
  if (r.ok && 'user' in r) {
    await started((r as { user: AccountUser }).user);
    st().set({ dialog: 'account', error: null });
  }
  return r.ok;
}

/** Sign out; `removeCopies` removes this device's copies of the account's items (G-227, default keep). */
export async function signOut(removeCopies = false): Promise<void> {
  const user = st().user;
  st().set({ busy: true });
  let open: string | null = null;
  try {
    if (removeCopies) {
      // The edit under way is stored first, so it counts as a change the account does not have.
      await flushAutosave();
      const s = useDesign.getState();
      if (!s.project && !s.templateEdit && (await loadDesign(s.design.id))) open = s.design.id;
    }
    unsubscribe?.();
    unsubscribe = null;
    const stayed = user ? await (await online()).signOut(user.id, removeCopies) : 0;
    if (stayed)
      useUi.getState().setNotice({
        ok: true,
        text: t(
          '{n|# item|# items} with changes your account does not have yet stayed on this device.',
          { n: stayed },
        ),
      });
  } catch (e) {
    // The session is forgotten here anyway; what did not finish is said.
    useUi.getState().setNotice({ ok: false, text: plainError(e) });
  } finally {
    if (open) await closeRemoved(open).catch(() => {});
    rememberAccount(null);
    st().set({ busy: false, dialog: null });
    await refreshHidden().catch(() => {});
  }
}

/** The open piece was removed with the account's copies: an untouched empty one takes its place. */
async function closeRemoved(id: string): Promise<void> {
  const s = useDesign.getState();
  if (s.project || s.templateEdit || s.design.id !== id || (await loadDesign(id))) return;
  s.load(templates[0].create(), { fromStorage: true });
  // Autosave remembers the new id in a queued microtask; it is not stored, so the pointer is cleared after it.
  await Promise.resolve();
  rememberLast('');
}

/** Switch to another account used on this device (ADR-142): sign out here, keep copies, sign in as the other. */
export async function switchTo(email: string): Promise<void> {
  await signOut(false);
  st().set({ dialog: 'sign-in', email });
}

export async function syncNow(): Promise<void> {
  await (await online()).sync();
}

export async function setDeviceOnly(table: LocalTable, id: string, on: boolean): Promise<void> {
  const user = st().user;
  if (!user) return;
  await (await online()).setDeviceOnly(user.id, table, id, on);
}

export async function exportMyData(): Promise<void> {
  st().set({ busy: true, error: null });
  try {
    const z = await (await online()).exportMyData();
    await saveFile(z.name, z.blob, z.blob.type);
  } catch (e) {
    st().set({ error: plainError(e) });
  } finally {
    st().set({ busy: false });
  }
}

export async function deleteMyAccount(): Promise<boolean> {
  const user = st().user;
  if (!user) return false;
  const r = await run(async () => (await online()).deleteMyAccount(user.id));
  if (r.ok) {
    unsubscribe?.();
    unsubscribe = null;
    rememberAccount(null);
    st().set({ dialog: null });
  }
  return r.ok;
}
