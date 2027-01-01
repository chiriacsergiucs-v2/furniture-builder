// ADR-326: what the two 3D views share beyond drawing: hiding and isolating boards and measuring between board corners
// (G-745). View state only: the design is never changed (ADR-014).
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { boardCorners, measureBetween, nearestCorner } from '@furniture-builder/core/measure3d';
import type { V3 } from '@furniture-builder/core/shape';
import type { Panel } from '@furniture-builder/core/types';
import { Button } from './Button';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export function useBoardView(scope: string) {
  const [view, setView] = useState<{
    scope: string;
    hidden: string[];
    isolated?: string;
    picked?: string;
  }>({ scope, hidden: [] });
  // Another design or project starts with every board shown.
  if (view.scope !== scope) setView({ scope, hidden: [] });
  const [measuring, setMeasuring] = useState(false);
  const [points, setPoints] = useState<V3[]>([]);
  // The board and corner the buttons point at, the way to measure without tapping a corner.
  const [aim, setAim] = useState<{ board?: string; corner: number }>({ corner: 0 });
  const addPoint = (corner: V3) => setPoints((p) => (p.length === 1 ? [p[0]!, corner] : [corner]));
  return {
    picked: view.picked,
    pick: (picked: string | undefined) => setView((v) => ({ ...v, picked })),
    /** The boards left to draw. A board an edit removed isolates nothing. */
    shown: (panels: readonly Panel[]) => {
      const alone = panels.some((p) => p.id === view.isolated) ? view.isolated : undefined;
      return panels.filter((p) => (alone ? p.id === alone : !view.hidden.includes(p.id)));
    },
    changed: view.hidden.length > 0 || view.isolated !== undefined,
    hide: () =>
      setView((v) => ({
        ...v,
        hidden: v.picked ? [...v.hidden, v.picked] : v.hidden,
        picked: undefined,
      })),
    isolate: () => setView((v) => ({ ...v, isolated: v.picked })),
    showAll: () => setView((v) => ({ scope: v.scope, hidden: [], picked: v.picked })),
    measuring,
    points,
    toggleMeasure: () => {
      setMeasuring(!measuring);
      setPoints([]);
    },
    clearMeasure: () => setPoints([]),
    stopMeasure: () => {
      setMeasuring(false);
      setPoints([]);
    },
    /** A tap on a board while measuring: the corner nearest to it, the first or the second of two. */
    addCorner: (panel: Panel, at: V3) => addPoint(nearestCorner(panel, at)),
    addPoint,
    /** The corner pointed at among `panels`; none when there is no board. */
    aimed: (panels: readonly Panel[]) => {
      const at = Math.max(
        0,
        panels.findIndex((p) => p.id === aim.board),
      );
      const panel = panels[at];
      if (!panel) return undefined;
      const corners = boardCorners(panel);
      const corner = aim.corner % corners.length;
      return { panel, at, boards: panels.length, corners, corner, point: corners[corner]! };
    },
    aim: (board: string, corner: number) => setAim({ board, corner }),
  };
}

export type BoardView = ReturnType<typeof useBoardView>;

/** What to tap next, or the distance, worded as on the web (ADR-322). */
export function measureText(points: readonly V3[]): string {
  const [a, b] = points;
  return b
    ? t('Across {x} · Up {y} · Deep {z} · Direct {d} mm', measureBetween(a!, b))
    : a
      ? t('Tap the second point')
      : t('Tap the first point');
}

/** The buttons for the picked board, and the way back. */
export function BoardButtons({ view }: { view: BoardView }) {
  return (
    <>
      {view.picked && (
        <>
          <Button label={t('Hide board')} onPress={view.hide} />
          <Button label={t('Show only this board')} onPress={view.isolate} />
        </>
      )}
      {view.changed && <Button label={t('Show all boards')} onPress={view.showAll} />}
    </>
  );
}

/** Choose a board and one of its corners with buttons, and take it as a measuring point. */
export function CornerButtons({ view, panels }: { view: BoardView; panels: readonly Panel[] }) {
  const { styles } = useStyles();
  const at = view.aimed(panels);
  const said = at
    ? t('Board {i} of {m}: {name}. Corner {n} of {count} at x {x}, y {y}, z {z} mm', {
        i: at.at + 1,
        m: at.boards,
        name: tr(at.panel.label),
        n: at.corner + 1,
        count: at.corners.length,
        x: at.point[0],
        y: at.point[1],
        z: at.point[2],
      })
    : '';
  useAnnounce(said);
  if (!at) return null;
  const board = (by: number) => view.aim(panels[(at.at + by + at.boards) % at.boards]!.id, 0);
  const corner = (by: number) =>
    view.aim(at.panel.id, (at.corner + by + at.corners.length) % at.corners.length);
  return (
    <>
      <Text accessibilityLiveRegion="polite" style={styles.note}>
        {said}
      </Text>
      <View style={styles.row}>
        <Button label={t('Previous board')} onPress={() => board(-1)} />
        <Button label={t('Next board')} onPress={() => board(1)} />
        <Button label={t('Previous corner')} onPress={() => corner(-1)} />
        <Button label={t('Next corner')} onPress={() => corner(1)} />
        <Button label={t('Use this corner')} onPress={() => view.addPoint(at.point)} />
      </View>
    </>
  );
}

const useStyles = themed((colours) => ({
  styles: StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    note: { textAlign: 'center', fontSize: 14, color: colours.muted },
  }),
}));
