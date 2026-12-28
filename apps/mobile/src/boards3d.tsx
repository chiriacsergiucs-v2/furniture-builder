// The 3D views' shared parts (ADR-326): one board as a mesh, the camera rig and the orbit gestures.
import { useThree } from '@react-three/fiber/native';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import {
  EdgesGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Path,
  PerspectiveCamera,
  Shape,
  Vector3,
  type Texture,
} from 'three';
import { cameraAt, orbitBy, zoomBy, type Board, type Orbit, type Sphere } from './scene3d';

/** The colour of a board whose material the design does not have. */
export const NO_MATERIAL = '#cccccc';
const EDGE = '#3b403c';
/** Picture coordinates for points of a board's outline, in mm along its two outline directions. */
export type BoardUv = (points: number[]) => number[];

export function geometryOf(b: Board, uv?: BoardUv) {
  const shape = new Shape();
  b.outline.forEach(([u, v], i) => (i ? shape.lineTo(u, v) : shape.moveTo(u, v)));
  for (const hole of b.holes) {
    const path = new Path();
    hole.forEach(([u, v], i) => (i ? path.lineTo(u, v) : path.moveTo(u, v)));
    shape.holes.push(path);
  }
  const solid = new ExtrudeGeometry(shape, { depth: b.depth, bevelEnabled: false });
  if (uv) {
    const at = solid.getAttribute('position');
    const points: number[] = [];
    for (let i = 0; i < at.count; i++) points.push(at.getX(i), at.getY(i));
    solid.setAttribute('uv', new Float32BufferAttribute(uv(points), 2));
  }
  solid.applyMatrix4(
    new Matrix4()
      .makeBasis(new Vector3(...b.u), new Vector3(...b.v), new Vector3(...b.w))
      .setPosition(...b.origin),
  );
  solid.computeVertexNormals();
  return { solid, edges: new EdgesGeometry(solid, 15) };
}

export function BoardMesh({
  board,
  colour,
  lit,
  picture,
  opacity = 1,
}: {
  board: Board;
  colour: string;
  /** The board's picture (ADR-048), over its colour. */
  picture?: { map: Texture; uv: BoardUv };
  opacity?: number;
  /** For the picture: a rougher, physically lit surface that casts and takes shadows. */
  lit?: boolean;
}) {
  const uv = picture?.uv;
  const { solid, edges } = useMemo(() => geometryOf(board, uv), [board, uv]);
  useEffect(
    () => () => {
      solid.dispose();
      edges.dispose();
    },
    [solid, edges],
  );
  if (lit)
    return (
      <mesh geometry={solid} castShadow receiveShadow>
        <meshStandardMaterial
          key={picture?.map.uuid ?? 'plain'}
          color={picture ? '#ffffff' : colour}
          map={picture?.map ?? null}
          roughness={0.7}
        />
      </mesh>
    );
  return (
    <>
      <mesh geometry={solid}>
        {/* Pushed back a little, so the edge lines on its faces are not cut by them. */}
        <meshLambertMaterial
          key={picture?.map.uuid ?? 'plain'}
          color={picture ? '#ffffff' : colour}
          map={picture?.map ?? null}
          transparent={opacity < 1}
          opacity={opacity}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={EDGE} />
      </lineSegments>
    </>
  );
}

/** Puts the camera where the orbit says and asks for one frame: nothing else is drawn while nothing moves. */
export function Rig({ orbit, sphere }: { orbit: Orbit; sphere: Sphere }) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const { camera, invalidate } = get();
    if (!(camera instanceof PerspectiveCamera) || !size.width || !size.height) return;
    const at = cameraAt(orbit, sphere, size.width / size.height);
    camera.position.set(...at.position);
    camera.near = at.near;
    camera.far = at.far;
    camera.lookAt(...sphere.centre);
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, size, orbit, sphere]);
  return null;
}

/** Where the fingers are: how many, their middle, and the first two's distance apart. */
export function touchesOf(e: GestureResponderEvent) {
  const list = e.nativeEvent.touches;
  const [a, b] = list;
  if (!a) return null;
  return {
    count: list.length,
    x: b ? (a.pageX + b.pageX) / 2 : a.pageX,
    y: b ? (a.pageY + b.pageY) / 2 : a.pageY,
    apart: b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
  };
}

/** One finger turns the view, two pinch it closer or farther; `tap` gets a press that did not move. */
export function orbitGestures(
  move: (change: (o: Orbit) => Orbit) => void,
  tap?: (x: number, y: number) => void,
) {
  let last: ReturnType<typeof touchesOf> = null;
  let start = { x: 0, y: 0 };
  let moved = false;
  const forget = () => {
    last = null;
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      forget();
      moved = false;
      start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
    },
    onPanResponderRelease: () => {
      forget();
      if (!moved) tap?.(start.x, start.y);
    },
    onPanResponderTerminate: forget,
    onPanResponderMove: (e, g) => {
      const from = last;
      const to = touchesOf(e);
      last = to;
      if (Math.hypot(g.dx, g.dy) >= 6 || (to && to.count > 1)) moved = true;
      // A finger added or lifted moves the middle: start again from here.
      if (!moved || !from || !to || from.count !== to.count) return;
      if (to.count === 1) move((o) => orbitBy(o, to.x - from.x, to.y - from.y));
      else if (from.apart > 0) move((o) => zoomBy(o, to.apart / from.apart));
    },
  });
}
