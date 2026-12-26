import { useSyncExternalStore, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { createListeners } from '../store/deviceValue';
import { SIDEWAYS, useTouchShell } from '../store/touchShell';
import type { DrawerGroup } from '../store/drawerGroups';

/**
 * The phone editor's drawing tools (ADR-312, from the canvas editor of ADR-283 to ADR-288): size tags, divide handles,
 * picks and problem pins on the drawing ask the editor sheet to open on a block and focus a control; the drawing
 * re-frames above the half-open sheet; the output card labels the parts. The sheet itself is in `shell/EditorWork`.
 */

/** The top of the panel: everything outside the titled blocks (the title, path, pins, buttons and notes). */
export const OVERVIEW = '';

/** Scrolls the panel `body` so the block titled `key` starts at its top; the overview is the top (ADR-295). */
export function scrollToBlock(body: HTMLElement, key: string): boolean {
  if (key === OVERVIEW) {
    body.scrollTop = 0;
    return true;
  }
  const el = Array.from(body.querySelectorAll('[data-lens-key]')).find(
    (b) => b.getAttribute('data-lens-key') === key,
  );
  if (!el) return false;
  body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top;
  return true;
}

/** The sheet's height in px while half open, written to `--lens-h` on `target` so the drawing re-frames above it. */
export function useLensHeight(
  card: RefObject<HTMLElement | null>,
  target: RefObject<HTMLElement | null>,
  on: boolean,
) {
  useEffect(() => {
    const el = card.current,
      tg = target.current;
    if (!el || !tg) return;
    if (!on || typeof ResizeObserver === 'undefined') {
      tg.style.removeProperty('--lens-h');
      return;
    }
    const ro = new ResizeObserver(() =>
      tg.style.setProperty('--lens-h', `${Math.round(el.offsetHeight)}px`),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      tg.style.removeProperty('--lens-h');
    };
  }, [card, target, on]);
}

/** True on a phone (≤ 760 px), where the editor is the sheet and the drawing carries its tools (ADR-312). */
export function usePhoneEditor(): boolean {
  const phone = useMediaQuery(PHONE);
  // In the Android app a phone held sideways is still a phone (ADR-322).
  const sideways = useSideways();
  return phone || sideways;
}

/** True in the Android app on a phone held sideways: the sheet stands beside the drawing (ADR-322). */
function useSideways(): boolean {
  const on = useTouchShell((s) => s.on);
  return useMediaQuery(SIDEWAYS) && on;
}

/** A request to open the editor sheet on a block and focus one control in it (ADR-284, ADR-312). */
interface LensRequest {
  /** The block's title (`data-lens-key`), or OVERVIEW. */
  tab: string;
  /** Finds the control to focus inside the sheet's editor, once it shows. */
  focus?: (body: HTMLElement) => HTMLElement | null;
  /** Lowers a full sheet to half, so the change shows on the drawing (Android report 2026-11-22). */
  showDrawing?: boolean;
  /** The drawer group that holds the block, opened first while drawer groups are on (ADR-313). */
  group?: DrawerGroup;
}
const LENS_EVENT = 'fb:lens';

/** Asks the phone editor to open its sheet on `tab` and focus a control (ADR-284, ADR-312). */
export function openLens(req: LensRequest) {
  window.dispatchEvent(new CustomEvent<LensRequest>(LENS_EVENT, { detail: req }));
}

/** Calls `fn` for each lens request while mounted. */
export function useLensRequests(fn: (req: LensRequest) => void) {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const on = (e: Event) => ref.current((e as CustomEvent<LensRequest>).detail);
    window.addEventListener(LENS_EVENT, on);
    return () => window.removeEventListener(LENS_EVENT, on);
  }, []);
}

/** The control a visible `<label>` with this exact text names, inside `body` (MmField and its kin, ADR-284). */
export function controlByLabel(body: HTMLElement, text: string): HTMLElement | null {
  for (const l of Array.from(body.querySelectorAll('label'))) {
    if (l.textContent?.trim() !== text) continue;
    const id = l.getAttribute('for');
    const el = id ? document.getElementById(id) : l.querySelector('input, select, textarea');
    if (el) return el as HTMLElement;
  }
  return null;
}

/**
 * How far the on-screen keyboard reaches up from the bottom of the window, in px (ADR-284): the part of the window the
 * visual viewport no longer covers. 0 without a keyboard or a visual viewport.
 */
export function keyboardInset(innerHeight: number, vvHeight?: number, vvOffsetTop = 0): number {
  if (vvHeight === undefined) return 0;
  return Math.max(0, Math.round(innerHeight - vvHeight - vvOffsetTop));
}

/** Writes `--kb` (the keyboard's height) on `target` while on, so the sheet sits on the keyboard (ADR-284). */
export function useKeyboardInset(target: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const vv = window.visualViewport;
    const tg = target.current;
    if (!on || !vv || !tg) return;
    const set = () =>
      tg.style.setProperty(
        '--kb',
        `${keyboardInset(window.innerHeight, vv.height, vv.offsetTop)}px`,
      );
    set();
    vv.addEventListener('resize', set);
    vv.addEventListener('scroll', set);
    return () => {
      vv.removeEventListener('resize', set);
      vv.removeEventListener('scroll', set);
      tg.style.removeProperty('--kb');
    };
  }, [target, on]);
}

/** Whether an output lens (ADR-288) shows over the drawing: the drawing labels the parts while Parts is open. */
let outLensOn = false;
const outLens = createListeners();
export function setOutLens(on: boolean) {
  if (on === outLensOn) return;
  outLensOn = on;
  outLens.notify();
}
export function useOutLens(): boolean {
  return useSyncExternalStore(outLens.subscribe, () => outLensOn);
}
