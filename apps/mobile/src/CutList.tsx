import { t, tr } from '@furniture-builder/i18n';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { buildModel } from '../../../src/core/build';
import { boardBandText, cutlist, type CutRow } from '../../../src/core/cutlist';
import type { Design } from '../../../src/core/types';
import { Diagnostics } from './Diagnostics';
import { themed } from './theme';

/** One row as one sentence, with units, for a screen reader. */
function spoken(row: CutRow): string {
  return [
    row.labels.map((x) => tr(x)).join(', '),
    t('{name}, {thickness} mm', { name: tr(row.materialName), thickness: row.thickness }),
    t('length {l} mm, width {w} mm, quantity {n}', {
      l: row.length,
      w: row.width,
      n: row.quantity,
    }),
    t('Banded: {l} along length, {w} along width', { l: row.edgesL, w: row.edgesW }),
    boardBandText([row]),
    row.grain ? t('grain along length') : null,
  ]
    .filter(Boolean)
    .join('. ');
}

export function CutList({ design }: { design: Design }) {
  const styles = useStyles();
  const model = useMemo(() => buildModel(design), [design]);
  const rows = useMemo(() => cutlist(model, design.materials), [model, design.materials]);
  const total = rows.reduce((n, r) => n + r.quantity, 0);
  const blocked = model.diagnostics.some((d) => d.severity === 'error');
  return (
    <FlatList
      data={rows}
      keyExtractor={(_, i) => String(i)}
      ListHeaderComponent={
        <View>
          <View style={styles.notes}>
            {blocked && (
              <Text accessibilityRole="alert" style={styles.blocked}>
                {t('Fix these errors on Drawing before cutting.')}
              </Text>
            )}
            <Diagnostics model={model} />
            <Text style={styles.note}>{t('{n|# part|# parts} in the cut list', { n: total })}</Text>
          </View>
          <View style={styles.row}>
            <View style={styles.main} />
            <Text style={styles.note}>{t('Length × width, mm')}</Text>
            <Text style={[styles.note, styles.count]}>{t('Qty')}</Text>
          </View>
        </View>
      }
      renderItem={({ item }) => {
        const band = boardBandText([item]);
        return (
          <View accessible accessibilityLabel={spoken(item)} style={styles.row}>
            <View style={styles.main}>
              <Text style={styles.name}>{item.labels.map((x) => tr(x)).join(', ')}</Text>
              <Text style={styles.note}>
                {t('{name}, {thickness} mm', {
                  name: tr(item.materialName),
                  thickness: item.thickness,
                })}
              </Text>
              <Text style={styles.note}>
                {t('L{l} W{w}', { l: item.edgesL, w: item.edgesW })}
                {item.grain ? t(', grain along length') : ''}
              </Text>
              {band && <Text style={styles.note}>{band}</Text>}
            </View>
            <Text style={styles.size}>{`${item.length} × ${item.width}`}</Text>
            <Text style={[styles.size, styles.count, styles.bold]}>{item.quantity}</Text>
          </View>
        );
      }}
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    notes: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
    blocked: { fontSize: 15, fontWeight: '700', color: colours.error },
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
    count: { minWidth: 36, textAlign: 'right' },
    bold: { fontWeight: '700' },
  }),
);
