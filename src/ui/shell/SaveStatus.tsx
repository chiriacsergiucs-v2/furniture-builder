import { t } from '@furniture-builder/i18n';
import { useSaveState, type SaveState } from '../../store/autosave';

const SAVE_TEXT: Record<SaveState, string> = {
  idle: '',
  saving: t('Saving…'),
  saved: t('Saved on this device'),
  failed: t('Not saved — browser storage unavailable'),
};

/**
 * Says how the last autosave went (shown in the editor's bar only). The reopen and the autosave themselves run in
 * `src/store/autosave.ts`, started once by the entry (MU-12), so saving never waits for the bar or the editor.
 */
export function SaveStatus({ shown }: { shown: boolean }) {
  const save = useSaveState((s) => s.save);
  if (!shown) return null;
  return (
    <span className={`status ${save}`} role="status" title={SAVE_TEXT[save] || undefined}>
      {save !== 'idle' && (
        <>
          <span className="dot" aria-hidden="true" />
          <span className="txt">{SAVE_TEXT[save]}</span>
        </>
      )}
    </span>
  );
}
