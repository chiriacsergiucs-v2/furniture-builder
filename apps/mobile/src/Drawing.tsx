import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { buildModel } from '../../../src/core/build';
import type { Design } from '../../../src/core/types';
import { colours } from './theme';

/** The front elevation: every panel of the model seen from the front, far ones first. Height is from the floor. */
export function Drawing({ design }: { design: Design }) {
  const model = useMemo(() => buildModel(design), [design]);
  const b = model.bounds;
  const panels = useMemo(() => [...model.panels].sort((p, q) => p.box.z - q.box.z), [model]);
  return (
    <View style={styles.wrap}>
      <Svg
        width="100%"
        height="85%"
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
      </Svg>
      <Text style={styles.size}>{`${b.w} × ${b.h} × ${b.d} mm`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 16 },
  size: { textAlign: 'center', fontSize: 16, color: colours.muted, marginTop: 8 },
});
