// The 3D view (ADR-326): the model's panels as boards, turned and zoomed by touch. It never edits (ADR-014).
import { t, tr } from '@furniture-builder/i18n';
import { Canvas, useThree } from '@react-three/fiber/native';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import {
  EdgesGeometry,
  ExtrudeGeometry,
  Matrix4,
  Path,
  PerspectiveCamera,
  Shape,
  Vector3,
} from 'three';
import { buildModel } from '@furniture-builder/core/build';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import {
  boards,
  boundingSphere,
  cameraAt,
  FOV,
  hasShapedEdge,
  HOME,
  orbitBy,
  zoomBy,
  type Board,
  type Orbit,
  type Sphere,
} from './scene3d';
import { themed } from './theme';

/** The colour of a board whose material the design does not have. */
const NO_MATERIAL = '#cccccc';
const EDGE = '#3b403c';
/** How far one press of a turn button goes, as a finger drag in screen points. */
const STEP = 60;

function geometryOf(b: Board) {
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

function BoardMesh({ board, colour }: { board: Board; colour: string }) {
  const { solid, edges } = useMemo(() => geometryOf(board), [board]);
  useEffect(
    () => () => {
      solid.dispose();
      edges.dispose();
    },
    [solid, edges],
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
function Rig({ orbit, sphere }: { orbit: Orbit; sphere: Sphere }) {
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
function touchesOf(e: GestureResponderEvent) {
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
function gestures(move: (change: (o: Orbit) => Orbit) => void) {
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

export default function View3D(props: { design: Design; inside: boolean; onInside: () => void }) {
  const { design, inside } = props;
  const { styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [touch] = useState(() => gestures(setOrbit));
  const model = useMemo(() => buildModel(design), [design]);
  const shown = useMemo(() => boards(model.panels, inside), [model, inside]);
  // Around the whole piece, so showing the inside does not move the view.
  const sphere = useMemo(() => boundingSphere(boards(model.panels, false)), [model]);
  const colours = useMemo(() => new Map(design.materials.map((m) => [m.id, m.color])), [design]);

  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        <Canvas flat frameloop="demand" camera={{ fov: FOV }}>
          <ambientLight intensity={2} />
          <directionalLight position={[1, 2, 3]} intensity={1.4} />
          <directionalLight position={[-3, 1, -1]} intensity={0.6} />
          <Rig orbit={orbit} sphere={sphere} />
          {shown.map((b) => (
            <BoardMesh key={b.id} board={b} colour={colours.get(b.materialId) ?? NO_MATERIAL} />
          ))}
        </Canvas>
        {/* Over the canvas, so the touches are read here and not by the canvas. */}
        <View
          {...touch.panHandlers}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('3D view of {name}', { name: tr(design.name) })}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.controls}>
        {hasShapedEdge(model.panels) && (
          <Text style={styles.note}>{t('Rounded and bevelled edges are shown square.')}</Text>
        )}
        <View style={styles.row}>
          <Button
            label="←"
            name={t('Turn view left')}
            onPress={() => setOrbit((o) => orbitBy(o, -STEP, 0))}
          />
          <Button
            label="→"
            name={t('Turn view right')}
            onPress={() => setOrbit((o) => orbitBy(o, STEP, 0))}
          />
          <Button label="+" name={t('Zoom in')} onPress={() => setOrbit((o) => zoomBy(o, 1.25))} />
          <Button label="−" name={t('Zoom out')} onPress={() => setOrbit((o) => zoomBy(o, 0.8))} />
        </View>
        <View style={styles.row}>
          <Button label={t('Reset view')} onPress={() => setOrbit(HOME)} />
          <Button label={t('Show inside')} toggle on={inside} onPress={props.onInside} />
        </View>
      </View>
    </View>
  );
}

const useTheme = themed((colours) => ({
  styles: StyleSheet.create({
    fill: { flex: 1 },
    controls: { padding: 16, gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    note: { textAlign: 'center', fontSize: 14, color: colours.muted },
  }),
}));
