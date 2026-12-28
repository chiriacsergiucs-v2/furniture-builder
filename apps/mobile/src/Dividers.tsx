// ADR-326: moving a split's dividers, by dragging on the drawing or in 10 mm steps with buttons.
import { t } from '@furniture-builder/i18n';
import { useEffect, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { draggedSize, moveDivider, steppedSize, type Divider, type Edit } from './edit';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** The side of a divider's touch target. */
const GRIP = 44;
/** Screen points a finger moves before it is a drag, as on the web; less changes nothing. */
const THRESHOLD = 4;

type GripProps = {
  divider: Divider;
  /** The handle's centre on the screen, and screen points per mm. */
  x: number;
  y: number;
  scale: number;
  onDrag: (size: number | undefined) => void;
  onDrop: (divider: Divider, size: number) => void;
};

function gripResponder() {
  let props: GripProps | undefined;
  let start: { divider: Divider; scale: number; moved: boolean } | undefined;
  const sizeAt = (dx: number, dy: number) => {
    if (!start) return undefined;
    const along = start.divider.axis === 'x' ? dx : -dy;
    start.moved ||= Math.abs(along) > THRESHOLD;
    return start.moved ? draggedSize(start.divider, along / start.scale) : undefined;
  };
  const end = () => {
    start = undefined;
    props?.onDrag(undefined);
  };
  const { panHandlers } = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      if (props) start = { divider: props.divider, scale: props.scale, moved: false };
    },
    onPanResponderMove: (_, g) => {
      const size = sizeAt(g.dx, g.dy);
      if (size !== undefined) props?.onDrag(size);
    },
    // One edit, so one undo step, per drag.
    onPanResponderRelease: (_, g) => {
      const size = sizeAt(g.dx, g.dy);
      const from = start?.divider;
      end();
      if (from && size !== undefined) props?.onDrop(from, size);
    },
    onPanResponderTerminate: end,
  });
  return {
    panHandlers,
    update: (next: GripProps) => {
      props = next;
    },
  };
}

/** The handle on a divider. Hidden from screen readers, which use `DividerButtons`. */
export function DividerGrip(props: GripProps) {
  const styles = useStyles();
  // The responder is made once, as it holds the gesture's state; it is told the latest props here.
  const [grip] = useState(gripResponder);
  useEffect(() => {
    grip.update(props);
  });
  return (
    <View
      {...grip.panHandlers}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.grip, { left: props.x - GRIP / 2, top: props.y - GRIP / 2 }]}
    >
      <View style={[styles.knob, props.divider.axis === 'x' ? styles.upright : styles.level]} />
    </View>
  );
}

/** The same moves without dragging, in the web's arrow-key steps of 10 mm. */
export function DividerButtons(props: {
  design: Design;
  dividers: Divider[];
  apply: (edit: Edit) => void;
}) {
  return props.dividers.map((d) => (
    <DividerRow
      key={`${d.splitId}-${d.index}`}
      design={props.design}
      divider={d}
      apply={props.apply}
    />
  ));
}

function DividerRow({
  design,
  divider: d,
  apply,
}: {
  design: Design;
  divider: Divider;
  apply: (edit: Edit) => void;
}) {
  const styles = useStyles();
  const [presses, setPresses] = useState(0);
  const values = { i: d.index + 1, n: d.count };
  const move = (way: 1 | -1) => {
    setPresses((n) => n + 1);
    apply(moveDivider(design, d, steppedSize(d, way)));
  };
  const across = d.axis === 'x';
  const text = across
    ? t('Vertical divider {i} of {n}: {size} mm on its left', { ...values, size: d.size })
    : t('Horizontal divider {i} of {n}: {size} mm above it', { ...values, size: d.size });
  // Not on first show: only what a press of these buttons changed.
  useAnnounce(presses ? text : '', presses);
  return (
    <View style={styles.row}>
      <Text accessibilityLiveRegion="polite" style={styles.name}>
        {text}
      </Text>
      <Button
        label={across ? '←' : '↑'}
        name={
          across
            ? t('Move vertical divider {i} of {n} left', values)
            : t('Move horizontal divider {i} of {n} up', values)
        }
        onPress={() => move(across ? -1 : 1)}
      />
      <Button
        label={across ? '→' : '↓'}
        name={
          across
            ? t('Move vertical divider {i} of {n} right', values)
            : t('Move horizontal divider {i} of {n} down', values)
        }
        onPress={() => move(across ? 1 : -1)}
      />
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    grip: {
      position: 'absolute',
      width: GRIP,
      height: GRIP,
      alignItems: 'center',
      justifyContent: 'center',
    },
    knob: {
      borderRadius: 4,
      borderWidth: 1,
      borderColor: colours.card,
      backgroundColor: colours.accent,
    },
    upright: { width: 8, height: 28 },
    level: { width: 28, height: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    name: { flex: 1, fontSize: 15, color: colours.ink },
  }),
);
