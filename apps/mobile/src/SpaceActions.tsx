import { t } from '@furniture-builder/i18n';
import { StyleSheet, Text, View } from 'react-native';
import { countRows } from '@furniture-builder/core/counts';
import { findInProduct } from '@furniture-builder/core/design';
import type { Design, SpaceKind } from '@furniture-builder/core/types';
import { Button } from './Button';
import { countOf, hasDoor, setKind, split, step, toggleDoor, type Edit } from './edit';
import { themed } from './theme';

/** What can be done with the space chosen on the drawing. */
export function SpaceActions(props: { design: Design; id: string; apply: (edit: Edit) => void }) {
  const styles = useStyles();
  const { design, id, apply } = props;
  const count = countOf(design, id);
  const limits = count && countRows(design.product, id).find((r) => r.key === count.key);
  const current = findInProduct(design.product, id)?.space.kind;
  const kind = (k: SpaceKind, label: string) => (
    <Button label={label} on={current === k} onPress={() => apply(setKind(design, id, k))} />
  );
  const drawers = count?.key === 'drawers';
  return (
    <View style={styles.rows}>
      <View style={styles.row}>
        {kind('empty', t('Empty'))}
        {kind('shelves', t('Shelves'))}
        {kind('drawers', t('Drawers'))}
        <Button
          label={t('Door')}
          toggle
          on={hasDoor(design, id)}
          onPress={() => apply(toggleDoor(design, id))}
        />
      </View>
      {count && limits && (
        <View style={styles.row}>
          <Text style={styles.noun}>{drawers ? t('Drawers') : t('Shelves')}</Text>
          <Button
            label="−"
            name={drawers ? t('Fewer drawers') : t('Fewer shelves')}
            disabled={count.value <= limits.min}
            onPress={() => apply(step(design, id, -1))}
          />
          <Text
            accessibilityLabel={t('{what}: {n}', {
              what: drawers ? t('Drawers') : t('Shelves'),
              n: count.value,
            })}
            accessibilityLiveRegion="polite"
            style={styles.count}
          >
            {count.value}
          </Text>
          <Button
            label="+"
            name={drawers ? t('More drawers') : t('More shelves')}
            disabled={count.value >= limits.max}
            onPress={() => apply(step(design, id, 1))}
          />
        </View>
      )}
      <View style={styles.row}>
        <Button label={t('Split left and right')} onPress={() => apply(split(design, id, 'x'))} />
        <Button label={t('Split top and bottom')} onPress={() => apply(split(design, id, 'y'))} />
      </View>
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    rows: { gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    noun: { fontSize: 15, color: colours.ink },
    count: {
      fontSize: 18,
      fontWeight: '700',
      color: colours.ink,
      minWidth: 32,
      textAlign: 'center',
    },
  }),
);
