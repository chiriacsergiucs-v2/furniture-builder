import { t } from '@furniture-builder/i18n';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { Design } from '@furniture-builder/core/types';
import { SIZE_KEYS, sizeOf, type SizeKey } from './edit';
import { themed } from './theme';

/** Why the last edit was refused; `field` is the size field it came from, if any. */
export type Problem = { field?: SizeKey; messages: string[] };

/** Width, height and depth in whole mm; a value applies when its field is left. */
export function SizeFields(props: {
  design: Design;
  problem: Problem | undefined;
  onSet: (key: SizeKey, text: string) => void;
  onClear: () => void;
}) {
  const { colours, styles } = useTheme();
  const names: Record<SizeKey, string> = {
    width: t('Width, mm'),
    height: t('Height, mm'),
    depth: t('Depth, mm'),
  };
  return (
    <View style={styles.row}>
      {SIZE_KEYS.map((key) => {
        const value = sizeOf(props.design, key);
        if (value === undefined) return null;
        const failed = props.problem?.field === key ? props.problem.messages : undefined;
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
              placeholderTextColor={colours.muted}
              onEndEditing={(e) => {
                if (e.nativeEvent.text !== String(value)) props.onSet(key, e.nativeEvent.text);
                else if (failed) props.onClear();
              }}
              style={[styles.input, failed && styles.invalid]}
            />
            {failed?.map((message) => (
              <Text
                key={message}
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={styles.error}
              >
                {message}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
    field: { flex: 1 },
    label: { fontSize: 12, color: colours.muted, marginBottom: 2 },
    input: {
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
    invalid: { borderColor: colours.error },
    error: { fontSize: 12, color: colours.error, marginTop: 4 },
  }),
}));
