import { t } from '@furniture-builder/i18n';
import { useUi } from '../store/uiStore';
import { Icon } from './icons';

/**
 * The app-wide notice, with its Dismiss button: under the bar, and inside the settings dialogs, where the one under the
 * bar is behind the modal and cannot be reached (A24-041).
 */
export function Notice() {
  const notice = useUi((s) => s.notice);
  const setNotice = useUi((s) => s.setNotice);
  const body = notice && (
    <p
      className={`alert notice ${notice.ok ? 'info' : 'error'}`}
      role={notice.ok ? undefined : 'alert'}
    >
      <Icon name={notice.ok ? 'info' : 'alert-circle'} className="sm" />
      <span>{notice.text}</span>
      {notice.undo && (
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            notice.undo!();
            setNotice(null);
          }}
        >
          {t('Undo')}
        </button>
      )}
      {notice.alt && (
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            notice.alt!.run();
            setNotice(null);
          }}
        >
          {notice.alt.label}
        </button>
      )}
      <button
        type="button"
        className="btn icon ghost sm"
        aria-label={t('Dismiss')}
        onClick={() => setNotice(null)}
      >
        <Icon name="x" className="sm" />
      </button>
    </p>
  );
  // The status region stays mounted, so a success that arrives later is announced (WCAG 4.1.3).
  return (
    <>
      <div role="status">{notice?.ok && body}</div>
      {notice && !notice.ok && body}
    </>
  );
}
