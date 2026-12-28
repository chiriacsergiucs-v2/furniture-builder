// More › Parts and assembly (ADR-326): the lists of the open piece or a saved project, where parts are marked as owned,
// hardware takes a product and the assembly steps are changed.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Project } from '@furniture-builder/core/projectDoc';
import { Button } from './Button';
import { PartsLists } from './CutList';
import type { PlaceProps } from './places';
import type { SellerEdit } from './sellerShopping';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export default function PartsScreen({ design, update, reload }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  /** A project as it was before each change here, for Undo. A piece has the app's undo. */
  const [past, setPast] = useState<Project[]>([]);
  const [message, setMessage] = useState('');
  useAnnounce(message, undefined, true);
  const before = picker.subject.kind === 'project' ? picker.subject.project : undefined;
  const last = past.filter((p) => p.id === before?.id).at(-1);
  const save = (next: Project) => {
    setMessage(picker.save(next) ? '' : t('The version could not be saved on this device.'));
    reload();
  };
  const apply = (edit: SellerEdit) => {
    if (edit.kind === 'refused') return setMessage(edit.errors.join(' '));
    if (edit.kind === 'piece') {
      setMessage('');
      update(edit.design);
    } else {
      if (before) setPast((all) => [...all, before]);
      save(edit.project);
    }
  };
  return (
    <PartsLists
      key={before?.id ?? design.id}
      subject={picker.subject}
      apply={apply}
      header={
        <View style={styles.top}>
          <SubjectPicker picker={picker} />
          {last && (
            <View style={styles.row}>
              <Button
                label={t('Undo')}
                onPress={() => {
                  setPast((all) => all.filter((p) => p !== last));
                  save({ ...last, updatedAt: new Date().toISOString() });
                }}
              />
            </View>
          )}
          {!!message && (
            <Text accessibilityRole="alert" style={styles.error}>
              {message}
            </Text>
          )}
        </View>
      }
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    top: { padding: 16, gap: 10 },
    row: { flexDirection: 'row' },
    error: { fontSize: 14, color: colours.error },
  }),
);
