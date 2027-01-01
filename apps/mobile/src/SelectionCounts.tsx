// ADR-326: the quick counts of the selected space or piece (ADR-084, ADR-085), as − N + rows. The counts, their limits
// and what a step would drop are the shared model's.
import { t, tr } from '@furniture-builder/i18n';
import { StyleSheet, Text, View } from 'react-native';
import { countRows, countSubject, stepDrops, type CountKey } from '@furniture-builder/core/counts';
import { findInProduct } from '@furniture-builder/core/design';
import type { Selection } from '@furniture-builder/core/selectPath';
import {
  placed,
  spaceKindLabel,
  spacePlace,
  WHOLE_LABEL,
} from '@furniture-builder/core/spaceNames';
import type { Product } from '@furniture-builder/core/types';
import { Button } from './Button';
import { confirm } from './projectFields';
import { themed } from './theme';
import { useAnnounceChange } from './useAnnounce';

/** One line naming what is selected, as the web app's sheet row (ADR-079). */
export function selectionName(product: Product, id: Selection): string {
  if (id === null) return WHOLE_LABEL[product.kind];
  const found = id ? findInProduct(product, id) : undefined;
  if (!found) return '';
  if (found.space.id === found.root.id) return tr(found.label);
  return placed(
    spacePlace(found.root, found.space.id),
    found.space.kind === 'split' ? t('Divided space') : spaceKindLabel(found.space),
  );
}

/** One count, said when a press changes it. */
function CountValue({ name, value }: { name: string; value: number }) {
  const { styles } = useTheme();
  useAnnounceChange(`${name}: ${value}`);
  return (
    <Text accessibilityLiveRegion="polite" style={styles.value}>
      {value}
    </Text>
  );
}

export function QuickCounts(props: {
  product: Product;
  selected: Selection;
  onStep: (key: CountKey, delta: 1 | -1) => void;
}) {
  const { styles } = useTheme();
  const { product, selected, onStep } = props;
  const id = countSubject(product, selected);
  const rows = id ? countRows(product, id) : [];
  if (!rows.length) return null;
  const fewer = (key: CountKey, target: string) => {
    const space = findInProduct(product, target)?.space;
    const drops = space ? stepDrops(space, key, -1) : null;
    if (!drops) return onStep(key, -1);
    confirm(
      drops === 'last'
        ? t('Remove the last parts and what is in them?')
        : t('Remove the dividers? Only the first part keeps what is in it.'),
      t('Remove'),
      () => onStep(key, -1),
    );
  };
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Quick counts')}
      </Text>
      {rows.map((r) => (
        <View key={r.key} style={styles.row}>
          <Text style={styles.label}>{r.label}</Text>
          <Button
            label="−"
            name={t('Fewer: {name}', { name: r.label })}
            disabled={r.value <= r.min}
            onPress={() => fewer(r.key, r.target)}
          />
          <CountValue name={r.label} value={r.value} />
          <Button
            label="+"
            name={t('More: {name}', { name: r.label })}
            disabled={r.value >= r.max}
            onPress={() => onStep(r.key, 1)}
          />
        </View>
      ))}
    </View>
  );
}

const useTheme = themed((colours) => ({
  styles: StyleSheet.create({
    card: { backgroundColor: colours.card, borderRadius: 12, padding: 8, gap: 6 },
    head: { fontSize: 14, color: colours.muted },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { flex: 1, fontSize: 15, color: colours.ink },
    value: { minWidth: 28, textAlign: 'center', fontSize: 16, color: colours.ink },
  }),
}));
