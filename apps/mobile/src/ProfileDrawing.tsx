// A moulding's cross-section drawn on a whole-mm grid (web ADR-209): a tap adds a point; Remove last point and Clear
// profile are the buttons for the same. The points can also be typed in the field beside it.
import { profileBounds, profileValid } from '@furniture-builder/core/projectProfiles';
import type { Mm } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { Button } from './Button';
import { useProjectTheme } from './projectFields';

const WIDTH = 260;

export function ProfileDrawing(props: { points: [Mm, Mm][]; onChange: (p: [Mm, Mm][]) => void }) {
  const { colours, styles } = useProjectTheme();
  const { points, onChange } = props;
  const [width, setWidth] = useState(WIDTH);
  const b = profileBounds(points);
  const W = Math.max(100, b.u + b.w + 20);
  const H = Math.max(100, b.v + b.h + 20);
  const scale = width / W;
  const crossing = points.length > 0 && !profileValid(points);
  const grid: number[] = [];
  for (let g = 0; g <= Math.max(W, H); g += 10) grid.push(g);
  return (
    <View
      style={{ width: '100%' }}
      onLayout={(e) => setWidth(Math.min(e.nativeEvent.layout.width, WIDTH))}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Moulding profile drawing')}
        onPress={(e) => {
          // A whole-mm grid: the tap lands on the nearest millimetre.
          const u = Math.round(e.nativeEvent.locationX / scale);
          const v = Math.round(H - e.nativeEvent.locationY / scale);
          if (u >= 0 && v >= 0 && u <= W && v <= H) onChange([...points, [u, v]]);
        }}
        style={{ width, height: H * scale, borderWidth: 1, borderColor: colours.control }}
      >
        <View pointerEvents="none">
          <Svg width={width} height={H * scale} viewBox={`0 0 ${W} ${H}`}>
            {grid
              .filter((g) => g <= W)
              .map((g) => (
                <Line key={`u${g}`} x1={g} y1={0} x2={g} y2={H} stroke={colours.line} />
              ))}
            {grid
              .filter((g) => g <= H)
              .map((g) => (
                <Line key={`v${g}`} x1={0} y1={H - g} x2={W} y2={H - g} stroke={colours.line} />
              ))}
            {points.length > 1 && (
              <Polygon
                points={points.map(([u, v]) => `${u},${H - v}`).join(' ')}
                fill="none"
                stroke={crossing ? colours.error : colours.accent}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {points.map(([u, v], i) => (
              <Circle key={i} cx={u} cy={H - v} r={2} fill={colours.ink} />
            ))}
          </Svg>
        </View>
      </Pressable>
      <Text style={crossing ? styles.error : styles.note}>
        {crossing
          ? t('The profile crosses itself or has fewer than three points.')
          : points.length
            ? t('Profile {w} × {h} mm: the strip takes this size.', { w: b.w, h: b.h })
            : t('Optional: without a profile the trim is a plain strip.')}
      </Text>
      <View style={styles.wrap}>
        <Button
          label={t('Remove last point')}
          disabled={!points.length}
          onPress={() => onChange(points.slice(0, -1))}
        />
        <Button label={t('Clear profile')} disabled={!points.length} onPress={() => onChange([])} />
      </View>
    </View>
  );
}
