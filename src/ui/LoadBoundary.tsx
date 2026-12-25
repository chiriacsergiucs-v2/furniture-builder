import { Component, Suspense, type ReactNode } from 'react';
import { t } from '@furniture-builder/i18n';

/** Says that a part of the app did not load, with the one way to get it: a reload. */
export function LoadFailed({ toast }: { toast?: boolean }) {
  return (
    <div className={toast ? 'toast' : 'alert error'} role="alert">
      <span>{t('This part of the app could not be loaded.')}</span>{' '}
      <button type="button" className="btn sm" onClick={() => window.location.reload()}>
        {t('Reload')}
      </button>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode; toast?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <LoadFailed toast={this.props.toast} /> : this.props.children;
  }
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
