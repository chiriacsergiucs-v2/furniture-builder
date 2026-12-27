import { t, tr } from '@furniture-builder/i18n';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { templates } from '../../../src/core/design';
import type { Design } from '../../../src/core/types';
import { colours } from './theme';

export function Designs(props: {
  saved: Design[];
  unreadable: number;
  current: string | undefined;
  onOpen: (design: Design) => void;
  onNew: (templateId: string) => void;
}) {
  return (
    <ScrollView>
      {props.unreadable > 0 && (
        <Text style={styles.warning}>
          {t('{n|# saved design|# saved designs} cannot be read and stay on the phone', {
            n: props.unreadable,
          })}
        </Text>
      )}
      {props.saved.length > 0 && <Text style={styles.head}>{t('My designs')}</Text>}
      {props.saved.map((d) => (
        <Pressable
          key={d.id}
          accessibilityRole="button"
          onPress={() => props.onOpen(d)}
          style={[styles.card, d.id === props.current && styles.on]}
        >
          <Text style={styles.name}>{tr(d.name)}</Text>
        </Pressable>
      ))}
      <Text style={styles.head}>{t('Start from')}</Text>
      {templates.map((x) => (
        <Pressable
          key={x.id}
          accessibilityRole="button"
          onPress={() => props.onNew(x.id)}
          style={styles.card}
        >
          <Text style={styles.name}>{tr(x.name)}</Text>
          <Text style={styles.note}>{tr(x.description)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  warning: { color: colours.error, paddingHorizontal: 16, paddingBottom: 8 },
  head: { fontSize: 15, color: colours.muted, paddingHorizontal: 16, paddingVertical: 8 },
  card: {
    backgroundColor: colours.card,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colours.card,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
  },
  on: { borderColor: colours.accent },
  name: { fontSize: 18, fontWeight: '600', color: colours.ink },
  note: { fontSize: 14, color: colours.muted, marginTop: 4 },
});
