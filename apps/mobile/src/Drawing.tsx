import { t } from '@furniture-builder/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { buildModel } from '@furniture-builder/core/build';
import { findInProduct } from '@furniture-builder/core/design';
import { spaceWording } from '@furniture-builder/core/spaceNames';
import type { Design, SpaceOpening } from '@furniture-builder/core/types';
import { Button } from './Button';
import { Diagnostics } from './Diagnostics';
import { DividerButtons, DividerGrip } from './Dividers';
import { dividerAt, dividersOf, moveDivider, setSize, type Divider, type Edit } from './edit';
import { SizeFields, type Problem } from './SizeFields';
import { SpaceActions } from './SpaceActions';
import { themed } from './theme';

/** What a space is called: its kind (and count) and its size. */
function spaceLabel(design: Design, s: SpaceOpening): string {
  const space = findInProduct(design.product, s.nodeId)?.space;
  const count = space?.kind === 'shelves' || space?.kind === 'drawers' ? space.count : 0;
  const closed = space?.kind === 'empty' && !!space.infill;
  const what = spaceWording(s.kind, count, closed) || t('Divided');
  return t('{what} space, {w} by {h} mm', { what, w: s.box.w, h: s.box.h });
}

const sizeOfBox = (e: LayoutChangeEvent) => ({
  w: e.nativeEvent.layout.width,
  h: e.nativeEvent.layout.height,
});

/** The smallest side of a space's touch target. */
const TOUCH = 44;

/**
 * The front elevation: every panel of the model seen from the front, far ones first, height from the floor. A tap on a
 * space chooses it; "Show inside" leaves out the fronts so the spaces behind them are seen.
 */
export function Drawing(props: {
  design: Design;
  selected: string | undefined;
  inside: boolean;
  problem: Problem | undefined;
  canUndo: boolean;
  onSelect: (id: string) => void;
  onInside: () => void;
  onUndo: () => void;
  onClear: () => void;
  apply: (edit: Edit) => void;
}) {
  const { design, apply, problem } = props;
  const { colours, styles } = useTheme();
  const screen = useWindowDimensions();
  const wide = screen.width > screen.height || screen.width >= 700;
  const [wrap, setWrap] = useState({ w: 0, h: 0 });
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  const [keyboard, setKeyboard] = useState(false);
  const panel = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  // The size fields and their errors are last in the panel.
  useEffect(() => {
    if (!keyboard && !problem?.field) return;
    const id = setTimeout(() => panel.current?.scrollToEnd(), 100);
    return () => clearTimeout(id);
  }, [keyboard, problem]);

  const model = useMemo(() => buildModel(design), [design]);
  const b = model.bounds;
  const panels = useMemo(
    () =>
      [...model.panels]
        .filter((p) => !(props.inside && (p.role === 'door' || p.role === 'drawer-front')))
        .sort((p, q) => p.box.z - q.box.z),
    [model, props.inside],
  );
  const fronts = model.panels.some((p) => p.role === 'door' || p.role === 'drawer-front');
  const spaces = model.spaces.filter((s) => s.leaf && s.view !== 'side');
  const at = spaces.findIndex((s) => s.nodeId === props.selected);
  const chosen = spaces[at];
  const move = (by: 1 | -1) => {
    const next = spaces[(at + by + spaces.length) % spaces.length];
    if (next) props.onSelect(next.nodeId);
  };

  const dividers = useMemo(
    () => dividersOf(design, model.spaces, props.selected),
    [design, model, props.selected],
  );
  const keyOf = (d: Divider) => `${d.splitId}-${d.index}`;
  const [drag, setDrag] = useState<{ key: string; size: number }>();
  const dragged = drag && dividers.find((d) => keyOf(d) === drag.key);

  const view = { x: b.x - 20, y: -(b.y + b.h) - 20, w: b.w + 40, h: b.h + 40 };
  // Where the drawing lands inside its frame: centred, as large as fits.
  const scale = Math.min(frame.w / view.w, frame.h / view.h);
  const left = (frame.w - view.w * scale) / 2;
  const top = (frame.h - view.h * scale) / 2;
  const height = Math.min(
    (Math.max(wrap.w - 32, 0) * view.h) / view.w,
    wrap.h * (keyboard ? 0.25 : 0.5),
  );

  return (
    <View style={[styles.wrap, wide && styles.wide]} onLayout={(e) => setWrap(sizeOfBox(e))}>
      <View style={wide ? styles.beside : [styles.above, { height }]}>
        <View style={styles.wrap} onLayout={(e) => setFrame(sizeOfBox(e))}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg
              width={frame.w}
              height={frame.h}
              viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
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
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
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
                  fillOpacity={s.nodeId === props.selected ? 0.45 : 0}
                  stroke={s.nodeId === props.selected ? colours.accent : 'none'}
                  strokeWidth={4}
                  vectorEffect="non-scaling-stroke"
                  onPress={() => props.onSelect(s.nodeId)}
                />
              ))}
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
                  accessibilityLabel={spaceLabel(design, s)}
                  accessibilityState={{ selected: s.nodeId === props.selected }}
                  onPress={() => props.onSelect(s.nodeId)}
                  hitSlop={{ left: x, right: x, top: y, bottom: y }}
                  style={({ pressed }) => [
                    styles.target,
                    {
                      left: left + (s.box.x - view.x) * scale,
                      top: top + (-(s.box.y + s.box.h) - view.y) * scale,
                      width: w,
                      height: h,
                    },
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
                  x={left + (x - view.x) * scale}
                  y={top + (-y - view.y) * scale}
                  scale={scale}
                  onDrag={(size) => setDrag(size === undefined ? undefined : { key, size })}
                  onDrop={(from, size) => apply(moveDivider(design, from, size))}
                />
              );
            })}
          {dragged && <Text style={styles.readout}>{t('{n} mm', { n: drag.size })}</Text>}
        </View>
      </View>
      <ScrollView
        ref={panel}
        style={styles.wrap}
        contentContainerStyle={styles.panelRows}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.size}>
          {fronts
            ? t('With fronts: {w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })
            : `${b.w} × ${b.h} × ${b.d} mm`}
        </Text>
        <Diagnostics model={model} />
        <View style={styles.row}>
          <Button label={t('Undo')} disabled={!props.canUndo} onPress={props.onUndo} />
          <Button label={t('Show inside')} toggle on={props.inside} onPress={props.onInside} />
          {!chosen && spaces.length > 0 && (
            <Button label={t('Next space')} onPress={() => move(1)} />
          )}
        </View>
        {chosen ? (
          <>
            <View style={styles.heading}>
              <Button label="‹" name={t('Previous space')} onPress={() => move(-1)} />
              <Text accessibilityRole="header" style={styles.headingText}>
                {spaceLabel(design, chosen)}
              </Text>
              <Button label="›" name={t('Next space')} onPress={() => move(1)} />
            </View>
            <SpaceActions design={design} id={chosen.nodeId} apply={apply} />
            <DividerButtons design={design} dividers={dividers} apply={apply} />
          </>
        ) : (
          <Text style={styles.size}>{t('Tap a space on the drawing to change it')}</Text>
        )}
        {!problem?.field &&
          problem?.messages.map((message) => (
            <Text
              key={message}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.error}
            >
              {message}
            </Text>
          ))}
        <SizeFields
          design={design}
          problem={problem}
          onSet={(key, text) => apply(setSize(design, key, text))}
          onClear={props.onClear}
        />
      </ScrollView>
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    wrap: { flex: 1 },
    wide: { flexDirection: 'row' },
    beside: { flex: 1, padding: 8 },
    above: { marginHorizontal: 16 },
    target: { position: 'absolute' },
    pressed: { backgroundColor: colours.accent, opacity: 0.2 },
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
    panelRows: { padding: 16, gap: 10 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headingText: {
      flex: 1,
      textAlign: 'center',
      fontSize: 16,
      fontWeight: '700',
      color: colours.ink,
    },
    size: { textAlign: 'center', fontSize: 15, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
  }),
}));
