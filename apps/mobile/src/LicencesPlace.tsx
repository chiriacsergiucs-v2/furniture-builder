// The licence notices of the third-party packages in the app (A24-022). `licences.json` is written from an export of
// the app by `apps/mobile/scripts/licences.mjs`.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import notices from './licences.json';
import { themed } from './theme';

export default function LicencesPlace() {
  const styles = useStyles();
  const [open, setOpen] = useState<number>();
  return (
    <FlatList
      data={notices}
      keyExtractor={(x) => x.names[0]!}
      contentContainerStyle={styles.list}
      extraData={open}
      ListHeaderComponent={
        <Text style={styles.note}>
          {t('Third-party packages in this app. Tap one for its licence.')}
        </Text>
      }
      renderItem={({ item, index }) => (
        <View style={styles.item}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open === index }}
            onPress={() => setOpen(open === index ? undefined : index)}
            style={styles.names}
          >
            <Text style={styles.name}>{item.names.join('\n')}</Text>
          </Pressable>
          {open === index && <Text style={styles.note}>{item.body}</Text>}
        </View>
      )}
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    list: { padding: 16 },
    item: {
      gap: 6,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    names: { minHeight: 48, justifyContent: 'center' },
    name: { fontSize: 14, color: colours.ink },
    note: { fontSize: 12, color: colours.muted },
  }),
);
