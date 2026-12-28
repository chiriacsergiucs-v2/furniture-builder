// The room from above (ADR-326): walls, doors, windows and zones as the shared room code places them, and the pieces'
// outlines from the project model. A tap chooses a piece, or gives the point it is put at.
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import {
  doorSwing,
  featureBox,
  outlineIssues,
  wallBands,
  wallInward,
  type Room,
} from '@furniture-builder/core/room';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { planFrame, tapPoint } from './projectRoom';
import { useProjectTheme } from './projectFields';

export function ProjectPlan(props: {
  room: Room | undefined;
  model: ProjectModel;
  selected?: string;
  onSelect?: (id: string) => void;
  /** While set, a tap gives its room point. */
  onPoint?: (x: number, z: number) => void;
}) {
  const { colours } = useProjectTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { room, model } = props;
  const frame = planFrame([...(room?.outline ?? []), ...model.pieces.flatMap((p) => p.footprint)]);
  const font = Math.max(frame.w, frame.d) / 28;
  const points = (list: readonly (readonly [number, number])[]) =>
    list.map((p) => p.join(',')).join(' ');
  const line = { strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' as const };
  // Walls can be named and doors drawn only along a closed, square outline.
  const sound = !!room && !outlineIssues(room.outline).length;
  return (
    <View
      style={styles.plan}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      accessible={!props.onPoint}
      accessibilityRole="image"
      accessibilityLabel={t('Room plan, seen from above. Pieces: {names}', {
        names: model.pieces.map((p, i) => `${i + 1} ${tr(p.item.design.name)}`).join(', ') || '—',
      })}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`${frame.x} ${frame.z} ${frame.w} ${frame.d}`}
        preserveAspectRatio="xMidYMid meet"
      >
        {room && (
          <Polygon
            points={points(room.outline)}
            fill={colours.card}
            stroke={colours.ink}
            {...line}
          />
        )}
        {room &&
          wallBands(room).map((b) => (
            <Rect
              key={b.wall}
              x={b.box.x}
              y={b.box.z}
              width={b.box.w}
              height={b.box.d}
              fill={b.colour}
            />
          ))}
        {room?.features.map((f) => {
          const box = featureBox(room, f);
          const swing = sound ? doorSwing(room, f) : null;
          if (swing)
            return (
              <Path
                key={f.id}
                d={`M${swing.hinge.join(' ')}L${swing.closed.join(' ')}A${swing.radius} ${swing.radius} 0 0 ${swing.sweep} ${swing.open.join(' ')}Z`}
                fill="none"
                stroke={colours.muted}
                {...line}
              />
            );
          return box ? (
            <Rect
              key={f.id}
              x={box.x}
              y={box.z}
              width={box.w}
              height={box.d}
              fill={colours.line}
              stroke={colours.muted}
              {...line}
            />
          ) : null;
        })}
        {model.pieces.map((p) => (
          <Polygon
            key={p.item.id}
            points={points(p.footprint)}
            fill={p.item.id === props.selected ? colours.accent : colours.board}
            fillOpacity={0.8}
            stroke={colours.ink}
            onPress={
              props.onSelect && !props.onPoint ? () => props.onSelect!(p.item.id) : undefined
            }
            {...line}
          />
        ))}
        {model.pieces.map((p, i) => (
          <SvgText
            key={p.item.id}
            x={p.bounds.x + p.bounds.w / 2}
            y={p.bounds.z + p.bounds.d / 2 + font / 3}
            fontSize={font}
            textAnchor="middle"
            fill={p.item.id === props.selected ? colours.page : colours.ink}
          >
            {i + 1}
          </SvgText>
        ))}
        {sound &&
          room.outline.map((a, i) => {
            const b = room.outline[(i + 1) % room.outline.length]!;
            const [nx, nz] = wallInward(room, i);
            return (
              <SvgText
                key={i}
                x={(a[0] + b[0]) / 2 + nx * font}
                y={(a[1] + b[1]) / 2 + nz * font + font / 3}
                fontSize={font}
                textAnchor="middle"
                fill={colours.muted}
              >
                {t('Wall {n}', { n: i + 1 })}
              </SvgText>
            );
          })}
      </Svg>
      {props.onPoint && (
        <Pressable
          accessibilityLabel={t('Tap the plan to put the piece there')}
          style={StyleSheet.absoluteFill}
          onPress={(e) => {
            const at = tapPoint(frame, size, e.nativeEvent.locationX, e.nativeEvent.locationY);
            props.onPoint!(at.x, at.z);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ plan: { height: 280 } });
