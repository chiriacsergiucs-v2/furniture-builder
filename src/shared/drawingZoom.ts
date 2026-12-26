/**
 * Zoom and pan of a 2D drawing by its viewBox (ADR-322): lines stay sharp, and every tap and drag keeps its meaning,
 * because the drawings read the pointer through the SVG's own matrix. All values are in the drawing's units (mm).
 */
export interface ViewRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** How much closer than the whole drawing, and the point in the middle of the view. */
export interface Zoom {
  k: number;
  cx: number;
  cy: number;
}
export const MAX_ZOOM = 12;
/** Under this a pinch meant "the whole drawing again". */
const FIT_BELOW = 1.04;

/** The zoom kept to its limits: the middle of the view never leaves the drawing. Null = the whole drawing. */
export function limitZoom(base: ViewRect, z: Zoom | null): Zoom | null {
  if (!z || !(z.k > FIT_BELOW) || !Number.isFinite(z.cx) || !Number.isFinite(z.cy)) return null;
  const within = (v: number, from: number, size: number) =>
    Math.min(from + size, Math.max(from, v));
  return {
    k: Math.min(MAX_ZOOM, z.k),
    cx: within(z.cx, base.x, base.w),
    cy: within(z.cy, base.y, base.h),
  };
}

/** The part of the drawing shown. */
export function zoomRect(base: ViewRect, zoom: Zoom | null): ViewRect {
  const z = limitZoom(base, zoom);
  if (!z) return base;
  const w = base.w / z.k,
    h = base.h / z.k;
  return { x: z.cx - w / 2, y: z.cy - h / 2, w, h };
}

export const viewBoxOf = (r: ViewRect) => `${r.x} ${r.y} ${r.w} ${r.h}`;

/** The view as it is on screen: its size in px and the zoom it shows. */
export interface Shown {
  base: ViewRect;
  zoom: Zoom | null;
  /** The drawing's box on screen. */
  left: number;
  top: number;
  width: number;
  height: number;
}
const middle = (b: ViewRect) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** Screen px per drawing unit ("meet": the whole viewBox shows). */
const pxPerUnit = (s: Shown, k = s.zoom?.k ?? 1) =>
  Math.min(s.width / s.base.w, s.height / s.base.h) * k;

/** The drawing point at a screen point. */
export function pointAt(s: Shown, x: number, y: number) {
  const c = s.zoom ? { x: s.zoom.cx, y: s.zoom.cy } : middle(s.base);
  const u = pxPerUnit(s);
  return {
    x: c.x + (x - s.left - s.width / 2) / u,
    y: c.y + (y - s.top - s.height / 2) / u,
  };
}

/** The zoom `k` that puts the drawing point `p` at the screen point (x, y): the point under the fingers stays there. */
export function zoomTo(
  s: Shown,
  k: number,
  p: { x: number; y: number },
  x: number,
  y: number,
): Zoom | null {
  const at = Math.min(MAX_ZOOM, Math.max(1, k));
  const u = pxPerUnit(s, at);
  return limitZoom(s.base, {
    k: at,
    cx: p.x - (x - s.left - s.width / 2) / u,
    cy: p.y - (y - s.top - s.height / 2) / u,
  });
}

/** The least pan that brings `box` into view, at the zoom shown; the same zoom when it already shows. */
export function revealBox(base: ViewRect, zoom: Zoom | null, box: ViewRect): Zoom | null {
  const z = limitZoom(base, zoom);
  if (!z) return null;
  const r = zoomRect(base, z);
  const shift = (from: number, size: number, b: number, bSize: number) => {
    if (bSize >= size) return b + bSize / 2 - (from + size / 2);
    if (b < from) return b - from;
    return b + bSize > from + size ? b + bSize - (from + size) : 0;
  };
  return limitZoom(base, {
    k: z.k,
    cx: z.cx + shift(r.x, r.w, box.x, box.w),
    cy: z.cy + shift(r.y, r.h, box.y, box.h),
  });
}
