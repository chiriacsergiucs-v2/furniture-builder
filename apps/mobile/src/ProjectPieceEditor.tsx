// One project piece opened for edits (web ADR-088, ADR-241): the drawing editor, the piece's settings or its wizard.
// Each change is made by the project's own commit (size locks, linked copies, bindings); undo here goes back change by
// change, and leaving makes them all one project undo step (ADR-226).
import { upgradeDesign, templates } from '@furniture-builder/core/design';
import { runHandleFor } from '@furniture-builder/core/projectRuns';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { useCommitted } from './commitFirst';
import { DesignEditor } from './DesignEditor';
import { Choice, Page } from './form';
import { leave } from './leaveGuard';
import { editPiece } from './pieceOps';
import { addPiece, type Change } from './projectEdit';
import { useProjectTheme } from './projectFields';
import { PieceSettings } from './SettingsPlace';
import Wizard from './Wizard';

export function ProjectPieceEditor(props: {
  project: Project;
  /** Absent with the wizard: a new piece. */
  id: string | undefined;
  kind: 'draw' | 'wizard';
  change: (c: Change) => boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onClose: () => void;
}) {
  const { styles: theme } = useProjectTheme();
  const { project, id, change, onClose } = props;
  const item = project.items.find((i) => i.id === id);
  const [view, setView] = useState<'drawing' | 'settings'>('drawing');
  const design = useMemo(() => item && upgradeDesign(item.design), [item]);
  const [blank] = useState(() => templates[0]!.create());
  const show = useCommitted(setView);
  const close = useCommitted(onClose);

  // Registered after the screens around it, so Android back closes the editor first.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave(onClose);
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const update = (next: Design) => {
    if (item) change(editPiece(project, item.id, next));
  };
  const runHandle = item && runHandleFor(project, item.id);
  return (
    <View style={styles.fill}>
      <View style={theme.bar}>
        <Button label={t('Back to the project')} onPress={() => leave(() => close())} />
        {design && (
          <Text accessibilityRole="header" style={theme.name}>
            {tr(design.name)}
          </Text>
        )}
      </View>
      {props.kind === 'wizard' ? (
        <Wizard
          design={design ?? blank}
          reopen={!!design}
          update={update}
          addPiece={(d) => {
            const ok = change(addPiece(project, d));
            if (ok) onClose();
            return ok;
          }}
        />
      ) : design && item ? (
        <>
          <View style={styles.choice}>
            <Choice<'drawing' | 'settings'>
              label={t('Editing')}
              value={view}
              options={[
                { value: 'drawing', label: t('Drawing') },
                { value: 'settings', label: t('Settings') },
              ]}
              onChange={(v) => show(v)}
            />
          </View>
          {view === 'drawing' ? (
            <DesignEditor
              design={design}
              update={update}
              undo={props.undo}
              redo={props.redo}
              canUndo={props.canUndo}
              canRedo={props.canRedo}
              inProject={{ project, item, change, runHandle: runHandle?.handle }}
            />
          ) : (
            <Page>
              <Button label={t('Undo')} disabled={!props.canUndo} onPress={props.undo} />
              <Button label={t('Redo')} disabled={!props.canRedo} onPress={props.redo} />
              <PieceSettings design={design} update={update} />
            </Page>
          )}
        </>
      ) : (
        <Text style={theme.note}>{t('The piece is no longer in the project.')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  choice: { paddingHorizontal: 16, paddingBottom: 8 },
});
