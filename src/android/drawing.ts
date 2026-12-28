import { tr } from '@furniture-builder/i18n';
import { pathAt } from '@furniture-builder/core/selectPath';
import { itemsAt } from '@furniture-builder/core/selection';
import type { ViewRect } from '@furniture-builder/core/drawingZoom';
import { selectionLabel } from '../ui/selectionLabel';
import { useDesign } from '../store/designStore';
import type { Under } from './away';

/** The 2D drawings the touch layer works on, by their `data-drawing` key (`useDrawingZoom`). */
export const drawingAt = (target: EventTarget | null): SVGSVGElement | null =>
  target instanceof Element ? target.closest<SVGSVGElement>('svg[data-drawing]') : null;

export const shownDrawings = (): SVGSVGElement[] =>
  [...document.querySelectorAll<SVGSVGElement>('svg[data-drawing]')].filter(
    (s) => s.getClientRects().length > 0,
  );
/** The drawing touched last: a project shows the plan and the room's front together. */
let lastKey = '';
export const noteDrawing = (svg: SVGSVGElement): void => {
  lastKey = keyOf(svg);
};
export const shownDrawing = (): SVGSVGElement | null => {
  const all = shownDrawings();
  return all.find((s) => keyOf(s) === lastKey) ?? all[0] ?? null;
};

export const keyOf = (svg: SVGSVGElement): string => svg.dataset.drawing ?? '';

export function baseOf(svg: SVGSVGElement): ViewRect {
  const [x, y, w, h] = (svg.dataset.base ?? '').split(' ').map(Number);
  return { x, y, w, h };
}

/** A screen point in the drawing's units. */
export function drawingPoint(svg: SVGSVGElement, x: number, y: number) {
  const m = svg.getScreenCTM();
  if (!m) return null;
  const p = new DOMPoint(x, y).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

/** What lies under a point, from the outside in, so a small or covered part can be chosen from a list. */
export function under(svg: SVGSVGElement, x: number, y: number): Under[] {
  const at = drawingPoint(svg, x, y);
  if (!at) return [];
  const st = useDesign.getState();
  const [kind, , side] = keyOf(svg).split(':');
  if (kind === 'front') {
    const b = st.model.bounds;
    // Seen from the rear, left and right are swapped.
    const px = side === 'rear' ? 2 * b.x + b.w - at.x : at.x;
    if (px < b.x || px > b.x + b.w || -at.y < b.y || -at.y > b.y + b.h) return [];
    return [null, ...pathAt(st.model, px, -at.y)].map((id) => ({
      label: selectionLabel(st.design.product, id) ?? '',
      selected: st.selectedId === id,
      choose: () => useDesign.getState().select(id),
    }));
  }
  const pieces = st.projectModel?.pieces ?? [];
  const ids =
    kind === 'plan'
      ? st.project
        ? itemsAt(st.project, at.x, at.y)
        : []
      : pieces
          .filter(({ bounds: b }) => {
            return at.x > b.x && at.x < b.x + b.w && -at.y > b.y && -at.y < b.y + b.h;
          })
          .map((p) => p.item.id);
  return ids.map((id) => ({
    label: tr(st.project?.items.find((i) => i.id === id)?.design.name ?? ''),
    selected: st.selectedItemIds.includes(id),
    choose: () => useDesign.getState().selectItem(id),
  }));
}

/** The lines a measured point snaps to: the edges of what the drawing shows. */
export function edges(svg: SVGSVGElement): { x: number[]; y: number[] } {
  const st = useDesign.getState();
  const [kind, , side] = keyOf(svg).split(':');
  const x = new Set<number>(),
    y = new Set<number>();
  if (kind === 'front') {
    const b = st.model.bounds;
    for (const p of st.model.panels)
      for (const at of [p.box.x, p.box.x + p.box.w]) x.add(side === 'rear' ? 2 * b.x + b.w - at : at);
    for (const p of st.model.panels) y.add(-p.box.y).add(-(p.box.y + p.box.h));
  } else {
    for (const { bounds: b } of st.projectModel?.pieces ?? []) {
      x.add(b.x).add(b.x + b.w);
      if (kind === 'plan') y.add(b.z).add(b.z + b.d);
      else y.add(-b.y).add(-(b.y + b.h));
    }
    x.add(0);
    y.add(0);
  }
  return { x: [...x], y: [...y] };
}

/** The value moved to the nearest edge within `reach`; whole millimetres otherwise. */
export const snapTo = (v: number, lines: readonly number[], reach: number): number => {
  let best = Math.round(v),
    d = reach;
  for (const l of lines)
    if (Math.abs(l - v) <= d) {
      d = Math.abs(l - v);
      best = l;
    }
  return best;
};
