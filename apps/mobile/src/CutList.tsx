import { t, tr } from '@furniture-builder/i18n';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { buildModel } from '../../../src/core/build';
import { cutlist } from '../../../src/core/cutlist';
import type { Design } from '../../../src/core/types';
import { colours } from './theme';

export function CutList({ design }: { design: Design }) {
  const rows = useMemo(() => cutlist(buildModel(design), design.materials), [design]);
  const total = rows.reduce((n, r) => n + r.quantity, 0);
  return (
    <FlatList
      data={rows}
      keyExtractor={(_, i) => String(i)}
      ListHeaderComponent={
        <Text style={styles.total}>{t('{n|# part|# parts} in the cut list', { n: total })}</Text>
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <View style={styles.main}>
            <Text style={styles.name}>{item.labels.map((x) => tr(x)).join(', ')}</Text>
            <Text style={styles.note}>{`${tr(item.materialName)}, ${item.thickness} mm`}</Text>
          </View>
          <Text style={styles.size}>{`${item.length} × ${item.width}`}</Text>
          <Text style={styles.count}>{`× ${item.quantity}`}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 14, color: colours.muted, paddingHorizontal: 16, paddingBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colours.line,
  },
  main: { flex: 1 },
  name: { fontSize: 15, color: colours.ink },
  note: { fontSize: 12, color: colours.muted },
  size: { fontSize: 15, fontVariant: ['tabular-nums'], color: colours.ink },
  count: { fontSize: 15, fontWeight: '700', color: colours.ink, minWidth: 36, textAlign: 'right' },
});
