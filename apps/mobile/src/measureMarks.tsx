// The tapped corners and the line between them, drawn over the boards (G-745).
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Vector3 } from 'three';
import type { V3 } from '@furniture-builder/core/shape';

export function MeasureMarks({ points, colour }: { points: readonly V3[]; colour: string }) {
  const geometry = useMemo(
    () => new BufferGeometry().setFromPoints(points.map((p) => new Vector3(...p))),
    [points],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      {points.map((p, i) => (
        <mesh key={i} position={p} renderOrder={11}>
          <sphereGeometry args={[12, 12, 10]} />
          <meshBasicMaterial color={colour} depthTest={false} transparent />
        </mesh>
      ))}
      {points.length === 2 && (
        <lineSegments geometry={geometry} renderOrder={11}>
          <lineBasicMaterial color={colour} depthTest={false} transparent />
        </lineSegments>
      )}
    </>
  );
}
