import { create } from 'zustand';

/**
 * The app's own confirmation and text prompts (ADR-030, user decision 2026-10-23), replacing the browser's
 * confirm() and prompt(): same look as the app, Escape cancels, Enter confirms, focus returns afterwards.
 */
export interface Ask {
  message: string;
  confirmLabel: string;
  /** The other answer's label when it is a choice, not a cancel ("Keep" / "Remove", ADR-167). */
  cancelLabel?: string;
  danger: boolean;
  /** The safe answer is the default: it takes the focus, so Enter keeps (ADR-203, G-469). */
  cancelFirst?: boolean;
  input?: string;
  /** A third answer between Cancel and the confirm button; choosing it resolves 'alt' (N501, a front on a divided space). */
  altLabel?: string;
  /** One of several answers, picked in a radio group named `name`; the confirm button resolves the picked value. */
  options?: { name: string; initial: string; items: { value: string; label: string }[] };
  resolve: (v: string | boolean | null | 'alt') => void;
}
/** The question on screen, if any (ADR-030). */
export const useAsk = create<{ ask: Ask | null }>(() => ({ ask: null }));
