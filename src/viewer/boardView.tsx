// Hiding and isolating boards in the 3D view (G-745): view state only, the design is never changed (ADR-014).
import { useContext, useMemo } from 'react';
import { t } from '@furniture-builder/i18n';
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
  const hidden = useBoardHidden(panels);
  const space = useDesign((s) => s.selectedId);
  const item = useDesign((s) => s.selectedItemId);
  const items = useDesign((s) => s.selectedItemIds);
  const board = id === null || preview ? undefined : panels.find((p) => p.id === id);
  if (!board || hidden(board)) return undefined;
  if (view.mode !== 'project') return space === undefined ? undefined : board;
  const own = board.nodeId.split(':')[0];
  return item === own || items.includes(own) ? board : undefined;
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
