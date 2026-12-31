import { create } from 'zustand';

/**
 * What the 3D view and the page tell each other (ADR-230), instead of DOM side channels: the number of connection
 * seams drawn (ADR-179) and of parts an assembly step lights (ADR-174), both null while nothing draws them, and a
 * counter the Reset view button bumps to frame the model again, and the boards hidden or shown alone in 3D (G-745).
 * Screen state only, never saved and not part of undo.
 */
export type ViewStep = 'left' | 'right' | 'up' | 'down' | 'in' | 'out';

interface ViewState {
  seams: number | null;
  lit: number | null;
  /** Bumped by `requestFit`; the 3D view frames the model again when it changes. */
  fitRequest: number;
  /** Bumped by `turnView`; the 3D view turns or zooms its camera by the step (a tap or key instead of a drag). */
  viewStep: { n: number; step: ViewStep } | null;
  turnView: (step: ViewStep) => void;
  /** The design or project the board ids below belong to. */
  boardScope: string;
  /** The board last tapped in 3D: what Hide board and Show only this board act on. */
  pickedBoard: string | null;
  hiddenBoards: readonly string[];
  /** The board chosen with the Previous/Next buttons: picked even when its piece is not selected. */
  aimedBoard: string | null;
  aimBoard: (id: string) => void;
  isolatedBoard: string | null;
  /** Forgets the boards when the 3D view shows another design or project. */
  scopeBoards: (scope: string) => void;
  pickBoard: (id: string | null) => void;
  hideBoard: (id: string) => void;
  isolateBoard: (id: string) => void;
  showAllBoards: () => void;
  setSeams: (n: number | null) => void;
  setLit: (n: number | null) => void;
  requestFit: () => void;
}

export const useViewStore = create<ViewState>((set) => ({
  seams: null,
  lit: null,
  fitRequest: 0,
  viewStep: null,
  turnView: (step) => set((s) => ({ viewStep: { n: (s.viewStep?.n ?? 0) + 1, step } })),
  boardScope: '',
  pickedBoard: null,
  hiddenBoards: [],
  aimedBoard: null,
  aimBoard: (id) => set({ pickedBoard: id, aimedBoard: id }),
  isolatedBoard: null,
  scopeBoards: (scope) =>
    set((s) =>
      s.boardScope === scope
        ? s
        : {
            boardScope: scope,
            pickedBoard: null,
            aimedBoard: null,
            hiddenBoards: [],
            isolatedBoard: null,
          },
    ),
  pickBoard: (pickedBoard) => set({ pickedBoard, aimedBoard: null }),
  hideBoard: (id) =>
    set((s) => ({
      hiddenBoards: [...s.hiddenBoards, id],
      isolatedBoard: null,
      pickedBoard: null,
    })),
  isolateBoard: (id) => set({ isolatedBoard: id }),
  showAllBoards: () => set({ hiddenBoards: [], isolatedBoard: null }),
  setSeams: (seams) => set({ seams }),
  setLit: (lit) => set({ lit }),
  requestFit: () => set((s) => ({ fitRequest: s.fitRequest + 1 })),
}));
