// The elevation the editor works on: every panel of the model seen from the front (or the rear), far ones first, height
// from the floor, with its sizes, problem markers, dividers, pinch zoom and pan. Nothing here computes geometry of the
// piece: it is the model's (ADR-004). Every gesture has a button elsewhere.
import { hingeSide } from '@furniture-builder/core/clearance';
import {
  pointAt,
  viewBoxOf,
  zoomRect,
  zoomTo,
  type Shown,
  type ViewRect,
  type Zoom,
} from '@furniture-builder/core/drawingZoom';
import { boxCentre } from '@furniture-builder/core/geometry';
import { farInfills } from '@furniture-builder/core/rearView';
import { FOCUS_OPACITY, inSelection, type FocusLook } from '@furniture-builder/core/selectPath';
import { spaceWording } from '@furniture-builder/core/spaceNames';
import type { Box, FurnitureModel, SpaceOpening } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { useEffect, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
  type ViewInstance,
} from 'react-native';
import Svg, { Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { DividerGrip } from './Dividers';
import { dividerAt, type Divider } from './edit';
import { themed } from './theme';

/** The smallest side of a touch target. */
const TOUCH = 44;
/** Screen points a finger moves before the drawing is panned. */
const PAN = 8;

export type SizeTag = { key: 'width' | 'height' | 'depth' | 'part'; n: number };

type Props = {
  model: FurnitureModel;
  rear: boolean;
  inside: boolean;
  frame: { w: number; h: number };
  selected: string | undefined;
  /** What stays solid; the rest fades. */
  keep: Box | undefined;
  look: FocusLook;
  pinned: Box | undefined;
  /** The split axis the selected part lies along, when its size can be typed. */
  partAxis: 'x' | 'y' | undefined;
  zoom: Zoom | null;
  onZoom: (zoom: Zoom | null) => void;
  /** The drawing's own rectangle, for the zoom buttons. */
  base: ViewRect;
  dividers: Divider[];
  label: (s: SpaceOpening) => string;
  words: Map<string, { count: number; closed: boolean }>;
  onSelect: (id: string) => void;
  onSize: (tag: SizeTag) => void;
  onPin: (nodeId: string) => void;
  onDrop: (divider: Divider, size: number) => void;
};

/** The rectangle of the whole drawing: the piece with room for its sizes round it. */
export function drawingBase(b: Box): ViewRect {
  const pad = Math.max(b.w, b.h) * 0.12;
  return { x: b.x - pad, y: -(b.y + b.h) - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
}

function zoomResponder() {
  let props: Props | undefined;
  let node: ViewInstance | null = null;
  let origin = { x: 0, y: 0 };
  let start: { n: number; x: number; y: number; d: number; shown: Shown } | undefined;
  const fingers = (e: GestureResponderEvent) => {
    const [a, b] = e.nativeEvent.touches;
    if (!a) return undefined;
    return b
      ? {
          n: 2,
          x: (a.pageX + b.pageX) / 2,
          y: (a.pageY + b.pageY) / 2,
          d: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY),
        }
      : { n: 1, x: a.pageX, y: a.pageY, d: 1 };
  };
  const begin = (e: GestureResponderEvent) => {
    const f = fingers(e);
    if (!f || !props) return;
    const { base, zoom, frame } = props;
    start = {
      ...f,
      shown: { base, zoom, left: origin.x, top: origin.y, width: frame.w, height: frame.h },
    };
  };
  const move = (e: GestureResponderEvent) => {
    const f = fingers(e);
    if (!f || !props) return;
    // A finger added or lifted starts the gesture again from here.
    if (!start || start.n !== f.n) return begin(e);
    const k = (start.shown.zoom?.k ?? 1) * (f.d / (start.d || 1));
    props.onZoom(zoomTo(start.shown, k, pointAt(start.shown, start.x, start.y), f.x, f.y));
  };
  const two = (e: GestureResponderEvent) => e.nativeEvent.touches.length > 1;
  const panned = (_: GestureResponderEvent, g: PanResponderGestureState) =>
    !!props?.zoom && Math.hypot(g.dx, g.dy) > PAN;
  const { panHandlers } = PanResponder.create({
    onStartShouldSetPanResponderCapture: two,
    onMoveShouldSetPanResponderCapture: two,
    onMoveShouldSetPanResponder: panned,
    onPanResponderTerminationRequest: () => false,
    // The window position arrives before the first move; the gesture begins there.
    onPanResponderGrant: () => {
      start = undefined;
      node?.measureInWindow((x, y) => {
        origin = { x, y };
      });
    },
    onPanResponderMove: move,
    onPanResponderRelease: () => {
      start = undefined;
    },
    onPanResponderTerminate: () => {
      start = undefined;
    },
  });
  return {
    panHandlers,
    update: (next: Props, frame: ViewInstance | null) => {
      props = next;
      node = frame;
    },
  };
}

export function Drawing(props: Props) {
  const { model, frame, selected, keep, look, dividers, base } = props;
  const { colours, styles } = useTheme();
  const [gesture] = useState(zoomResponder);
  const [node, setNode] = useState<ViewInstance | null>(null);
  useEffect(() => {
    gesture.update(props, node);
  });
  const keyOf = (d: Divider) => `${d.splitId}-${d.index}`;
  const [drag, setDrag] = useState<{ key: string; size: number }>();
  const dragged = drag && dividers.find((d) => keyOf(d) === drag.key);

  const b = model.bounds;
  const view = zoomRect(base, props.zoom);
  // Where the drawing lands inside its frame: centred, as large as fits.
  const scale = Math.min(frame.w / view.w, frame.h / view.h) || 0;
  const left = (frame.w - view.w * scale) / 2;
  const top = (frame.h - view.h * scale) / 2;
  const sx = (x: number) => left + (x - view.x) * scale;
  /** The screen y of a height from the floor. */
  const sy = (y: number) => top + (-y - view.y) * scale;
  const font = scale ? 13 / scale : 0;

  const far = farInfills(model, props.rear);
  const panels = [...model.panels]
    .filter(
      (p) =>
        !far.hidden.includes(p) &&
        !(props.inside && (p.role === 'door' || p.role === 'drawer-front')),
    )
    // The far side first; seen from behind, the far side is the front.
    .sort((p, q) => (props.rear ? q.box.z - p.box.z : p.box.z - q.box.z));
  const spaces = model.spaces.filter((s) => s.leaf && s.view !== 'side');
  const chosen = model.spaces.find((s) => s.nodeId === selected && s.view !== 'side')?.box;
  const faded = (box: Box) => !!keep && !inSelection(keep, box);

  // A check may name a divided space too.
  const pins = model.spaces.flatMap((s) => {
    if (s.view === 'side') return [];
    const own = model.diagnostics.filter((d) => d.nodeId === s.nodeId);
    return own.length ? [{ s, own }] : [];
  });

  // Each size on the drawing is a button that goes to its field.
  const tags: { tag: SizeTag['key']; n: number; x: number; y: number; name: string }[] = [
    {
      tag: 'width',
      n: b.w,
      x: sx(b.x + b.w / 2),
      y: sy(b.y) + 14,
      name: t('Width {n} mm', { n: b.w }),
    },
    {
      tag: 'height',
      n: b.h,
      x: sx(b.x) - 18,
      y: sy(b.y + b.h / 2),
      name: t('Height {n} mm', { n: b.h }),
    },
    {
      tag: 'depth',
      n: b.d,
      x: sx(b.x + b.w) + 24,
      y: sy(b.y) + 14,
      name: t('Depth {n} mm', { n: b.d }),
    },
    ...(chosen && props.partAxis
      ? [
          props.partAxis === 'x'
            ? {
                tag: 'part' as const,
                n: chosen.w,
                x: sx(chosen.x + chosen.w / 2),
                y: sy(b.y + b.h) - 14,
                name: t('Width {n} mm', { n: chosen.w }),
              }
            : {
                tag: 'part' as const,
                n: chosen.h,
                x: sx(b.x + b.w) + 18,
                y: sy(chosen.y + chosen.h / 2),
                name: t('Height {n} mm', { n: chosen.h }),
              },
        ]
      : []),
  ];

  return (
    <View ref={setNode} collapsable={false} style={styles.fill} {...gesture.panHandlers}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={frame.w} height={frame.h} viewBox={viewBoxOf(view)}>
          {panels.map((p) => {
            const out = faded(p.box);
            if (out && look === 'hide') return null;
            const front = p.role === 'door' || p.role === 'drawer-front';
            return (
              <Rect
                key={p.id}
                x={p.box.x}
                y={-(p.box.y + p.box.h)}
                width={p.box.w}
                height={p.box.h}
                fill={colours.board}
                stroke={colours.ink}
                strokeWidth={1}
                strokeDasharray={front || far.dashed.includes(p) ? '5 3' : undefined}
                opacity={out ? FOCUS_OPACITY[look] : 1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {/* A hinged door's swing: from the opening edge's corners to the middle of the hinge edge (G-707). */}
          {!props.inside &&
            panels.map((p) => {
              const side = p.role === 'door' ? hingeSide(model, p) : null;
              if (!side || (faded(p.box) && look === 'hide')) return null;
              const { x, y, w, h } = p.box;
              const [hx, ox] = side === 'left' ? [x, x + w] : [x + w, x];
              return (
                <Polyline
                  key={`sw-${p.id}`}
                  points={`${ox},${-(y + h)} ${hx},${-(y + h / 2)} ${ox},${-y}`}
                  fill="none"
                  stroke={colours.muted}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          {!props.inside &&
            panels.map((p) => {
              const at = p.handleHoles?.at.map(([u, v]) => [p.box.x + u, -(p.box.y + v)] as const);
              if (!at || (faded(p.box) && look === 'hide')) return null;
              const [a, c] = at;
              return (
                <Line
                  key={`h-${p.id}`}
                  x1={a![0]}
                  y1={a![1]}
                  x2={(c ?? a!)[0]}
                  y2={(c ?? a!)[1]}
                  stroke={colours.ink}
                  strokeWidth={c ? 3 : 7}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          {spaces.map((s) => {
            const words = props.words.get(s.nodeId);
            const text = spaceWording(s.kind, words?.count ?? 0, !!words?.closed);
            // Only a label that fits its space is drawn; the space keeps its name for a screen reader.
            if (!font || text.length * font * 0.6 > s.box.w || font * 1.4 > s.box.h) return null;
            return (
              <SvgText
                key={`l-${s.nodeId}`}
                x={boxCentre(s.box).x}
                y={-boxCentre(s.box).y + font / 3}
                fontSize={font}
                textAnchor="middle"
                fill={colours.ink}
              >
                {text}
              </SvgText>
            );
          })}
          {spaces.map((s) => (
            <Rect
              key={s.nodeId}
              x={s.box.x}
              y={-(s.box.y + s.box.h)}
              width={s.box.w}
              height={s.box.h}
              fill="transparent"
              onPress={() => props.onSelect(s.nodeId)}
            />
          ))}
          {chosen && (
            <Rect
              x={chosen.x}
              y={-(chosen.y + chosen.h)}
              width={chosen.w}
              height={chosen.h}
              fill={colours.accent}
              fillOpacity={0.25}
              stroke={colours.accent}
              strokeWidth={4}
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          )}
          {props.pinned && (
            <Rect
              x={props.pinned.x}
              y={-(props.pinned.y + props.pinned.h)}
              width={props.pinned.w}
              height={props.pinned.h}
              fill="none"
              stroke={colours.warn}
              strokeWidth={3}
              strokeDasharray="8 5"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          )}
          {dragged && (
            <Line
              {...(dragged.axis === 'x'
                ? {
                    x1: dividerAt(dragged, drag.size),
                    x2: dividerAt(dragged, drag.size),
                    y1: view.y,
                    y2: view.y + view.h,
                  }
                : {
                    x1: view.x,
                    x2: view.x + view.w,
                    y1: -dividerAt(dragged, drag.size),
                    y2: -dividerAt(dragged, drag.size),
                  })}
              stroke={colours.accent}
              strokeWidth={2}
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </Svg>
      </View>
      {scale > 0 &&
        spaces.map((s) => {
          const w = s.box.w * scale;
          const h = s.box.h * scale;
          const x = Math.max(0, (TOUCH - w) / 2);
          const y = Math.max(0, (TOUCH - h) / 2);
          return (
            <Pressable
              key={s.nodeId}
              accessibilityRole="button"
              accessibilityLabel={props.label(s)}
              accessibilityState={{ selected: s.nodeId === selected }}
              onPress={() => props.onSelect(s.nodeId)}
              hitSlop={{ left: x, right: x, top: y, bottom: y }}
              style={({ pressed }) => [
                styles.target,
                { left: sx(s.box.x), top: sy(s.box.y + s.box.h), width: w, height: h },
                pressed && styles.pressed,
              ]}
            />
          );
        })}
      {/* Over the space targets; the nearest split's dividers last, so on top. */}
      {scale > 0 &&
        [...dividers].reverse().map((d) => {
          const key = keyOf(d);
          const at = drag?.key === key ? dividerAt(d, drag.size) : d.at;
          const [x, y] = d.axis === 'x' ? [at, d.mid] : [d.mid, at];
          return (
            <DividerGrip
              key={key}
              divider={d}
              x={sx(x)}
              y={sy(y)}
              scale={scale}
              onDrag={(size) => setDrag(size === undefined ? undefined : { key, size })}
              onDrop={props.onDrop}
            />
          );
        })}
      {scale > 0 &&
        tags.map((g) => (
          <Pressable
            key={g.tag}
            accessibilityRole="button"
            accessibilityLabel={g.name}
            onPress={() => props.onSize({ key: g.tag, n: g.n })}
            // 24 high and 10 more each way: 44.
            hitSlop={10}
            style={[
              styles.tag,
              { left: Math.min(Math.max(g.x - 24, 0), Math.max(frame.w - 48, 0)), top: g.y - 12 },
            ]}
          >
            <Text style={styles.tagText}>{g.tag === 'depth' ? t('D {n}', { n: g.n }) : g.n}</Text>
          </Pressable>
        ))}
      {scale > 0 &&
        pins.map(({ s, own }) => {
          const error = own.some((d) => d.severity === 'error');
          return (
            <Pressable
              key={`pin-${s.nodeId}`}
              accessibilityRole="button"
              accessibilityLabel={own
                .map((d) =>
                  d.severity === 'error'
                    ? t('Problem: {message}', { message: d.message })
                    : t('Check: {message}', { message: d.message }),
                )
                .join(' ')}
              onPress={() => props.onPin(s.nodeId)}
              hitSlop={10}
              style={[
                styles.pin,
                { left: sx(s.box.x) + 2, top: sy(s.box.y + s.box.h) + 2 },
                { backgroundColor: error ? colours.error : colours.warn },
              ]}
            >
              <Text style={styles.pinText}>!</Text>
            </Pressable>
          );
        })}
      {dragged && <Text style={styles.readout}>{t('{n} mm', { n: drag.size })}</Text>}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1, overflow: 'hidden' },
    target: { position: 'absolute' },
    pressed: { backgroundColor: colours.accent, opacity: 0.2 },
    tag: {
      position: 'absolute',
      width: 48,
      minHeight: 24,
      borderRadius: 6,
      backgroundColor: colours.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tagText: { fontSize: 13, color: colours.ink },
    pin: {
      position: 'absolute',
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pinText: { fontSize: 15, fontWeight: '700', color: colours.page },
    readout: {
      position: 'absolute',
      top: 0,
      alignSelf: 'center',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: colours.card,
      fontSize: 15,
      color: colours.ink,
    },
  }),
}));
