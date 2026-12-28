// The room from above (ADR-326): walls, doors, windows and zones as the shared room code places them, and the pieces'
// outlines from the project model. A tap chooses a piece or gives a room point; a drag moves what `drag` allows. Every
// drag has buttons or typed fields beside the plan (ADR-093, ADR-308).
import { t, tr } from '@furniture-builder/i18n';
import { useId, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Image as SvgImage,
  Path,
  Polygon,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import {
  doorSwing,
  featureBox,
  floorRect,
  outlineIssues,
  wallBands,
  wallInward,
  type Pt,
  type Room,
} from '@furniture-builder/core/room';
import { planPictureRect, type PlanPicture } from '@furniture-builder/core/planPicture';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { pictureKey, pictureSize, pictureUri, usePictureUris } from './pictures';
import { DRAG_THRESHOLD, hitTest, type At, type Hit, type HitKind } from './planDrag';
import { planFrame, tapPoint, type PlanFrame } from './projectRoom';
import { useProjectTheme } from './projectFields';

export function ProjectPlan(props: {
  /** Draw the clearance zones the model derived (ADR-073). */
  zones?: boolean;
  room: Room | undefined;
  model: ProjectModel;
  selected?: string;
  /** Others chosen with it (ADR-097). */
  also?: readonly string[];
  onSelect?: (id: string) => void;
  /** While set, a tap on a 3D model gives its id. */
  onModel?: (id: string) => void;
  /** While set, a tap gives its room point. */
  onPoint?: (x: number, z: number) => void;
  drag?: {
    allow: readonly HitKind[];
    ghost: (hit: Hit, from: At, to: At) => Pt[][];
    onDrop: (hit: Hit, from: At, to: At) => void;
  };
  /** Where a previewed repair puts things (ADR-071), dashed. */
  preview?: { id: string; box: { x: number; z: number; w: number; d: number } }[];
  /** Corners of a room being drawn. */
  draft?: readonly Pt[];
  /** A picture of the floor plan, drawn under the plan (ADR-208). */
  picture?: PlanPicture;
  /** The part of the room shown, when it must not follow what is drawn. */
  frame?: PlanFrame;
}) {
  const { colours } = useProjectTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { room, model, drag, onPoint, onSelect, onModel } = props;
  const isOn = (id: string) => id === props.selected || !!props.also?.includes(id);
  const pp = props.picture && !props.picture.hidden ? props.picture : undefined;
  const ppUri = pp && pictureUri(pp.id);
  const ppSize = pp && pictureSize(pp.id);
  const rect = pp && ppSize && planPictureRect(pp, ppSize.width, ppSize.height);
  const floor = room?.floor;
  const uris = usePictureUris([floor?.image]);
  const floorUri = floor?.image && uris.get(pictureKey(floor.image));
  const clip = useId();
  const frame =
    props.frame ??
    planFrame([
      ...(room?.outline ?? []),
      ...model.pieces.flatMap((p) => p.footprint),
      ...(rect
        ? ([
            [rect.x, rect.z],
            [rect.x + rect.w, rect.z + rect.d],
          ] as Pt[])
        : []),
    ]);
  const gesture = useRef<{
    hit: Hit | undefined;
    from: At;
    px: number;
    py: number;
    moved: boolean;
  } | null>(null);
  const [ghost, setGhost] = useState<Pt[][]>();
  const scale = Math.min(size.width / frame.w, size.height / frame.d) || 1;
  const allow: readonly HitKind[] = drag?.allow ?? (onSelect ? ['piece'] : []);
  const under = (e: GestureResponderEvent) => {
    const from = tapPoint(frame, size, e.nativeEvent.locationX, e.nativeEvent.locationY);
    // A finger is about 24 points wide on each side of its centre.
    const hit = hitTest(room, model.pieces, from, 16 / scale, allow, props.selected, model.models);
    return { from, hit };
  };
  const reached = (e: GestureResponderEvent) => {
    const g = gesture.current!;
    return {
      x: Math.round(g.from.x + (e.nativeEvent.pageX - g.px) / scale),
      z: Math.round(g.from.z + (e.nativeEvent.pageY - g.py) / scale),
    };
  };
  const end = () => {
    gesture.current = null;
    setGhost(undefined);
  };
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
      accessible={!onPoint}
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
        pointerEvents="none"
      >
        {rect && ppUri && (
          <SvgImage
            href={{ uri: ppUri }}
            x={rect.x}
            y={rect.z}
            width={rect.w}
            height={rect.d}
            preserveAspectRatio="none"
            opacity={0.5}
          />
        )}
        {room && (
          <Polygon
            points={points(room.outline)}
            fill={floor?.colour ?? colours.card}
            // Over a plan picture the floor lets it show through (ADR-208).
            fillOpacity={rect && !floor ? 0.3 : 1}
            stroke={colours.ink}
            {...line}
          />
        )}
        {room && floor?.image && floorUri && floorUri !== 'missing' && (
          <>
            <Defs>
              <ClipPath id={clip}>
                <Polygon points={points(room.outline)} />
              </ClipPath>
            </Defs>
            <SvgImage
              href={{ uri: floorUri }}
              x={floorRect(room, floor.image).x}
              y={floorRect(room, floor.image).z}
              width={floorRect(room, floor.image).w}
              height={floorRect(room, floor.image).d}
              preserveAspectRatio="none"
              clipPath={`url(#${clip})`}
            />
          </>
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
            fill={isOn(p.item.id) ? colours.accent : colours.board}
            fillOpacity={0.8}
            stroke={colours.ink}
            {...line}
          />
        ))}
        {props.zones &&
          model.zones.map((z, i) => {
            const fill =
              z.severity === 'error'
                ? colours.error
                : z.severity === 'warning'
                  ? colours.warn
                  : colours.muted;
            // Installation (ADR-205): the floor strip it lies on before it is tipped up.
            const box = z.tipUp ? z.tipUp.strip : z.box;
            return (
              <Rect
                key={`zone:${i}`}
                x={box.x}
                y={box.z}
                width={box.w}
                height={box.d}
                fill={fill}
                fillOpacity={0.2}
                stroke={fill}
                transform={
                  box.yaw ? `rotate(${-box.yaw.deg} ${box.yaw.cx} ${box.yaw.cz})` : undefined
                }
                {...line}
              />
            );
          })}
        {model.pieces.map((p, i) => (
          <SvgText
            key={p.item.id}
            x={p.bounds.x + p.bounds.w / 2}
            y={p.bounds.z + p.bounds.d / 2 + font / 3}
            fontSize={font}
            textAnchor="middle"
            fill={isOn(p.item.id) ? colours.page : colours.ink}
          >
            {i + 1}
          </SvgText>
        ))}
        {model.models.map(({ item, box }) => (
          <Rect
            key={item.id}
            x={box.x}
            y={box.z}
            width={box.w}
            height={box.d}
            fill={isOn(item.id) ? colours.accent : 'none'}
            fillOpacity={0.2}
            stroke={isOn(item.id) ? colours.accent : colours.muted}
            strokeDasharray="6 4"
            {...line}
          />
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
        {props.preview?.map((p) => (
          <Rect
            key={`after-${p.id}`}
            x={p.box.x}
            y={p.box.z}
            width={p.box.w}
            height={p.box.d}
            fill="none"
            stroke={colours.warn}
            strokeDasharray="6 4"
            {...line}
          />
        ))}
        {ghost?.map((outline, i) => (
          <Polygon
            key={i}
            points={points(outline)}
            fill={colours.accent}
            fillOpacity={0.2}
            stroke={colours.accent}
            {...line}
          />
        ))}
        {props.draft && props.draft.length > 0 && (
          <>
            <Polyline points={points(props.draft)} fill="none" stroke={colours.accent} {...line} />
            {props.draft.map(([x, z], i) => (
              <Circle key={i} cx={x} cy={z} r={font / 3} fill={colours.accent} />
            ))}
          </>
        )}
      </Svg>
      {(onPoint || onSelect || drag) && (
        <View
          accessible={!!onPoint}
          accessibilityLabel={onPoint ? t('Tap the plan to choose a point') : undefined}
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={(e) => !!onPoint || under(e).hit !== undefined}
          // Only a drag keeps the finger: a tap for a point gives way to scrolling.
          onResponderTerminationRequest={() => !!onPoint}
          onResponderGrant={(e) => {
            const { from, hit } = under(e);
            gesture.current = {
              hit: onPoint ? undefined : hit,
              from,
              px: e.nativeEvent.pageX,
              py: e.nativeEvent.pageY,
              moved: false,
            };
            // True keeps Android's page from scrolling while something is dragged.
            return !onPoint && hit !== undefined;
          }}
          onResponderMove={(e) => {
            const g = gesture.current;
            if (!g) return;
            g.moved ||=
              Math.hypot(e.nativeEvent.pageX - g.px, e.nativeEvent.pageY - g.py) > DRAG_THRESHOLD;
            if (g.moved && g.hit && drag) setGhost(drag.ghost(g.hit, g.from, reached(e)));
          }}
          onResponderRelease={(e) => {
            const g = gesture.current;
            if (!g) return end();
            if (!g.moved) {
              if (onPoint) onPoint(g.from.x, g.from.z);
              else if (g.hit?.kind === 'piece') onSelect?.(g.hit.id);
              else if (g.hit?.kind === 'model') onModel?.(g.hit.id);
            } else if (g.hit && drag) drag.onDrop(g.hit, g.from, reached(e));
            end();
          }}
          onResponderTerminate={end}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ plan: { height: 280 } });
