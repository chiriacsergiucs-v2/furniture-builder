import { Pressable, StyleSheet, Text } from 'react-native';
import { themed } from './theme';

export function Button(props: {
  label: string;
  /** What a screen reader says, when the visible label is only a symbol. */
  name?: string;
  onPress: () => void;
  on?: boolean;
  /** An on/off control: announced as checked or not. */
  toggle?: boolean;
  disabled?: boolean;
  /** A button that opens a part below it: announced as expanded or collapsed. */
  expanded?: boolean;
}) {
  const { colours, styles } = useTheme();
  return (
    <Pressable
      accessibilityRole={props.toggle ? 'switch' : 'button'}
      accessibilityLabel={props.name}
      accessibilityState={
        props.toggle
          ? { checked: !!props.on, disabled: !!props.disabled }
          : {
              selected: !!props.on,
              disabled: !!props.disabled,
              ...(props.expanded === undefined ? {} : { expanded: props.expanded }),
            }
      }
      disabled={props.disabled}
      onPress={props.onPress}
      android_ripple={{ color: colours.line }}
      style={({ pressed }) => [
        styles.button,
        props.on && styles.on,
        props.disabled && styles.off,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.text, props.on && styles.textOn]}>{props.label}</Text>
    </Pressable>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    button: {
      minHeight: 48,
      minWidth: 48,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colours.card,
      borderWidth: 1,
      borderColor: colours.control,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    on: { backgroundColor: colours.primary, borderColor: colours.primary },
    off: { opacity: 0.4 },
    pressed: { opacity: 0.7 },
    text: { fontSize: 15, color: colours.ink },
    textOn: { color: colours.onPrimary },
  }),
}));
