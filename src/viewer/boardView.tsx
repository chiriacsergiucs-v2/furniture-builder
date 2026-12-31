// Hiding and isolating boards in the 3D view (G-745): view state only, the design is never changed (ADR-014).
import { useContext, useMemo, useState } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import { boardCorners } from '@furniture-builder/core/measure3d';
import type { V3 } from '@furniture-builder/core/shape';
import { useDesign } from '../store/designStore';
import { useViewStore } from '../store/viewStore';
import { useView, ViewOverride } from '../store/useView';
import type { Panel } from '@furniture-builder/core/types';

/** Whether a board is left out of the 3D view: hidden, or another one is shown alone. */
export function useBoardHidden(panels: Panel[]): (p: Panel) => boolean {
  const hidden = useViewStore((s) => s.hiddenBoards);
  const isolated = useViewStore((s) => s.isolatedBoard);
  return useMemo(() => {
    const out = new Set(hidden);
    // A board an edit removed isolates nothing, so the view is never left empty.
    const alone = isolated !== null && panels.some((p) => p.id === isolated) ? isolated : null;
    return (p: Panel) => (alone === null ? out.has(p.id) : p.id !== alone);
  }, [hidden, isolated, panels]);
}

/** The tapped board, while it is still drawn and its piece is still selected. */
export function usePickedBoard(panels: Panel[]): Panel | undefined {
  const preview = !!useContext(ViewOverride);
  const view = useView();
  const id = useViewStore((s) => s.pickedBoard);
  const aimed = useViewStore((s) => s.aimedBoard);
  const hidden = useBoardHidden(panels);
  const space = useDesign((s) => s.selectedId);
  const item = useDesign((s) => s.selectedItemId);
  const items = useDesign((s) => s.selectedItemIds);
  const board = id === null || preview ? undefined : panels.find((p) => p.id === id);
  if (!board || hidden(board)) return undefined;
  if (board.id === aimed) return board;
  if (view.mode !== 'project') return space === undefined ? undefined : board;
  const own = board.nodeId.split(':')[0];
  return item === own || items.includes(own) ? board : undefined;
}

/**
 * Choosing a board and one of its corners with buttons, the way to measure and to hide a board without a pointer, as in
 * the phone app. `line` says what is chosen; `buttons` take the corner as a measuring point with `onUse`.
 */
export function useCornerAim(panels: Panel[], onUse: (corner: V3) => void) {
  const hidden = useBoardHidden(panels);
  const aimBoard = useViewStore((s) => s.aimBoard);
  const aimed = useViewStore((s) => s.aimedBoard);
  const [aim, setAim] = useState<{ board?: string; corner: number }>({ corner: 0 });
  const shown = panels.filter((p) => !hidden(p));
  const i = Math.max(
    0,
    shown.findIndex((p) => p.id === aim.board),
  );
  const panel = shown[i];
  if (!panel) return { line: null, buttons: null, marker: null, start: () => {} };
  const corners = boardCorners(panel);
  const n = aim.corner % corners.length;
  const point = corners[n]!;
  const [x, y, z] = point;
  const go = (board: Panel, corner: number) => {
    setAim({ board: board.id, corner });
    aimBoard(board.id);
  };
  const board = (by: number) => go(shown[(i + by + shown.length) % shown.length]!, 0);
  const corner = (by: number) => go(panel, (n + by + corners.length) % corners.length);
  const button = (label: string, onClick: () => void) => (
    <button type="button" className="btn sm outline" onClick={onClick}>
      {label}
    </button>
  );
  return {
    // The corner to draw, while the buttons' board is the chosen one (a tap chooses another).
    marker: aimed === panel.id ? point : null,
    start: () => go(shown[0]!, 0),
    line: t('Board {i} of {m}: {name}. Corner {n} of {count} at x {x}, y {y}, z {z} mm', {
      i: i + 1,
      m: shown.length,
      name: tr(panel.label),
      n: n + 1,
      count: corners.length,
      x,
      y,
      z,
    }),
    buttons: (
      <>
        {button(t('Previous board'), () => board(-1))}
        {button(t('Next board'), () => board(1))}
        {button(t('Previous corner'), () => corner(-1))}
        {button(t('Next corner'), () => corner(1))}
        {button(t('Use this corner'), () => onUse(point))}
      </>
    ),
  };
}

/** The buttons for the tapped board, and the way back, in the 3D view's tool row. */
export function BoardButtons({ panels }: { panels: Panel[] }) {
  const board = usePickedBoard(panels);
  const changed = useViewStore((s) => s.hiddenBoards.length > 0 || s.isolatedBoard !== null);
  const hideBoard = useViewStore((s) => s.hideBoard);
  const isolateBoard = useViewStore((s) => s.isolateBoard);
  const showAllBoards = useViewStore((s) => s.showAllBoards);
  return (
    <>
      {board && (
        <>
          <button type="button" className="btn sm outline" onClick={() => hideBoard(board.id)}>
            {t('Hide board')}
          </button>
          <button type="button" className="btn sm outline" onClick={() => isolateBoard(board.id)}>
            {t('Show only this board')}
          </button>
        </>
      )}
      {changed && (
        <button type="button" className="btn sm outline" onClick={showAllBoards}>
          {t('Show all boards')}
        </button>
      )}
    </>
  );
}
