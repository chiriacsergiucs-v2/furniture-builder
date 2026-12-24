import { Notice } from './Notice';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { t } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import { Dialog, MaterialsPanel } from './Dialogs';
import { FastenersPanel } from './Fasteners';
import { Inspector } from './Inspector';
import { useGroupsOn } from './DrawerGroups';

/**
 * A project piece's own settings (ADR-090): size, construction, boards and drawers, edited from the project editor
 * without opening the piece. The piece is the one loaded for edits there (ADR-088); each change is one project undo
 * step.
 */
export function PieceSettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const phone = useMediaQuery(PHONE);
  const name = useDesign((s) => s.design.name);
  return (
    <Dialog
      inSheet={phone}
      open={open}
      onClose={onClose}
      title={t('Size, boards and construction: {name}', { name })}
      wide
      footer={
        <button type="button" className="btn primary" onClick={onClose}>
          {t('Done')}
        </button>
      }
    >
      {open && (
        <>
          <Notice />
          <PieceSettingsBody />
        </>
      )}
    </Dialog>
  );
}

/** A project piece's settings (ADR-090), for the dialog and the drawer's Construction group (ADR-313). */
export function PieceSettingsBody() {
  // In the drawer the boards sit under Material (drawer audit 2026-12-08, D9).
  const groupsOn = useGroupsOn();
  return (
    <div className="settings-body">
      <Inspector mode="configure" />
      <div className="inspector boards">
        {!groupsOn && <MaterialsPanel />}
        <FastenersPanel />
      </div>
    </div>
  );
}
