/**
 * New-piece wizard (ADR-044, ADR-045, ADR-046): the dialog around the one-form wizard (ADR-310, `WizardForm.tsx`),
 * with its close guard and draft.
 */
import { useRef } from 'react';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { askConfirm } from './Confirm';
import { Dialog } from './Dialogs';
import { useUi, type WizardDraft } from '../store/uiStore';
import { WizardForm } from './WizardForm';

/**
 * `from`: a piece made in the wizard, reopened with its stored answers; "Update piece" replaces it in place (ADR-046).
 * `toProject`: started from a project's Add a piece; "Add to project" saves the piece and adds it to the open project,
 * which stays open (ADR-107).
 */
export function WizardDialog({
  open,
  onClose,
  onCreated,
  from,
  toProject,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  from?: Design | null;
  toProject?: boolean;
}) {
  // True while the answers differ from a fresh wizard's; × and Esc then ask first (ADR-191). Backdrop clicks never close.
  const dirtyRef = useRef(false);
  // A new piece's answers, step and finished steps, kept as the session's draft when it closes (ADR-211, G-356).
  const draftRef = useRef<WizardDraft | null>(null);
  const close = async () => {
    if (open && dirtyRef.current) {
      if (from) {
        // A reopened piece keeps its own answers: closing it still discards the changes (ADR-191).
        if (
          !(await askConfirm(t('Discard the answers?'), {
            confirmLabel: t('Discard'),
            danger: true,
          }))
        )
          return;
      } else {
        if (
          !(await askConfirm(
            t('Close the wizard? Your answers stay as a draft until you close the app.'),
            { confirmLabel: t('Close') },
          ))
        )
          return;
        if (draftRef.current) useUi.getState().setWizardDraft(draftRef.current);
      }
    }
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={() => void close()}
      title={from ? t('Wizard: {name}', { name: from.name }) : t('New piece')}
      wide
      backdropClose={false}
    >
      {open && (
        <WizardForm
          key={from?.id ?? 'new'}
          onCreated={onCreated}
          from={from ?? null}
          toProject={!!toProject && !from}
          dirtyRef={dirtyRef}
          draftRef={draftRef}
        />
      )}
    </Dialog>
  );
}
