import { useEffect, useReducer } from 'react';
import { t } from '@furniture-builder/i18n';
import { useTouchShell } from '../store/touchShell';
import { useAway } from './away';
import { keyOf } from './drawing';

/**
 * Two taps on a drawing measure between them (ADR-322). The points snap to edges, so the result is the model's own
 * number, not the finger's. Drawn over the drawing in screen px; nothing of it is saved.
 */
export function MeasureLines() {
  const measure = useAway((s) => s.measure);
  const zooming = useAway((s) => s.zooming);
  const zoom = useTouchShell((s) => s.zoom);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const on = !!measure;
  const shownKey = measure?.key;
  useEffect(() => {
    if (!on) return;
    // The drawing has its new size a moment after the zoom or the screen changed.
    const frame = requestAnimationFrame(again);
    // Opening the sheet or the tools gives the drawing another size.
    const size = new ResizeObserver(again);
    for (const svg of document.querySelectorAll('svg[data-drawing]')) size.observe(svg);
    window.addEventListener('resize', again);
    window.addEventListener('scroll', again, true);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener('resize', again);
      window.removeEventListener('scroll', again, true);
    };
  }, [on, zoom, zooming, shownKey]);
  if (!measure) return null;
  const { points, key } = measure;
  const svg = [...document.querySelectorAll<SVGSVGElement>('svg[data-drawing]')].find(
    (s) => keyOf(s) === key,
  );
  const m = svg?.getScreenCTM();
  const seen = svg && m && !zooming ? points.map((p) => new DOMPoint(p.x, p.y).matrixTransform(m)) : [];
  const [a, b] = points;
  const dx = a && b ? Math.abs(a.x - b.x) : 0;
  const dy = a && b ? Math.abs(a.y - b.y) : 0;
  const upward = !key.startsWith('plan:');
  return (
    <>
      <svg className="android-measure" aria-hidden="true">
        {seen.length === 2 && (
          <line x1={seen[0].x} y1={seen[0].y} x2={seen[1].x} y2={seen[1].y} />
        )}
        {seen.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="7" />
        ))}
      </svg>
      <div className="android-measured" role="status">
        <span>
          {b
            ? t(upward ? 'Across {x} · Up {y} · Direct {d} mm' : 'Across {x} · Deep {y} · Direct {d} mm', {
                x: dx,
                y: dy,
                d: Math.round(Math.hypot(dx, dy)),
              })
            : a
              ? t('Tap the second point')
              : t('Tap the first point')}
        </span>
        <button
          type="button"
          className="btn sm"
          onClick={() => useAway.setState({ measure: null })}
        >
          {t('Done')}
        </button>
      </div>
    </>
  );
}
