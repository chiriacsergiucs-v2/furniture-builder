import { tr } from '@furniture-builder/i18n';
import { FlatList, Pressable, StyleSheet, Text } from 'react-native';
import { templates } from '../../../src/core/design';
import { colours } from './theme';

export function Designs(props: { selected: string; onOpen: (id: string) => void }) {
  return (
    <FlatList
      data={templates}
      keyExtractor={(x) => x.id}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => props.onOpen(item.id)}
          style={[styles.card, item.id === props.selected && styles.on]}
        >
          <Text style={styles.name}>{tr(item.name)}</Text>
          <Text style={styles.note}>{tr(item.description)}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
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
