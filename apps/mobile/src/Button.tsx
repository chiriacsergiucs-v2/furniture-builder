import { Pressable, StyleSheet, Text } from 'react-native';
import { colours } from './theme';

export function Button(props: {
  label: string;
  onPress: () => void;
  on?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!props.on, disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.button, props.on && styles.on, props.disabled && styles.off]}
    >
      <Text style={[styles.text, props.on && styles.textOn]}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colours.card,
    borderWidth: 1,
    borderColor: colours.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: colours.accent, borderColor: colours.accent },
  off: { opacity: 0.4 },
  text: { fontSize: 15, color: colours.ink },
  textOn: { color: colours.card },
});
