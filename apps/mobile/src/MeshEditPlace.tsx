// The mesh editor (ADR-326, the web app's Edit meshes, ADR-309): a tool of its own over one imported model. Pick a
// node, move, turn, scale, hide, delete, recolour it or replace it with a panel, and save a new .glb. It never writes
// the stored model, a project or the chosen file.
import { t } from '@furniture-builder/i18n';
import { Canvas } from '@react-three/fiber/native';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { latest } from './latest';
import { leave, useUnsaved } from './leaveGuard';
import { PanResponder, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  Box3,
  BoxHelper,
  Mesh,
  Raycaster,
  Vector2,
  Vector3,
  PerspectiveCamera,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { decodeRow } from '@furniture-builder/core/backup';
import { isNeutral, parseEdit, type EditField } from '@furniture-builder/core/meshEdit';
import { checkGltf, MODEL_LIMITS } from '@furniture-builder/core/model3d';
import { Rig, touchesOf } from './boards3d';
import { Button } from './Button';
import { phone } from './device';
import {
  applyOps,
  colourOf,
  goneOf,
  nodesOf,
  positionOf,
  previewGlb,
  readGltf,
  writeGlb,
  type Gltf,
  type Op,
} from './glbEdit';
import { saveFile } from './saveFile';
import { cameraAt, FOV, HOME, orbitBy, zoomBy, type Orbit, type Sphere } from './scene3d';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

interface Model {
  name: string;
  gltf: Gltf;
}

const FIELDS: { field: EditField; label: () => string }[] = [
  { field: 'moveX', label: () => `${t('Move x')}, ${t('mm')}` },
  { field: 'moveY', label: () => `${t('Move y')}, ${t('mm')}` },
  { field: 'moveZ', label: () => `${t('Move z')}, ${t('mm')}` },
  { field: 'turn', label: () => `${t('Turn')}, °` },
  { field: 'scaleX', label: () => `${t('Scale x')}, ×` },
  { field: 'scaleY', label: () => `${t('Scale y')}, ×` },
  { field: 'scaleZ', label: () => `${t('Scale z')}, ×` },
];
const BLANK: Record<EditField, string> = {
  moveX: '',
  moveY: '',
  moveZ: '',
  turn: '',
  scaleX: '',
  scaleY: '',
  scaleZ: '',
};

/** The models a backup brought onto this phone. */
function storedModels(): { key: string; name: string; bytes: Uint8Array; format: string }[] {
  try {
    return phone
      .exportRows()
      .items.filter((x) => x.table === 'models')
      .flatMap((x) => {
        try {
          const row = decodeRow(x.text) as { name?: unknown; format?: unknown; bytes?: unknown };
          return row.bytes instanceof ArrayBuffer && typeof row.name === 'string'
            ? [
                {
                  key: x.key,
                  name: row.name,
                  format: row.format === 'gltf' ? 'gltf' : 'glb',
                  bytes: new Uint8Array(row.bytes),
                },
              ]
            : [];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

export default function MeshEditPlace() {
  const { styles } = useTheme();
  const [model, setModel] = useState<Model>();
  const [problem, setProblem] = useState<{ text: string }>({ text: '' });
  const [stored] = useState(storedModels);
  useAnnounce(problem.text, problem);

  const open = (file: string, name: string, bytes: Uint8Array) => {
    const check = checkGltf(file, bytes);
    if (!check.ok) return setProblem({ text: check.problem });
    try {
      setModel({ name, gltf: readGltf(bytes) });
      setProblem({ text: '' });
    } catch {
      setProblem({ text: t('{file} could not be read as a 3D model.', { file }) });
    }
  };
  const choose = async () => {
    try {
      const picked = await getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const asset = picked.assets[0]!;
      const file = new File(asset.uri);
      try {
        // Not read into memory when it is over the limit anyway.
        if (file.size > MODEL_LIMITS.bytes)
          return setProblem({
            text: t('{file} is too large for a 3D model.', { file: asset.name }),
          });
        open(asset.name, asset.name.replace(/\.(glb|gltf)$/i, ''), await file.bytes());
      } finally {
        try {
          file.delete();
        } catch {
          // The system clears its cache itself.
        }
      }
    } catch {
      setProblem({ text: t('The file could not be opened.') });
    }
  };

  if (model) return <Editor model={model} onClose={() => setModel(undefined)} />;
  return (
    <ScrollView contentContainerStyle={styles.controls}>
      <Button label={t('Choose a .glb or .gltf file')} onPress={() => void choose()} />
      {!!problem.text && (
        <Text accessibilityRole="alert" style={styles.error}>
          {problem.text}
        </Text>
      )}
      {stored.map((m) => (
        <Button
          key={m.key}
          label={m.name}
          onPress={() => open(`${m.name}.${m.format}`, m.name, m.bytes)}
        />
      ))}
    </ScrollView>
  );
}

/** A tap picks, one finger turns the view, two pinch it. */
function meshGestures(
  orbit: (change: (o: Orbit) => Orbit) => void,
  tap: (x: number, y: number) => void,
) {
  let last: ReturnType<typeof touchesOf> = null;
  let start = { x: 0, y: 0 };
  let moved = false;
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
      last = touchesOf(e);
      moved = false;
    },
    onPanResponderMove: (e, g) => {
      const from = last;
      const to = touchesOf(e);
      last = to;
      if (to && to.count > 1) moved = true;
      else if (!moved && Math.hypot(g.dx, g.dy) < 6) return;
      moved = true;
      if (!from || !to || from.count !== to.count) return;
      if (to.count === 1) orbit((o) => orbitBy(o, to.x - from.x, to.y - from.y));
      else if (from.apart > 0) orbit((o) => zoomBy(o, to.apart / from.apart));
    },
    onPanResponderRelease: () => {
      if (!moved) tap(start.x, start.y);
    },
  });
}

/** The loaded preview: the scene, the sphere to frame it and each object's node in the file. */
interface Shown {
  scene: Object3D;
  nodeOf: (o: Object3D | null) => number | undefined;
}

function sphereOf(scene: Object3D): Sphere {
  const box = new Box3().setFromObject(scene);
  if (box.isEmpty()) return { centre: [0, 0, 0], radius: 1 };
  return {
    centre: box.getCenter(new Vector3()).toArray(),
    radius: box.getSize(new Vector3()).length() / 2 || 1,
  };
}

function dispose(scene: Object3D) {
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
  });
}

function Editor({ model, onClose }: { model: Model; onClose: () => void }) {
  const { styles, colours } = useTheme();
  const { gltf } = model;
  const [ops, setOps] = useState<Op[]>([]);
  const [undone, setUndone] = useState<Op[]>([]);
  const [saved, setSaved] = useState(ops);
  const [picked, setPicked] = useState<number>();
  const [text, setText] = useState(BLANK);
  const [colour, setColour] = useState('');
  const [note, setNote] = useState<{ text: string }>({ text: '' });
  const [shown, setShown] = useState<Shown>();
  // Kept from the model as opened, so an edit does not move the camera.
  const [sphere, setSphere] = useState<Sphere>();
  const [orbit, setOrbit] = useState(HOME);
  const size = useRef({ width: 0, height: 0 });
  useAnnounce(note.text, note);

  // Every op was tried before it was added, so this does not fail.
  const made = useMemo(() => {
    const r = applyOps(gltf, ops);
    return r.ok ? r.gltf : gltf;
  }, [gltf, ops]);
  const nodes = useMemo(() => nodesOf(gltf).list, [gltf]);
  const left = useMemo(() => goneOf(gltf, ops), [gltf, ops]);
  const gone = new Set(left.deleted);
  const node = picked === undefined || gone.has(picked) ? undefined : picked;
  const nodeName = (id: number) =>
    nodes.find((n) => n.id === id)?.name || t('Node {n}', { n: id + 1 });
  const isMesh = !!nodes.find((n) => n.id === node)?.isMesh;
  const hidden = ops.reduce(
    (on, op) => (op.kind === 'hide' && op.node === node ? op.hidden : on),
    false,
  );

  useEffect(() => {
    let live = true;
    let loaded: Object3D | undefined;
    const bytes = previewGlb(made);
    new GLTFLoader()
      .parseAsync(bytes.buffer as ArrayBuffer, '')
      .then((g) => {
        loaded = g.scene;
        if (!live) return dispose(g.scene);
        g.scene.updateMatrixWorld(true);
        const nodeOf = (o: Object3D | null): number | undefined =>
          o ? (g.parser.associations.get(o)?.nodes ?? nodeOf(o.parent)) : undefined;
        setShown({ scene: g.scene, nodeOf });
        setSphere((s) => s ?? sphereOf(g.scene));
      })
      .catch(() => live && setNote({ text: t('The 3D preview could not be drawn.') }));
    return () => {
      live = false;
      if (loaded) dispose(loaded);
    };
  }, [made]);

  const marker = useMemo(() => {
    if (!shown || node === undefined) return undefined;
    let found: Object3D | undefined;
    shown.scene.traverse((o) => {
      if (!found && shown.nodeOf(o) === node) found = o;
    });
    return found && new BoxHelper(found, colours.accent);
  }, [shown, node, colours]);
  useEffect(
    () => () => {
      marker?.dispose();
    },
    [marker],
  );

  const tap = (x: number, y: number) => {
    const { width, height } = size.current;
    if (!shown || !sphere || !width || !height) return;
    const at = cameraAt(orbit, sphere, width / height);
    const camera = new PerspectiveCamera(FOV, width / height, at.near, at.far);
    camera.position.set(...at.position);
    camera.lookAt(...sphere.centre);
    camera.updateMatrixWorld();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const hit = ray.intersectObject(shown.scene, true)[0];
    const id = hit && shown.nodeOf(hit.object);
    if (id !== undefined) setPicked(id);
  };
  const [onTap] = useState(() => latest<typeof tap>());
  useLayoutEffect(() => {
    onTap.set(tap);
  });
  const [touch] = useState(() => meshGestures(setOrbit, (x, y) => onTap.get()?.(x, y)));

  const add = (op: Op) => {
    const r = applyOps(gltf, [...ops, op]);
    if (!r.ok) {
      setNote({ text: r.problem });
      return false;
    }
    setOps([...ops, op]);
    setUndone([]);
    setNote({ text: '' });
    return true;
  };
  const parsed = parseEdit({
    move: [text.moveX, text.moveY, text.moveZ],
    turn: text.turn,
    scale: [text.scaleX, text.scaleY, text.scaleZ],
  });
  const apply = () => {
    if (node === undefined || !parsed.ok) return;
    if (isNeutral(parsed.edit)) return setNote({ text: t('Nothing to apply.') });
    if (add({ kind: 'move', node, edit: parsed.edit })) setText(BLANK);
  };
  const save = async () => {
    const file = `${model.name}-edited.glb`;
    try {
      const bytes = writeGlb(made);
      const check = checkGltf(file, bytes);
      if (!check.ok)
        return setNote({
          text: t('The edited file did not pass the check: {problem}', { problem: check.problem }),
        });
      const name = await saveFile(file, bytes, 'model/gltf-binary');
      if (name === null) return;
      setSaved(ops);
      setNote({ text: name ? t('Model saved: {name}', { name }) : t('Model saved.') });
    } catch {
      setNote({ text: t('The edited model could not be saved.') });
    }
  };
  // Changes not saved, typed values too: leaving asks first.
  const dirty = (ops !== saved && ops.length > 0) || JSON.stringify(text) !== JSON.stringify(BLANK);
  useUnsaved(dirty ? t('Discard the changes to this model?') : undefined);
  const position = node === undefined ? undefined : positionOf(made, node).position;

  return (
    <View style={styles.fill}>
      <View
        style={styles.view}
        onLayout={(e) => {
          size.current = e.nativeEvent.layout;
        }}
      >
        {shown && sphere && (
          <Canvas frameloop="demand" camera={{ fov: FOV }}>
            <hemisphereLight args={['#ffffff', '#9aa09a', 2]} />
            <directionalLight position={[2, 4, 3]} intensity={1.5} />
            <Rig orbit={orbit} sphere={sphere} />
            <primitive object={shown.scene} />
            {marker && <primitive object={marker} />}
          </Canvas>
        )}
        <View
          {...touch.panHandlers}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('3D view of {name}', { name: model.name })}
          style={StyleSheet.absoluteFill}
        />
      </View>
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
        <Button label={t('Reset view')} onPress={() => setOrbit(HOME)} />
      </View>
      <ScrollView style={styles.panel} contentContainerStyle={styles.controls}>
        {!!note.text && (
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {note.text}
          </Text>
        )}
        <Text style={styles.note}>
          {t('Pictures on the model are not shown here; the saved file keeps them.')}
        </Text>
        {node === undefined ? (
          <Text style={styles.note}>{t('Nothing is picked yet.')}</Text>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.head}>
              {t('Picked: {name}', { name: nodeName(node) })}
            </Text>
            <Text style={styles.note}>
              {t('Position: {x}, {y}, {z} mm', {
                x: position![0]!,
                y: position![1]!,
                z: position![2]!,
              })}
            </Text>
            <Text style={styles.note}>
              {t(
                'What you type is added to the node as it is now; leave a field empty to keep it.',
              )}
            </Text>
            {FIELDS.map(({ field, label }) => {
              const wrong = parsed.ok
                ? undefined
                : parsed.problems.find((p) => p.field === field)?.text;
              return (
                <View key={field} style={styles.field}>
                  <Text style={styles.label}>{label()}</Text>
                  <TextInput
                    accessibilityLabel={label()}
                    keyboardType="numbers-and-punctuation"
                    value={text[field]}
                    onChangeText={(v) => setText({ ...text, [field]: v })}
                    onSubmitEditing={apply}
                    style={styles.input}
                  />
                  {!!wrong && (
                    <Text accessibilityRole="alert" style={styles.error}>
                      {wrong}
                    </Text>
                  )}
                </View>
              );
            })}
            <View style={styles.row}>
              <Button label={t('Apply')} disabled={!parsed.ok} onPress={apply} />
              <Button
                label={hidden ? t('Show node') : t('Hide node')}
                onPress={() => add({ kind: 'hide', node, hidden: !hidden })}
              />
              <Button label={t('Delete node')} onPress={() => add({ kind: 'delete', node })} />
              {isMesh && (
                <Button
                  label={t('Replace with panel')}
                  onPress={() => add({ kind: 'panel', node })}
                />
              )}
            </View>
            {isMesh && (
              <View style={styles.field}>
                <Text style={styles.label}>{`${t('Base colour')} (${colourOf(made, node)})`}</Text>
                <TextInput
                  accessibilityLabel={t('Base colour')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="#rrggbb"
                  placeholderTextColor={colours.muted}
                  value={colour}
                  onChangeText={setColour}
                  style={styles.input}
                />
                <Button
                  label={t('Apply colour')}
                  onPress={() => {
                    if (add({ kind: 'colour', node, hex: colour })) setColour('');
                  }}
                />
              </View>
            )}
          </>
        )}
        <View style={styles.row}>
          <Button
            label={t('Undo')}
            disabled={!ops.length}
            onPress={() => {
              setUndone([...undone, ops.at(-1)!]);
              setOps(ops.slice(0, -1));
            }}
          />
          <Button
            label={t('Redo')}
            disabled={!undone.length}
            onPress={() => {
              setOps([...ops, undone.at(-1)!]);
              setUndone(undone.slice(0, -1));
            }}
          />
          <Button
            label={t('Reset all')}
            disabled={!ops.length && !undone.length}
            onPress={() => {
              setOps([]);
              setUndone([]);
              setText(BLANK);
            }}
          />
        </View>
        <Text accessibilityRole="header" style={styles.head}>
          {t('Nodes of the model')}
        </Text>
        {nodes.length === 0 && (
          <Text style={styles.note}>{t('This model has no nodes to edit.')}</Text>
        )}
        {nodes
          .filter((n) => !gone.has(n.id))
          .map((n) => (
            <View key={n.id} style={{ paddingLeft: n.depth * 12 }}>
              <Button
                label={
                  left.hidden.includes(n.id) ? `${nodeName(n.id)} ${t('(hidden)')}` : nodeName(n.id)
                }
                on={n.id === node}
                onPress={() => setPicked(n.id)}
              />
            </View>
          ))}
        <Text style={styles.note}>
          {t(
            'A hidden or deleted node draws nothing in the new file; its data stays inside it. The stored model and the original file are not changed.',
          )}
        </Text>
        <View style={styles.row}>
          <Button label={t('Save edited .glb')} onPress={() => void save()} />
          <Button label={t('Close')} onPress={() => leave(onClose)} />
        </View>
      </ScrollView>
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1 },
    view: { height: '40%' },
    panel: { flex: 1 },
    controls: { padding: 16, gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    note: { textAlign: 'center', fontSize: 14, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    head: { fontSize: 18, fontWeight: '700', color: colours.ink },
    field: { gap: 4 },
    label: { fontSize: 14, color: colours.ink },
    input: {
      minHeight: 48,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: colours.control,
      borderRadius: 10,
      color: colours.ink,
      backgroundColor: colours.card,
      fontSize: 16,
    },
  }),
}));
