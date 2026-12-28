import { t } from '@furniture-builder/i18n';
import { StyleSheet, View } from 'react-native';
import type { Design } from '@furniture-builder/core/types';
import { Entry } from './Entry';
import { SIZE_KEYS, sizeOf, type SizeKey } from './edit';

/** Why the last edit was refused; `field` is the size field it came from, if any. */
export type Problem = { field?: SizeKey; messages: string[] };

/** Width, height and depth in whole mm; a value applies when its field is left. */
export function SizeFields(props: {
  design: Design;
  problem: Problem | undefined;
  onSet: (key: SizeKey, text: string) => void;
  onClear: () => void;
  onFocus?: () => void;
  /** The field asked to take the focus, and a number that changes with each asking. */
  focus?: { key: string; n: number };
}) {
  const names: Record<SizeKey, string> = {
    width: t('Width, mm'),
    height: t('Height, mm'),
    depth: t('Depth, mm'),
  };
  return (
    <View style={styles.row}>
      {SIZE_KEYS.map((key) => {
        const value = sizeOf(props.design, key);
        if (value === undefined) return null;
        const failed = props.problem?.field === key ? props.problem.messages : undefined;
        // A size bound to the piece's own variable (ADR-210) is set by the variable.
        const bound = props.design.bindings?.some((b) => b.target === key);
        return (
          <Entry
            key={`${props.design.id}:${key}`}
            label={names[key]}
            testID={`size-${key}`}
            value={String(value)}
            disabled={bound}
            hint={bound ? t('Follows a variable of this piece') : undefined}
            errors={failed}
            focus={props.focus?.key === key ? props.focus.n : undefined}
            onFocus={props.onFocus}
            onCommit={(text) => props.onSet(key, text)}
            onUnchanged={() => {
              if (failed) props.onClear();
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
});
