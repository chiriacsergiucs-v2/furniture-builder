import { Component, Suspense, type ReactNode } from 'react';
import { t } from '@furniture-builder/i18n';

/** Says that a part of the app did not load (or `message`), with the one way to get it: a reload. */
export function LoadFailed({ toast, message }: { toast?: boolean; message?: string }) {
  return (
    <div className={toast ? 'toast' : 'alert error'} role="alert">
      <span>{message ?? t('This part of the app could not be loaded.')}</span>{' '}
      <button type="button" className="btn sm" onClick={() => window.location.reload()}>
        {t('Reload')}
      </button>
    </div>
  );
}

class Boundary extends Component<
  { children: ReactNode; toast?: boolean; message?: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    const { toast, message, children } = this.props;
    return this.state.failed ? <LoadFailed toast={toast} message={message} /> : children;
  }
}

/** Around the whole app: an error while drawing a screen says so instead of leaving the page blank (A-ARCH-2). */
export function AppBoundary({ children }: { children: ReactNode }) {
  return (
    <Boundary message={t('The app stopped because of an error. Reload it to continue.')}>
      {children}
    </Boundary>
  );
}

/**
 * `Suspense` for a lazy part: a chunk that fails to load says so instead of leaving the page blank. `toast` puts the
 * message over the page, for a part that has no place of its own (a dialog).
 */
export function LazyPart({
  children,
  fallback = null,
  toast,
}: {
  children: ReactNode;
  fallback?: ReactNode;
  toast?: boolean;
}) {
  return (
    <Boundary toast={toast}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Boundary>
  );
}
