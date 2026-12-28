// An error message, shown and said. It appears on demand, and a view added with its text is not reliably read by
// Android's live regions, so both systems are told through the screen reader announcement.
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export function ErrorText({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  const styles = useStyles();
  useAnnounce(children, undefined, true);
  return (
    <Text accessibilityRole="alert" style={[styles.error, style]}>
      {children}
    </Text>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({ error: { fontSize: 14, color: colours.error } }),
);
