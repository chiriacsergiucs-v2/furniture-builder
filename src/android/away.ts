import { create } from 'zustand';

/** A line of a drawing the user measures: its two points in the drawing's units, on the drawing `key`. */
export interface Measured {
  key: string;
  points: { x: number; y: number }[];
}
/** One thing under a long press, and what choosing it does. */
export interface Under {
  label: string;
  selected: boolean;
  choose: () => void;
}

/** What the Android layer shows over the app. Screen state only. */
interface Away {
  /** A file on its way out: the user chooses where it goes. */
  outgoing: { name: string; data: Blob; resolve: (saved: boolean) => void } | null;
  /** The licence notices, a page of the app itself. */
  licences: string | null;
  /** What lies under a long press. */
  under: Under[] | null;
  /** Measuring: null = off. */
  measure: Measured | null;
  /** The value of the drag under way, shown above the finger. */
  bubble: { x: number; y: number; text: string } | null;
  /** A picture field was tapped: take a photo or choose one. */
  picture: HTMLInputElement | null;
  /** What the last step of the adjust bar did, for a screen reader. */
  said: string;
  /** A pinch or pan is under way: what lies over the drawing steps aside. */
  zooming: boolean;
}
export const useAway = create<Away>(() => ({
  outgoing: null,
  licences: null,
  under: null,
  measure: null,
  bubble: null,
  picture: null,
  said: '',
  zooming: false,
}));
