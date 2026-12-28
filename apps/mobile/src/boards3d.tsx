// The 3D views' shared parts (ADR-326): one board as a mesh, the camera rig and the orbit gestures.
import { useThree } from '@react-three/fiber/native';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import {
  EdgesGeometry,
  ExtrudeGeometry,
  Matrix4,
  Path,
  PerspectiveCamera,
  Shape,
  Vector3,
} from 'three';
import { cameraAt, orbitBy, zoomBy, type Board, type Orbit, type Sphere } from './scene3d';

/** The colour of a board whose material the design does not have. */
export const NO_MATERIAL = '#cccccc';
const EDGE = '#3b403c';
export function geometryOf(b: Board) {
  const shape = new Shape();
  b.outline.forEach(([u, v], i) => (i ? shape.lineTo(u, v) : shape.moveTo(u, v)));
  for (const hole of b.holes) {
    const path = new Path();
    hole.forEach(([u, v], i) => (i ? path.lineTo(u, v) : path.moveTo(u, v)));
    shape.holes.push(path);
  }
  const solid = new ExtrudeGeometry(shape, { depth: b.depth, bevelEnabled: false });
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
}: {
  board: Board;
  colour: string;
  /** For the picture: a rougher, physically lit surface that casts and takes shadows. */
  lit?: boolean;
}) {
  const { solid, edges } = useMemo(() => geometryOf(board), [board]);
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
        <meshStandardMaterial color={colour} roughness={0.7} />
      </mesh>
    );
  return (
    <>
      <mesh geometry={solid}>
        {/* Pushed back a little, so the edge lines on its faces are not cut by them. */}
        <meshLambertMaterial
          color={colour}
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

/** One finger turns the view, two pinch it closer or farther. */
export function orbitGestures(move: (change: (o: Orbit) => Orbit) => void) {
  let last: ReturnType<typeof touchesOf> = null;
  const forget = () => {
    last = null;
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: forget,
    onPanResponderRelease: forget,
    onPanResponderTerminate: forget,
    onPanResponderMove: (e) => {
      const from = last;
      const to = touchesOf(e);
      last = to;
      // A finger added or lifted moves the middle: start again from here.
      if (!from || !to || from.count !== to.count) return;
      if (to.count === 1) move((o) => orbitBy(o, to.x - from.x, to.y - from.y));
      else if (from.apart > 0) move((o) => zoomBy(o, to.apart / from.apart));
    },
  });
}
