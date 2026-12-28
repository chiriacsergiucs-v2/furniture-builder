import { boughtLine, type CutRow } from '@furniture-builder/core/cutlist';
import { t } from '@furniture-builder/i18n';
import { StyleSheet, Text, View } from 'react-native';
import { themed } from './theme';

/** The bought parts a layout leaves out, named under it so none is missed (G-759). */
export function BoughtList({ rows }: { rows: CutRow[] }) {
  const styles = useStyles();
  if (!rows.length) return null;
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Bought, not cut')}
      </Text>
      {rows.map((r) => (
        <Text key={r.panelIds[0]} style={styles.line}>
          {boughtLine(r)}
        </Text>
      ))}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    box: { paddingHorizontal: 16, paddingBottom: 12, gap: 6 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    line: { fontSize: 14, color: colours.ink },
  }),
);
