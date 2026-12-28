import { StyleSheet, Text } from 'react-native';
import type { FurnitureModel } from '@furniture-builder/core/types';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** The model's errors, then its warnings. The same on every screen that shows the piece (ADR-008). */
export function Diagnostics({ model }: { model: FurnitureModel }) {
  const styles = useStyles();
  const of = (severity: 'error' | 'warning') =>
    model.diagnostics.filter((d) => d.severity === severity);
  useAnnounce(
    of('error')
      .map((d) => d.message)
      .join('. '),
  );
  return (
    <>
      {of('error').map((d, i) => (
        <Text
          key={`e${i}`}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.error}
        >
          {d.message}
        </Text>
      ))}
      {of('warning').map((d, i) => (
        <Text key={`w${i}`} style={styles.warning}>
          {d.message}
        </Text>
      ))}
    </>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    error: { fontSize: 14, color: colours.error },
    warning: { fontSize: 14, color: colours.warn },
  }),
);
