import { t } from '@furniture-builder/i18n';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { buildModel } from '../../../src/core/build';
import type { Design } from '../../../src/core/types';
import { Button } from './Button';
import { setSize, type Edit } from './edit';
import { SizeFields } from './SizeFields';
import { SpaceActions } from './SpaceActions';
import { colours } from './theme';

/**
 * The front elevation: every panel of the model seen from the front, far ones first, height from the floor. A tap on a
 * space chooses it; "Show inside" leaves out the fronts so the spaces behind them are seen.
 */
export function Drawing(props: {
  design: Design;
  selected: string | undefined;
  inside: boolean;
  errors: string[];
  canUndo: boolean;
  onSelect: (id: string) => void;
  onInside: () => void;
  onUndo: () => void;
  apply: (edit: Edit) => void;
}) {
  const { design, apply } = props;
  const model = useMemo(() => buildModel(design), [design]);
  const b = model.bounds;
  const panels = useMemo(
    () =>
      [...model.panels]
        .filter((p) => !(props.inside && (p.role === 'door' || p.role === 'drawer-front')))
        .sort((p, q) => p.box.z - q.box.z),
    [model, props.inside],
  );
  const spaces = model.spaces.filter((s) => s.leaf && s.view !== 'side');
  const chosen = spaces.find((s) => s.nodeId === props.selected);
  return (
    <View style={styles.wrap}>
      <View style={styles.drawing}>
        <Svg
          width="100%"
          height="100%"
          viewBox={`${b.x - 20} ${-(b.y + b.h) - 20} ${b.w + 40} ${b.h + 40}`}
        >
          {panels.map((p) => (
            <Rect
              key={p.id}
              x={p.box.x}
              y={-(p.box.y + p.box.h)}
              width={p.box.w}
              height={p.box.h}
              fill={colours.board}
              stroke={colours.ink}
              strokeWidth={3}
            />
          ))}
          {spaces.map((s) => (
            <Rect
              key={s.nodeId}
              x={s.box.x}
              y={-(s.box.y + s.box.h)}
              width={s.box.w}
              height={s.box.h}
              fill={colours.accent}
              fillOpacity={s.nodeId === props.selected ? 0.3 : 0}
              stroke={s.nodeId === props.selected ? colours.accent : 'none'}
              strokeWidth={8}
              onPress={() => props.onSelect(s.nodeId)}
            />
          ))}
        </Svg>
      </View>
      <ScrollView style={styles.panel} contentContainerStyle={styles.panelRows}>
        <Text style={styles.size}>{`${b.w} × ${b.h} × ${b.d} mm`}</Text>
        {props.errors.map((e) => (
          <Text key={e} accessibilityRole="alert" style={styles.error}>
            {e}
          </Text>
        ))}
        {model.diagnostics
          .filter((d) => d.severity === 'error')
          .map((d, i) => (
            <Text key={i} style={styles.error}>
              {d.message}
            </Text>
          ))}
        <View style={styles.row}>
          <Button label={t('Undo')} disabled={!props.canUndo} onPress={props.onUndo} />
          <Button label={t('Show inside')} on={props.inside} onPress={props.onInside} />
        </View>
        {chosen ? (
          <SpaceActions design={design} id={chosen.nodeId} apply={apply} />
        ) : (
          <Text style={styles.size}>{t('Tap a space on the drawing to change it')}</Text>
        )}
        <SizeFields design={design} onSet={(key, text) => apply(setSize(design, key, text))} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  drawing: { flex: 1, paddingHorizontal: 16 },
  panel: { flex: 1 },
  panelRows: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  size: { textAlign: 'center', fontSize: 15, color: colours.muted },
  error: { fontSize: 14, color: colours.error },
});
