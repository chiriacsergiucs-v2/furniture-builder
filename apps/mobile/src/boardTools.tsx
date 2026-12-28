// ADR-326: what the two 3D views share beyond drawing: hiding and isolating boards and measuring between board corners
// (G-745). View state only: the design is never changed (ADR-014).
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { measureBetween, nearestCorner } from '@furniture-builder/core/measure3d';
import type { V3 } from '@furniture-builder/core/shape';
import type { Panel } from '@furniture-builder/core/types';
import { Button } from './Button';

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
    addCorner: (panel: Panel, at: V3) => {
      const corner = nearestCorner(panel, at);
      setPoints((p) => (p.length === 1 ? [p[0]!, corner] : [corner]));
    },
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
