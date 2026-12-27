import { useLayoutEffect, useState, type RefObject } from 'react';

/** The smallest on-screen size of a plan label, in CSS pixels (G-700, mobile review F4: labels read 3 px on a phone). */
export const LABEL_FLOOR_PX = 11;

/**
 * The plan label size, in drawing units (mm), that renders at least `floorPx` CSS pixels tall: an SVG drawn with the
 * default `xMidYMid meet` scales by the smaller of its two axis ratios. Zero while the drawing is not measured yet
 * (jsdom, hidden), so labels keep their own size then.
 */
export function labelFloorMm(
  svgW: number,
  svgH: number,
  viewW: number,
  viewH: number,
  floorPx: number = LABEL_FLOOR_PX,
): number {
  if (!(svgW > 0 && svgH > 0 && viewW > 0 && viewH > 0)) return 0;
  const pxPerMm = Math.min(svgW / viewW, svgH / viewH);
  return floorPx / pxPerMm;
}

/** Average glyph width of the app font as a share of its size: an estimate, used only to drop labels that cannot fit. */
const GLYPH = 0.55;

/**
 * Whether a label raised to the floor still fits across its piece (user pick 2026-12-09 for G-700: "Floor + hide
 * overflow"). A label left at its own size always shows, as before; a raised one that would spill past the piece is not
 * drawn, and the piece keeps its name in its accessible label and the Pieces list.
 */
export function showsLabel(text: string, sizeMm: number, ownMm: number, widthMm: number): boolean {
  if (sizeMm <= ownMm) return true;
  return text.length * sizeMm * GLYPH <= widthMm;
}

/**
 * How far the front view's depth tag moves right of the piece's right edge, in drawing units (A24-014): zero while it
 * fits beside the overall width tag. The depth tag ends at the piece's right edge and the width tag sits at its
 * middle; each is at least one touch target (`hit`) wide. It slides sideways, not one row down: a second row took
 * 44 px off a phone's drawing height and left the spaces too small to tap (G-751).
 */
export function depthSlide(
  widthMm: number,
  widthLabel: string,
  fontSize: number,
  depthLabel: string,
  depthSize: number,
  hit: number,
): number {
  const pill = (text: string, size: number) => text.length * size * 0.62 + size;
  const w = pill(widthLabel, fontSize);
  const d = pill(depthLabel, depthSize);
  const widthEnd = widthMm / 2 + Math.max(w, hit) / 2;
  const depthStart = widthMm - d / 2 - Math.max(d, hit) / 2;
  return Math.max(0, widthEnd - depthStart);
}

/** The drawn size of an SVG in CSS pixels, followed through resizes; zero while it is not measured. */
export function useSvgPx(ref: RefObject<SVGSVGElement | null>): { w: number; h: number } {
  const [px, setPx] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const svg = ref.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const put = () => {
      const r = svg.getBoundingClientRect();
      setPx((o) => (o.w === r.width && o.h === r.height ? o : { w: r.width, h: r.height }));
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(svg);
    return () => ro.disconnect();
  }, [ref]);
  return px;
}
