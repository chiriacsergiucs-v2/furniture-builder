import { t } from '@furniture-builder/i18n';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { Design } from '../../../src/core/types';
import { SIZE_KEYS, sizeOf, type SizeKey } from './edit';
import { colours } from './theme';

/** Width, height and depth in whole mm; a value applies when its field is left. */
export function SizeFields(props: { design: Design; onSet: (key: SizeKey, text: string) => void }) {
  const names: Record<SizeKey, string> = {
    width: t('Width'),
    height: t('Height'),
    depth: t('Depth'),
  };
  return (
    <View style={styles.row}>
      {SIZE_KEYS.map((key) => {
        const value = sizeOf(props.design, key);
        if (value === undefined) return null;
        return (
          <View key={key} style={styles.field}>
            <Text style={styles.label}>{names[key]}</Text>
            <TextInput
              // A new value from the model, or undo, replaces the typed text.
              key={`${props.design.id}:${value}`}
              accessibilityLabel={names[key]}
              testID={`size-${key}`}
              defaultValue={String(value)}
              keyboardType="number-pad"
              returnKeyType="done"
              selectTextOnFocus
              onEndEditing={(e) => {
                if (e.nativeEvent.text !== String(value)) props.onSet(key, e.nativeEvent.text);
              }}
              style={styles.input}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  label: { fontSize: 12, color: colours.muted, marginBottom: 2 },
  input: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colours.line,
    backgroundColor: colours.card,
    paddingHorizontal: 10,
    fontSize: 16,
    color: colours.ink,
  },
});
