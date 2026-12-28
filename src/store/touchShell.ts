import { create } from 'zustand';
import type { ViewRect, Zoom } from '@furniture-builder/core/drawingZoom';
import { limitZoom, viewBoxOf, zoomRect } from '@furniture-builder/core/drawingZoom';

/**
 * The Android app's touch layer (ADR-322) as the screens see it. In a browser `on` stays false and nothing here
 * changes, so the web app looks and works as before. Screen state only, never part of a design.
 */
interface TouchShell {
  /** The Android app's touch layer runs. */
  on: boolean;
  /** Zoom of each drawing, by its key (`front:<design>`, `plan:<project>`, `room:<project>`); none = the whole of it. */
  zoom: Record<string, Zoom>;
  setZoom: (key: string, z: Zoom | null) => void;
  /** Look only: one finger pans, a tap still selects, and no drag moves or resizes anything. */
  look: boolean;
  setLook: (look: boolean) => void;
  /** The drawing alone, over the whole screen. */
  full: boolean;
  setFull: (full: boolean) => void;
  /** The editor's view, written by the editor, and a request for another one (after Android closed the app). */
  view: string;
  setView: (view: string) => void;
  viewAsk: { view: string; n: number } | null;
  askView: (view: string) => void;
  /** Bumped to start the 3D view again after its graphics context was lost. */
  viewer: number;
  restartViewer: () => void;
  /** Where the Android app docks the drawing's quick counts, under the drawing (G-749); null = over the drawing. */
  countsDock: HTMLElement | null;
  setCountsDock: (countsDock: HTMLElement | null) => void;
}

export const useTouchShell = create<TouchShell>((set) => ({
  on: false,
  zoom: {},
  setZoom: (key, z) =>
    set((s) => {
      if (z) return { zoom: { ...s.zoom, [key]: z } };
      if (!(key in s.zoom)) return s;
      const zoom = { ...s.zoom };
      delete zoom[key];
      return { zoom };
    }),
  look: false,
  setLook: (look) => set({ look }),
  full: false,
  setFull: (full) => set({ full }),
  view: '',
  setView: (view) => set((s) => (s.view === view ? s : { view })),
  viewAsk: null,
  askView: (view) => set((s) => ({ viewAsk: { view, n: (s.viewAsk?.n ?? 0) + 1 } })),
  viewer: 0,
  restartViewer: () => set((s) => ({ viewer: s.viewer + 1 })),
  countsDock: null,
  setCountsDock: (countsDock) => set({ countsDock }),
}));

/**
 * A drawing's viewBox with its zoom, and the attributes the touch layer finds it by. `k` is 1 in a browser, so sizes
 * divided by it (labels, handles) keep their size on screen while the drawing grows.
 */
export function useDrawingZoom(key: string) {
  const zoom = useTouchShell((s) => s.zoom[key]) ?? null;
  const on = useTouchShell((s) => s.on);
  return {
    zoom,
    k: zoom?.k ?? 1,
    view: (base: ViewRect) => ({
      viewBox: viewBoxOf(zoomRect(base, limitZoom(base, zoom))),
      ...(on ? { 'data-drawing': key, 'data-base': viewBoxOf(base) } : {}),
    }),
  };
}

/** A phone held sideways in the Android app: the sheet stands beside the drawing. */
export const SIDEWAYS = '(min-width: 761px) and (max-height: 500px)';
