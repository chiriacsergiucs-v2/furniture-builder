import { forwardRef, useMemo, useState, type CSSProperties } from 'react';
import { countRows, countSubject, stepDrops, type CountKey } from '@furniture-builder/core/counts';
import { findInProduct } from '@furniture-builder/core/design';
import { t, tr } from '@furniture-builder/i18n';
import { useDesign } from '../store/designStore';
import { Icon } from './icons';
import { selectionLabel } from './selectionLabel';
import { askConfirm } from './Confirm';
import { useTouchShell } from '../store/touchShell';
import { readLocal, writeLocal } from '../persist/localPrefs';

// Folded or open over 3D on a phone (G-058), kept on this device only (localStorage, ADR-002). Open until folded.
const FOLD_KEY = 'fb:counts3d';
// Folded until opened (ADR-314): on a phone the open card above the 3D view, with the taller Half sheet, left the view
// no room. The choice is remembered.
function storedFolded() {
  return readLocal(FOLD_KEY, (v) => v !== 'open', true);
}

// Short visible labels for the compact card over the drawing (ADR-112); accessible names keep the full words.
const SHORT: Partial<Record<CountKey, string>> = {
  vdiv: t('V. dividers'),
  hdiv: t('H. dividers'),
  sliding: t('Sliding'),
};

/**
 * Where a drawing's card goes instead of over the drawing (the Android app, G-749). Not while 3D shows: a drawing
 * kept mounted behind it must not add a second card.
 */
export const useCountsDock = () => useTouchShell((s) => (s.view === '3d' ? null : s.countsDock));

/**
 * The counts that apply to the selected space or piece, each as − N + (ADR-084). Nothing when none apply.
 * `foldable` (over 3D) adds a "Quick counts" button that folds the card to one row on a phone (G-058). `compact`
 * (over the drawing) is one short row per count with no heading (ADR-112); the 3D card has no heading either (N121).
 * Width and Depth are never in the card: they stay in the side panel and the bottom sheet (ADR-112, replacing
 * ADR-106 for the card).
 */
export const CountStepper = forwardRef<
  HTMLDivElement,
  { style?: CSSProperties; className?: string; foldable?: boolean; compact?: boolean }
>(function CountStepper({ style, className, foldable, compact }, ref) {
  const [folded, setFolded] = useState(storedFolded);
  const toggle = () => {
    const next = !folded;
    setFolded(next);
    writeLocal(FOLD_KEY, next ? 'folded' : 'open');
  };
  const product = useDesign((s) => s.design.product);
  const selectedId = useDesign((s) => s.selectedId);
  const step = useDesign((s) => s.stepCount);
  const rows = useMemo(() => {
    const id = countSubject(product, selectedId);
    return id ? countRows(product, id) : [];
  }, [product, selectedId]);
  // "−" on dividers that would drop a part holding something asks first, as the side panel does (ADR-246, ADR-249).
  const fewer = async (key: CountKey, target: string) => {
    const space = findInProduct(product, target)?.space;
    const drops = space ? stepDrops(space, key, -1) : null;
    if (
      drops &&
      !(await askConfirm(
        drops === 'last'
          ? t('Remove the last parts and what is in them?')
          : t('Remove the dividers? Only the first part keeps what is in it.'),
        { confirmLabel: t('Remove'), danger: true, cancelFirst: true },
      ))
    )
      return;
    step(key, -1);
  };
  if (!rows.length) return null;
  // Names what the card acts on, the same thing the outline is drawn round (ADR-087, G-069). Only in the editor
  // panel: the cards over the drawing and 3D show only the counts (user 2026-10-27, N121).
  const title = foldable ? '' : selectionLabel(product, selectedId);
  return (
    <div
      ref={ref}
      className={`count-stepper ${compact ? 'compact' : ''} ${foldable ? 'foldable' : ''} ${foldable && folded ? 'folded' : ''} ${className ?? ''}`}
      role="group"
      aria-label={t('Quick counts')}
      style={style}
      // Taps here must not reach the drawing or the 3D canvas underneath (they would change the selection).
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {foldable && (
        <button type="button" className="cs-fold" aria-expanded={!folded} onClick={toggle}>
          {t('Quick counts')}
          <Icon name={folded ? 'chevron-down' : 'chevron-up'} className="sm" />
        </button>
      )}
      {title && !compact && <span className="cs-title">{title}</span>}
      {rows.map((r) => (
        <div key={r.key} className="cs-row">
          <span className="cs-label">{(compact && SHORT[r.key]) || tr(r.label)}</span>
          <span className="cs-counter">
            <button
              type="button"
              aria-label={t('Fewer {what}', { what: tr(r.label).toLowerCase() })}
              disabled={r.value <= r.min}
              onClick={() => void fewer(r.key, r.target)}
            >
              −
            </button>
            <output aria-live="polite" aria-label={tr(r.label)}>
              {r.value}
            </output>
            <button
              type="button"
              aria-label={t('More {what}', { what: tr(r.label).toLowerCase() })}
              disabled={r.value >= r.max}
              onClick={() => step(r.key, 1)}
            >
              +
            </button>
          </span>
        </div>
      ))}
    </div>
  );
});

type Box = { left: number; top: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

/**
 * Where the compact card goes inside a `frameW` × `frameH` view (ADR-112): the corner that covers least of `avoid`
 * (the selected part first, then its size labels and the view's own buttons), the one farthest from the selected part
 * on a tie. All boxes are in the view's coordinates; the card never changes the view's size.
 */
export function cardCorner(
  frameW: number,
  frameH: number,
  cardW: number,
  cardH: number,
  avoid: Box[],
  gap = 6,
): { left: number; top: number } {
  const xs = [gap, Math.max(gap, frameW - cardW - gap)];
  const ys = [gap, Math.max(gap, frameH - cardH - gap)];
  const sel = avoid[0];
  const cx = sel ? sel.left + sel.width / 2 : frameW / 2;
  const cy = sel ? sel.top + sel.height / 2 : frameH / 2;
  let best = { left: xs[1], top: ys[0] },
    bestSel = Infinity,
    bestCover = Infinity,
    bestDist = -1;
  for (const top of ys)
    for (const left of xs) {
      const c = { left, top, width: cardW, height: cardH };
      // The selected part first: no amount of other boxes uncovered is worth covering it.
      const onSel = sel ? overlap(c, sel) : 0;
      const cover = avoid.slice(1).reduce((n, b) => n + overlap(c, b), 0);
      const dist = Math.hypot(left + cardW / 2 - cx, top + cardH / 2 - cy);
      const better =
        onSel < bestSel - 1 ||
        (Math.abs(onSel - bestSel) <= 1 &&
          (cover < bestCover - 1 || (Math.abs(cover - bestCover) <= 1 && dist > bestDist)));
      if (better) {
        best = { left, top };
        bestSel = onSel;
        bestCover = cover;
        bestDist = dist;
      }
    }
  return best;
}

/** `el`'s screen box relative to `frame`'s, grown by `grow` px on each side. */
export function boxIn(frame: DOMRect, el: Element | null | undefined, grow = 0): Box[] {
  if (!el) return [];
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return [];
  return [
    {
      left: r.left - frame.left - grow,
      top: r.top - frame.top - grow,
      width: r.width + 2 * grow,
      height: r.height + 2 * grow,
    },
  ];
}
