import { lazy, useEffect, useRef, useState } from 'react';
import { LazyPart } from './LoadBoundary';
import type { RemoteRecord } from '@furniture-builder/core/account';
import { t } from '@furniture-builder/i18n';
import { STATE_LABEL, type LocalTable } from '@furniture-builder/core/sync';
import { setDeviceOnly, syncNow } from '../store/accountActions';
import { online, useAccount } from '../store/accountStore';
import { useDesign } from '../store/designStore';
import { Icon } from './icons';
import { confirmLeaveTemplate } from './leaveTemplate';
import { useMenuDismiss } from './useMenuDismiss';

/** Offline: sign-in buttons are disabled with this line (ADR-136). */
export function useOnline(): boolean {
  const [on, setOn] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false,
  );
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

export const initial = (s: string) => (s.trim()[0] ?? '?').toUpperCase();

type SyncView = ReturnType<typeof useAccount.getState>['sync'];

/** The sync status text, as the save status showed it (ADR-139, G-260): failures stay until resolved. */
function syncText(sync: SyncView): string {
  if (!sync) return t('Your account');
  if (sync.state === 'syncing') return t('Uploading…');
  if (sync.state === 'offline')
    return sync.waiting
      ? t('Waiting for a connection ({n})', { n: sync.waiting })
      : t('Waiting for a connection');
  if (sync.state === 'error') return t('Upload failed — Retry');
  if (sync.conflicts.length) return t('Kept both: {n}', { n: sync.conflicts.length });
  return sync.waiting ? t('Waiting to upload ({n})', { n: sync.waiting }) : t('In your account');
}

function syncTone(sync: NonNullable<SyncView>): 'failed' | 'saving' | 'waiting' | 'saved' {
  if (sync.state === 'error') return 'failed';
  if (sync.state === 'syncing') return 'saving';
  if (sync.state === 'offline') return 'waiting';
  return 'saved';
}

/**
 * The Account button in the top bar (ADR-136, G-251): the initial once signed in. Signed in, it also shows the sync
 * status (ADR-139, G-260): a dot, the text in its title and label, and Retry on a failed upload. Hidden in a build
 * with no backend.
 */
export function AccountButton({
  inMenu = false,
  onPicked,
}: {
  inMenu?: boolean;
  /** In the More menu: closes the menu first, so Esc then closes the account dialog (G-680). */
  onPicked?: () => void;
}) {
  const configured = useAccount((s) => s.configured);
  const user = useAccount((s) => s.user);
  const sync = useAccount((s) => s.sync);
  const setDialog = useAccount((s) => s.setDialog);
  if (!configured) return null;
  const text = user ? syncText(sync) : null;
  return (
    <button
      type="button"
      className={
        inMenu
          ? `account-btn${user ? ' signed-in' : ''}`
          : `btn icon account-btn${user ? ' signed-in' : ''}`
      }
      aria-label={text ? `${t('Account')}, ${text}` : t('Account')}
      title={user ? (sync?.error ?? text ?? undefined) : t('Sign in')}
      onClick={() => {
        onPicked?.();
        if (user && sync?.state === 'error') void syncNow();
        else setDialog(user ? 'account' : 'sign-in');
      }}
    >
      {user ? (
        <span className="account-initial">{initial(user.name || user.email)}</span>
      ) : (
        <Icon name="user" />
      )}
      {user && sync && <span className={`sync-dot ${syncTone(sync)}`} aria-hidden="true" />}
      {/* In the More menu (user 2026-12-07) the item names itself. */}
      {inMenu && <span aria-hidden="true">{user ? t('Account') : t('Sign in')}</span>}
    </button>
  );
}

/** An own item's badge while signed in (ADR-137): In your account, Waiting to upload, Only on this device. */
export function AccountBadge({ table, id }: { table: LocalTable; id: string }) {
  const state = useAccount((s) => (s.user ? s.sync?.items[`${table}:${id}`] : undefined));
  if (!state) return null;
  return (
    <span className={`badge account-badge ${state}`} title={STATE_LABEL[state]}>
      {STATE_LABEL[state]}
    </span>
  );
}

/** An own item's account actions (ADR-137, ADR-138): Share link, Keep on this device only / Save to account. */
export function AccountRowActions({
  table,
  id,
  name,
}: {
  table: LocalTable;
  id: string;
  name: string;
}) {
  const user = useAccount((s) => s.user);
  const state = useAccount((s) => s.sync?.items[`${table}:${id}`]);
  const set = useAccount((s) => s.set);
  // A failure is said in the row menu; the badge stays as it is (ADR-264).
  const [failed, setFailed] = useState(false);
  const menu = useMenuDismiss();
  const deviceOnly = async (on: boolean) => {
    setFailed(false);
    try {
      await setDeviceOnly(table, id, on);
    } catch {
      setFailed(true);
    }
  };
  if (!user) return null;
  return (
    <details className="menu row-menu account-row" ref={menu}>
      <summary
        className="btn sm icon"
        aria-label={t('Account actions for {name}', { name })}
        title={t('Account')}
      >
        <Icon name="cloud" className="sm" />
      </summary>
      <div className="menu-items">
        <button type="button" onClick={() => set({ shareFor: { table, id, name } })}>
          <Icon name="link" />
          {t('Share link')}
        </button>
        {state === 'device-only' ? (
          <button type="button" onClick={() => void deviceOnly(false)}>
            <Icon name="cloud" />
            {t('Save to account')}
          </button>
        ) : (
          <button type="button" onClick={() => void deviceOnly(true)}>
            <Icon name="hdd" />
            {t('Keep on this device only')} <small>{t('removes it from your account')}</small>
          </button>
        )}
        {failed && (
          <p className="alert error" role="alert">
            {t('It could not be taken out of your account. Check your connection and try again.')}
          </p>
        )}
      </div>
    </details>
  );
}

/** "In your account": account items that are not on this device, with Open (ADR-137). */
export function InYourAccount({ onOpened }: { onOpened: () => void }) {
  const user = useAccount((s) => s.user);
  const elsewhere = useAccount((s) => s.sync?.elsewhere);
  const [msg, setMsg] = useState<string | null>(null);
  // One open at a time: a second tap would make a second copy (audit 2026-12-24, P1-35).
  const busy = useRef(false);
  const [opening, setOpening] = useState(false);
  if (!user || !elsewhere?.length) return null;
  const open = async (r: RemoteRecord) => {
    if (r.kind === 'design' && !(await confirmLeaveTemplate())) return;
    if (busy.current) return;
    busy.current = true;
    setOpening(true);
    setMsg(null);
    const failed = () =>
      setMsg(
        t('“{name}” could not be opened. Check your connection and try again.', { name: r.name }),
      );
    try {
      const c = await online();
      const res = await c.openFromAccount(r);
      if (!res.ok) {
        setMsg(res.error);
        return;
      }
      if (res.table === 'designs') {
        const { loadDesign } = await import('../store/libraryStore');
        const d = await loadDesign(res.id);
        if (d) {
          useDesign.getState().load(d, { fromStorage: true });
          onOpened();
        } else failed();
      } else setMsg(t('“{name}” is now in Catalog › Templates on this device.', { name: r.name }));
    } catch {
      failed();
    } finally {
      busy.current = false;
      setOpening(false);
    }
  };
  return (
    <section className="home-section" aria-labelledby="home-account">
      <div className="home-section-head">
        <h2 id="home-account">{t('In your account')}</h2>
      </div>
      {msg && (
        <p className="alert info" role="status">
          {msg}
        </p>
      )}
      <ul className="library">
        {elsewhere.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="row-btn"
              disabled={opening}
              onClick={() => void open(r)}
            >
              <span className="glyph">
                <Icon name={r.kind === 'template' ? 'catalog' : 'cube'} />
              </span>
              <span>
                <strong>{r.name}</strong>
                <span className="sub">
                  {r.kind === 'template' ? t('Template') : t('Piece')} · {t('not on this device')} ·{' '}
                  {t('Open')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const AccountDialogState = lazy(() => import('./AccountDialog'));

/** The account dialog and every state of ADR-136. Each state starts with empty password fields. */
export function AccountDialog() {
  const dialog = useAccount((s) => s.dialog);
  // The dialog's states load on first use (ADR-222).
  return dialog ? (
    <LazyPart toast>
      <AccountDialogState key={dialog} dialog={dialog} />
    </LazyPart>
  ) : null;
}
