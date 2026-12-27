import { t } from '@furniture-builder/i18n';
import { StyleSheet, Text, View } from 'react-native';
import type { Design } from '../../../src/core/types';
import { Button } from './Button';
import { countOf, hasDoor, setKind, split, step, toggleDoor, type Edit } from './edit';
import { colours } from './theme';

/** What can be done with the space chosen on the drawing. */
export function SpaceActions(props: { design: Design; id: string; apply: (edit: Edit) => void }) {
  const { design, id, apply } = props;
  const count = countOf(design, id);
  return (
    <View style={styles.rows}>
      <View style={styles.row}>
        <Button label={t('Empty')} onPress={() => apply(setKind(design, id, 'empty'))} />
        <Button label={t('Shelves')} onPress={() => apply(setKind(design, id, 'shelves'))} />
        <Button label={t('Drawers')} onPress={() => apply(setKind(design, id, 'drawers'))} />
        <Button
          label={t('Door')}
          on={hasDoor(design, id)}
          onPress={() => apply(toggleDoor(design, id))}
        />
      </View>
      <View style={styles.row}>
        <Button label={t('Split left and right')} onPress={() => apply(split(design, id, 'x'))} />
        <Button label={t('Split top and bottom')} onPress={() => apply(split(design, id, 'y'))} />
      </View>
      {count && (
        <View style={styles.row}>
          <Button label="−" onPress={() => apply(step(design, id, -1))} />
          <Text style={styles.count}>{count.value}</Text>
          <Button label="+" onPress={() => apply(step(design, id, 1))} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  count: { fontSize: 18, fontWeight: '700', color: colours.ink, minWidth: 32, textAlign: 'center' },
});
