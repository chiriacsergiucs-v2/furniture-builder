import { useAway } from './away';
import { drawingAt } from './drawing';

/**
 * A mouse reads a cut label's full text by resting on it (`title`); a finger does by holding it (ADR-322). The text
 * stays a moment after the finger leaves; the button under it does nothing that time.
 */
export function startTitles(): void {
  let timer = 0;
  let hide = 0;
  let shown = false;
  let from = { x: 0, y: 0 };
  const stop = () => {
    clearTimeout(timer);
    if (!shown) return;
    // The click of this touch comes at once or never; a later one is somebody else's.
    setTimeout(() => (shown = false), 400);
    hide = window.setTimeout(() => useAway.setState({ bubble: null }), 1500);
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' || !e.isPrimary) return;
      shown = false;
      clearTimeout(hide);
      const el = e.target instanceof Element ? e.target.closest('[title]') : null;
      const text = el?.getAttribute('title')?.trim();
      if (!text || drawingAt(e.target)) return;
      from = { x: e.clientX, y: e.clientY };
      timer = window.setTimeout(() => {
        shown = true;
        useAway.setState({ bubble: { ...from, text } });
      }, 550);
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) clearTimeout(timer);
    },
    true,
  );
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, stop, true);
  document.addEventListener(
    'click',
    (e) => {
      if (!shown) return;
      shown = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
