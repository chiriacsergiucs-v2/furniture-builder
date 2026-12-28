// The 3D view (ADR-326): the model's panels as boards, turned and zoomed by touch. It never edits (ADR-014).
import { t, tr } from '@furniture-builder/i18n';
import { Canvas } from '@react-three/fiber/native';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buildModel } from '@furniture-builder/core/build';
import type { Design } from '@furniture-builder/core/types';
import { BoardMesh, NO_MATERIAL, orbitGestures, Rig } from './boards3d';
import { Button } from './Button';
import { boards, boundingSphere, FOV, hasShapedEdge, HOME, orbitBy, zoomBy } from './scene3d';
import { themed } from './theme';

/** How far one press of a turn button goes, as a finger drag in screen points. */
const STEP = 60;

export default function View3D(props: { design: Design; inside: boolean; onInside: () => void }) {
  const { design, inside } = props;
  const { styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [touch] = useState(() => orbitGestures(setOrbit));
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
