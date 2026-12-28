import { limitZoom, pointAt, viewBoxOf, zoomRect, zoomTo, type Shown, type Zoom } from '@furniture-builder/core/drawingZoom';
import { useTouchShell } from '../store/touchShell';
import { useAway } from './away';
import { baseOf, drawingAt, drawingPoint, edges, keyOf, noteDrawing, snapTo, under } from './drawing';
import { useDesign } from '../store/designStore';
import { device } from './first';

/**
 * Fingers on the 2D drawings (ADR-322). Two fingers zoom and pan; one finger pans where nothing is there to drag, or
 * anywhere in Look only; a long press lists what lies under it; everything else reaches the drawing as before. The
 * listeners sit on the document in the capture phase, so a gesture taken here never also edits: the drawing's own drag
 * is cancelled (`pointercancel`, which every drag of the app handles) and hears nothing more until all fingers are up.
 */

/** A finger that moved less has not started a drag. */
const SLOP = 8;
const LONG_PRESS_MS = 500;
/** Edges a measured point snaps to, in screen px. */
const SNAP_PX = 18;

type Finger = { x: number; y: number };
interface Gesture {
  svg: SVGSVGElement;
  target: Element;
  start: Finger;
  /** null: not decided; 'app': the drawing has it; 'done': over, waiting for the last finger to leave. */
  kind: null | 'app' | 'pan' | 'pinch' | 'done';
  /** One finger may pan here. */
  mayPan: boolean;
  /** Something under the finger moves with it: the page must not scroll instead. */
  drags: boolean;
  /** Held still long enough on something that moves: lifting the finger opens the list, moving it drags as usual. */
  armed: boolean;
  /** The drawing as it was, the point held and how far apart the fingers were, for a pan or pinch. */
  shown?: Shown;
  held?: Finger;
  apart?: number;
  zoom: Zoom | null;
  timer: number;
}
let g: Gesture | null = null;
let pointerId: number | null = null;
let quietUntil = 0;
/** Where the last finger really came down: Android moves a click onto the nearest thing that can be tapped. */
let touched: (Finger & { at: number }) | null = null;

const shownNow = (svg: SVGSVGElement): Shown => {
  const r = svg.getBoundingClientRect();
  const base = baseOf(svg);
  return {
    base,
    zoom: limitZoom(base, useTouchShell.getState().zoom[keyOf(svg)] ?? null),
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
  };
};

/** Something a finger drags: a piece on the plan, a divider, a handle. */
function dragsThere(svg: SVGSVGElement, target: Element): boolean {
  if (svg.classList.contains('selecting')) return true;
  // In the room's front view only the selected piece moves, and only one that hangs.
  const plan = keyOf(svg).startsWith('plan:');
  const el = target.closest(plan ? '[role],[tabindex]' : '[role=slider],.front-hit[aria-pressed=true]');
  if (el && el !== svg && svg.contains(el)) return true;
  return /grab|move|resize/.test(getComputedStyle(target).cursor);
}

function cancelApp(at: Gesture) {
  if (pointerId === null) return;
  at.target.dispatchEvent(
    new PointerEvent('pointercancel', {
      bubbles: true,
      pointerId,
      pointerType: 'touch',
      isPrimary: true,
    }),
  );
}

function take(at: Gesture, kind: 'pan' | 'pinch' | 'done') {
  clearTimeout(at.timer);
  if (at.kind === null || at.kind === 'app') cancelApp(at);
  at.kind = kind;
  useAway.setState({ bubble: null, zooming: kind !== 'done' });
}

function finish(at: Gesture) {
  clearTimeout(at.timer);
  if (at.shown) {
    const key = keyOf(at.svg);
    // The attribute first: when the zoom ends where it began, React has nothing to write.
    at.svg.setAttribute('viewBox', viewBoxOf(zoomRect(at.shown.base, at.zoom)));
    useTouchShell.getState().setZoom(key, at.zoom);
    at.shown = undefined;
  }
  useAway.setState({ zooming: false, bubble: null });
}

const show = (at: Gesture, z: Zoom | null) => {
  at.zoom = z;
  at.svg.setAttribute('viewBox', viewBoxOf(zoomRect(at.shown!.base, z)));
};

/** Keeps the page still, where the browser still lets it. */
const stay = (e: Event) => {
  if (e.cancelable) e.preventDefault();
};
const finger = (t: Touch): Finger => ({ x: t.clientX, y: t.clientY });
const between = (a: Finger, b: Finger) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const apart = (a: Finger, b: Finger) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));

function onTouchStart(e: TouchEvent) {
  if (e.touches.length === 1) touched = { ...finger(e.touches[0]), at: e.timeStamp };
  const svg = drawingAt(e.target);
  if (e.touches.length === 1) {
    if (g) finish(g);
    g = null;
    if (!svg) return;
    noteDrawing(svg);
    const target = e.target as Element;
    const drags = dragsThere(svg, target);
    const { look } = useTouchShell.getState();
    const shown = shownNow(svg);
    const at: Gesture = {
      svg,
      target,
      start: finger(e.touches[0]),
      kind: null,
      mayPan: look || !!useAway.getState().measure || (!!shown.zoom && !drags),
      drags,
      armed: false,
      zoom: shown.zoom,
      timer: 0,
    };
    g = at;
    const { drawingRoom, scalingPlan } = useDesign.getState();
    // While corners or a scale are tapped, a slow tap is still a tap.
    if (!useAway.getState().measure && !drawingRoom && !scalingPlan && !target.closest('[role=slider]'))
      at.timer = window.setTimeout(() => {
        if (g !== at || at.kind !== null) return;
        const list = under(svg, at.start.x, at.start.y);
        if (!list.length) return;
        device.haptic('press');
        if (at.drags && !at.mayPan) {
          at.armed = true;
          return;
        }
        take(at, 'done');
        useAway.setState({ under: list });
      }, LONG_PRESS_MS);
    return;
  }
  if (!g) return;
  if (e.touches.length === 2 && g.kind !== 'done' && g.svg.contains(e.touches[1].target as Node)) {
    stay(e);
    if (g.shown) finish(g);
    take(g, 'pinch');
    const [a, b] = [finger(e.touches[0]), finger(e.touches[1])];
    const mid = between(a, b);
    g.shown = shownNow(g.svg);
    g.zoom = g.shown.zoom;
    g.held = pointAt(g.shown, mid.x, mid.y);
    g.apart = apart(a, b);
  } else if (g.kind === 'pinch') stay(e);
}

function onTouchMove(e: TouchEvent) {
  if (!g) return;
  const a = finger(e.touches[0]);
  if (g.kind === 'pinch') {
    stay(e);
    if (e.touches.length < 2 || !g.shown) return;
    const b = finger(e.touches[1]);
    const mid = between(a, b);
    const k = ((g.shown.zoom?.k ?? 1) * apart(a, b)) / g.apart!;
    show(g, zoomTo(g.shown, k, g.held!, mid.x, mid.y));
    return;
  }
  if (g.drags && !g.mayPan) stay(e);
  if (g.kind === null && Math.hypot(a.x - g.start.x, a.y - g.start.y) > SLOP) {
    clearTimeout(g.timer);
    g.armed = false;
    if (g.mayPan) {
      take(g, 'pan');
      g.shown = shownNow(g.svg);
      g.held = pointAt(g.shown, g.start.x, g.start.y);
    } else g.kind = 'app';
  }
  if (g.kind === 'pan') {
    stay(e);
    if (g.shown?.zoom) show(g, zoomTo(g.shown, g.shown.zoom.k, g.held!, a.x, a.y));
  } else if (g.kind === 'done') stay(e);
}

function onTouchEnd(e: TouchEvent) {
  if (!g) return;
  if (g.armed && e.type === 'touchend') {
    take(g, 'done');
    useAway.setState({ under: under(g.svg, g.start.x, g.start.y) });
  }
  const taken = g.kind === 'pan' || g.kind === 'pinch' || g.kind === 'done';
  if (taken) quietUntil = e.timeStamp + 400;
  if (g.shown) finish(g);
  clearTimeout(g.timer);
  if (e.touches.length === 0) {
    g = null;
    useAway.setState({ bubble: null, zooming: false });
  } else if (taken) g.kind = 'done';
}

const swallow = (e: Event) => {
  e.stopImmediatePropagation();
  stay(e);
};

/** The numbers a drag shows sit under the finger: the same text again above it. */
let frame = 0;
let snapped = false;
function follow(svg: SVGSVGElement, x: number, y: number) {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (!g || g.kind !== 'app') return;
    const box = svg.closest('.view') ?? svg;
    const el =
      box.querySelector('.divider-readout, .drag-ghost text') ??
      box.querySelector('.plan-drag-note:not(.locked)');
    const text = el?.textContent?.trim();
    const now = !!box.querySelector('.drag-ghost.snapped');
    if (now && !snapped) device.haptic('tick');
    snapped = now;
    useAway.setState({ bubble: text ? { x, y, text } : null });
  });
}

function onPointer(e: PointerEvent) {
  // Our own pointercancel, and anything but a finger, passes.
  if (!e.isTrusted || e.pointerType !== 'touch') return;
  // A new touch: its click is its own.
  if (e.type === 'pointerdown' && e.isPrimary) quietUntil = 0;
  if (e.type === 'pointerdown' && e.isPrimary) pointerId = drawingAt(e.target) ? e.pointerId : null;
  // Measuring: a tap is a point, and nothing under it is selected.
  if (useAway.getState().measure && drawingAt(e.target)) {
    swallow(e);
    return;
  }
  if (!g) return;
  if (g.armed && e.type === 'pointerup') {
    // The list opens on this lift: the press the drawing saw is cancelled, not a tap.
    cancelApp(g);
    swallow(e);
    return;
  }
  const ours = g.kind === 'pan' || g.kind === 'pinch' || g.kind === 'done';
  if (ours) swallow(e);
  else if (e.type === 'pointerdown' && !e.isPrimary && drawingAt(e.target)) swallow(e);
  else if (e.type === 'pointermove') {
    // Until the finger has really moved, and in Look only, the drawing hears no movement: nothing starts to drag.
    if (g.mayPan || (g.kind === null && drawingAt(e.target))) swallow(e);
    else if (g.kind === 'app') follow(g.svg, e.clientX, e.clientY);
  }
}

function onClick(e: MouseEvent) {
  // The click a taken gesture leaves behind, wherever it lands: a list that just opened may lie under the finger.
  if (e.isTrusted && e.timeStamp < quietUntil) {
    swallow(e);
    return;
  }
  const svg = drawingAt(e.target);
  if (!svg) return;
  const { measure } = useAway.getState();
  if (!measure) return;
  swallow(e);
  const { x, y } = touched && e.timeStamp - touched.at < 1000 ? touched : { x: e.clientX, y: e.clientY };
  const at = drawingPoint(svg, x, y);
  const m = svg.getScreenCTM();
  if (!at || !m) return;
  const lines = edges(svg);
  const reach = SNAP_PX / Math.abs(m.a);
  const p = { x: snapTo(at.x, lines.x, reach), y: snapTo(at.y, lines.y, reach) };
  const key = keyOf(svg);
  const points = measure.key === key && measure.points.length === 1 ? [...measure.points, p] : [p];
  device.haptic('tick');
  useAway.setState({ measure: { key, points } });
}

/** Zoom the drawing by a step about its middle: the same as a pinch, by a button. */
export function zoomBy(svg: SVGSVGElement, by: number) {
  const s = shownNow(svg);
  const x = s.left + s.width / 2,
    y = s.top + s.height / 2;
  useTouchShell.getState().setZoom(keyOf(svg), zoomTo(s, (s.zoom?.k ?? 1) * by, pointAt(s, x, y), x, y));
}

/** Move the zoomed drawing by a third of what shows, for whoever does not drag. */
export function panBy(svg: SVGSVGElement, dx: number, dy: number) {
  const { base, zoom } = shownNow(svg);
  if (!zoom) return;
  const r = zoomRect(base, zoom);
  useTouchShell.getState().setZoom(
    keyOf(svg),
    limitZoom(base, { ...zoom, cx: zoom.cx + (dx * r.w) / 3, cy: zoom.cy + (dy * r.h) / 3 }),
  );
}

export function startGestures(): void {
  const o = { capture: true, passive: false };
  document.addEventListener('touchstart', onTouchStart, o);
  document.addEventListener('touchmove', onTouchMove, o);
  document.addEventListener('touchend', onTouchEnd, o);
  document.addEventListener('touchcancel', onTouchEnd, o);
  for (const type of ['pointerdown', 'pointermove', 'pointerup'] as const)
    document.addEventListener(type, onPointer, o);
  document.addEventListener('click', onClick, true);
  // A long press is ours; the WebView's text selection and image menu stay off the drawings.
  document.addEventListener('contextmenu', (e) => drawingAt(e.target) && e.preventDefault(), true);
}
