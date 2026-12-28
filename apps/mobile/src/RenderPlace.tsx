// A picture of the open piece (ADR-326, the web app's Render a picture, ADR-068): soft shadows from several suns and
// a floor, saved as a PNG on this phone. Not path-traced. The project's picture uses the same view.
import { t, tr } from '@furniture-builder/i18n';
import { Canvas, type RootState } from '@react-three/fiber/native';
import { File } from 'expo-file-system';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Object3D } from 'three';
import { buildModel } from '@furniture-builder/core/build';
import { BoardMesh, NO_MATERIAL, orbitGestures, Rig } from './boards3d';
import { Button } from './Button';
import type { PlaceProps } from './places';
import { useBoardPictures } from './room3d';
import { saveFile } from './saveFile';
import { boards, boundingSphere, FOV, HOME, orbitBy, zoomBy, type Sphere } from './scene3d';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** Where each sun stands, in radii from the piece: close together, so their shadows blend into a soft one. */
const SUNS: [number, number, number][] = [
  [1.2, 2.0, 1.6],
  [1.6, 2.0, 1.4],
  [0.8, 2.0, 1.8],
  [1.4, 2.3, 1.2],
  [1.0, 1.7, 2.0],
  [1.2, 2.3, 1.8],
];

function Sun({ at, sphere }: { at: [number, number, number]; sphere: Sphere }) {
  const { centre: c, radius: r } = sphere;
  const [target] = useState(() => new Object3D());
  return (
    <>
      <primitive object={target} position={c} />
      <directionalLight
        position={[c[0] + at[0] * r, c[1] + at[1] * r, c[2] + at[2] * r]}
        target={target}
        intensity={2.2 / SUNS.length}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-r * 2}
        shadow-camera-right={r * 2}
        shadow-camera-top={r * 2}
        shadow-camera-bottom={-r * 2}
        shadow-camera-near={r * 0.1}
        shadow-camera-far={r * 8}
        // Millimetres: keeps a board from shadowing itself.
        shadow-normalBias={3}
      />
    </>
  );
}

export default function RenderPlace({ design }: PlaceProps) {
  const model = useMemo(() => buildModel(design), [design]);
  const shown = useMemo(() => boards(model.panels, false), [model]);
  const sphere = useMemo(() => boundingSphere(shown), [shown]);
  const colours = useMemo(() => new Map(design.materials.map((m) => [m.id, m.color])), [design]);
  const pictures = useBoardPictures(model.panels, design.materials);
  return (
    <RenderView
      name={tr(design.name)}
      file={design.name}
      sphere={sphere}
      floor={Math.min(0, sphere.centre[1] - sphere.radius)}
    >
      {shown.map((b) => (
        <BoardMesh
          key={b.id}
          board={b}
          colour={colours.get(b.materialId) ?? NO_MATERIAL}
          picture={pictures.get(b.id)}
          lit
        />
      ))}
    </RenderView>
  );
}

/** The lit scene of `children` with its floor, turned by touch and saved as a PNG named after `file`. */
export function RenderView(props: {
  name: string;
  file: string;
  sphere: Sphere;
  floor: number;
  children: ReactNode;
}) {
  const { sphere, floor } = props;
  const { styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [touch] = useState(() => orbitGestures(setOrbit));
  const [status, setStatus] = useState<{ text: string }>({ text: '' });
  const [busy, setBusy] = useState(false);
  const three = useRef<RootState | null>(null);
  useAnnounce(status.text, status);

  const save = async () => {
    const state = three.current;
    if (!state || busy) return;
    setBusy(true);
    setStatus({ text: '' });
    try {
      state.gl.render(state.scene, state.camera);
      const context = state.gl.getContext() as unknown as ExpoWebGLRenderingContext;
      const shot = await GLView.takeSnapshotAsync(context, { format: 'png' });
      const file = new File(shot.localUri ?? (shot.uri as string));
      const bytes = await file.bytes();
      try {
        file.delete();
      } catch {
        // The system clears its cache itself.
      }
      const safe = props.file.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'piece';
      const name = await saveFile(`${safe}-render.png`, bytes, 'image/png');
      if (name !== null)
        setStatus({ text: name ? t('Picture saved: {name}', { name }) : t('Picture saved.') });
    } catch {
      setStatus({ text: t('The picture could not be saved.') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        <Canvas
          shadows="basic"
          frameloop="demand"
          camera={{ fov: FOV }}
          onCreated={(state) => {
            three.current = state;
          }}
        >
          <color attach="background" args={['#f1f2ef']} />
          <hemisphereLight args={['#ffffff', '#8c8f8a', 2]} />
          {SUNS.map((at, i) => (
            <Sun key={i} at={at} sphere={sphere} />
          ))}
          <Rig orbit={orbit} sphere={sphere} />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[sphere.centre[0], floor - 1, sphere.centre[2]]}
            receiveShadow
          >
            <planeGeometry args={[sphere.radius * 20, sphere.radius * 20]} />
            <meshStandardMaterial color="#e6e4de" roughness={0.9} />
          </mesh>
          {props.children}
        </Canvas>
        <View
          {...touch.panHandlers}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('3D view of {name}', { name: props.name })}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.controls}>
        <Text style={styles.note}>
          {t(
            'A picture with soft shadows, not path-traced as on the web. It is as large as this view and stays on this phone.',
          )}
        </Text>
        {!!status.text && (
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {status.text}
          </Text>
        )}
        <View style={styles.row}>
          <Button
            label="←"
            name={t('Turn view left')}
            onPress={() => setOrbit((o) => orbitBy(o, -60, 0))}
          />
          <Button
            label="→"
            name={t('Turn view right')}
            onPress={() => setOrbit((o) => orbitBy(o, 60, 0))}
          />
          <Button label="+" name={t('Zoom in')} onPress={() => setOrbit((o) => zoomBy(o, 1.25))} />
          <Button label="−" name={t('Zoom out')} onPress={() => setOrbit((o) => zoomBy(o, 0.8))} />
          <Button label={t('Save PNG')} disabled={busy} onPress={() => void save()} />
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
