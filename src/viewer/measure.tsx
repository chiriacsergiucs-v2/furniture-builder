// Measure mode of the 3D view (G-745): two tapped board corners and the distance between them; nothing is saved.
import { Line } from '@react-three/drei';
import { t } from '@furniture-builder/i18n';
import { measureBetween } from '@furniture-builder/core/measure3d';
import type { V3 } from '@furniture-builder/core/shape';
import { SELECT } from './panelResources';
import { S } from './pieceDrag';

const toScene = ([x, y, z]: V3): V3 => [x * S, y * S, z * S];

/** The tapped corners and the line between them, drawn over the boards and never picked; `aimed` is the buttons' corner. */
export function MeasureMarks({ points, aimed }: { points: V3[]; aimed: V3 | null }) {
  return (
    <>
      {aimed && (
        <mesh position={toScene(aimed)} raycast={() => null} renderOrder={11}>
          <sphereGeometry args={[0.022, 8, 6]} />
          <meshBasicMaterial color={SELECT} wireframe depthTest={false} transparent />
        </mesh>
      )}
      {points.map((p, i) => (
        <mesh key={i} position={toScene(p)} raycast={() => null} renderOrder={11}>
          <sphereGeometry args={[0.012, 16, 12]} />
          <meshBasicMaterial color={SELECT} depthTest={false} transparent />
        </mesh>
      ))}
      {points.length === 2 && (
        <Line
          key={points.flat().join(',')}
          points={points.map(toScene)}
          color={SELECT}
          lineWidth={2}
          depthTest={false}
          transparent
          renderOrder={11}
          raycast={() => null}
        />
      )}
    </>
  );
}

/** What to tap next, or the distance, worded as on the 2D drawings (ADR-322). */
export function MeasureNote({ points, aimed }: { points: V3[]; aimed: string | null }) {
  const [a, b] = points;
  return (
    <span className="plan-drag-note three-drag-note" role="status">
      {b
        ? t('Across {x} · Up {y} · Deep {z} · Direct {d} mm', measureBetween(a, b))
        : a
          ? t('Tap the second point')
          : t('Tap the first point')}
      {aimed && (
        <>
          <br />
          {aimed}
        </>
      )}
    </span>
  );
}
