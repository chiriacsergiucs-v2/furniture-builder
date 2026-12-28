// The 3D view (ADR-326): the model's panels as boards, turned and zoomed by touch. It never edits the model's geometry
// (ADR-014); the quick counts of a tapped space are the one edit over it (ADR-085). Boards can be measured, hidden,
// isolated and pushed apart (G-745).
import { t, tr } from '@furniture-builder/i18n';
import { Canvas } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildModel } from '@furniture-builder/core/build';
import { explode } from '@furniture-builder/core/explode';
import { boxCentre } from '@furniture-builder/core/geometry';
import { drill, parentOf, selectionBox, type Selection } from '@furniture-builder/core/selectPath';
import type { Design } from '@furniture-builder/core/types';
import { BoardMesh, NO_MATERIAL, orbitGestures, Rig } from './boards3d';
import { BoardButtons, CornerButtons, measureText, useBoardView } from './boardTools';
import { Button } from './Button';
import { countStep, type Edit } from './edit';
import { latest } from './latest';
import { MeasureMarks } from './measureMarks';
import { rayAt } from './projectView';
import { QuickCounts, selectionName } from './SelectionCounts';
import { BoxLines, useBoardPictures } from './room3d';
import { boards, boundingSphere, FOV, hasShapedEdge, HOME, orbitBy, zoomBy } from './scene3d';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';
import { hitBoard } from './view3d';

/** How far one press of a turn button goes, as a finger drag in screen points. */
const STEP = 60;

export default function View3D(props: {
  design: Design;
  inside: boolean;
  onInside: () => void;
  apply: (edit: Edit) => void;
}) {
  const { design, inside } = props;
  const { colours: theme, styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [exploded, setExploded] = useState(false);
  const [sel, setSel] = useState<Selection>(undefined);
  const view = useBoardView(design.id);
  const size = useRef({ width: 0, height: 0 });
  const model = useMemo(() => buildModel(design), [design]);
  const panels = useMemo(
    () => (exploded ? explode([model.panels]) : model.panels),
    [model, exploded],
  );
  const visible = view.shown(panels);
  const shown = boards(visible, inside);
  // Around the whole piece, so showing the inside does not move the view.
  const sphere = useMemo(() => boundingSphere(boards(panels, false)), [panels]);
  const colours = useMemo(() => new Map(design.materials.map((m) => [m.id, m.color])), [design]);
  const pictures = useBoardPictures(panels, design.materials);
  const measuring = view.measuring && !exploded;
  const aimed = measuring ? view.aimed(visible) : undefined;
  // A space an edit removed is no longer selected.
  const selected =
    typeof sel === 'string' && !model.spaces.some((s) => s.nodeId === sel) ? undefined : sel;
  const box = exploded ? undefined : selectionBox(model, selected);
  const spaces = model.spaces.filter((s) => s.view !== 'side');
  const said = measuring
    ? measureText(view.points)
    : box
      ? selectionName(design.product, selected ?? null)
      : '';
  useAnnounce(said, undefined, true);

  const [tap] = useState(() => latest<(x: number, y: number) => void>());
  useEffect(() => {
    tap.set((x, y) => {
      if (!size.current.width) return;
      const hit = hitBoard(shown, rayAt(orbit, sphere, size.current, x, y));
      const panel = hit && panels.find((p) => p.id === hit.id);
      if (measuring) {
        if (hit && panel) view.addCorner(panel, hit.point);
        return;
      }
      view.pick(hit?.id);
      if (!hit || !panel) return setSel(undefined);
      const built = model.panels.find((p) => p.id === hit.id);
      const at = exploded && built ? boxCentre(built.box) : { x: hit.point[0], y: hit.point[1] };
      setSel(drill(model, Math.round(at.x), Math.round(at.y), selected));
    });
  });
  const [touch] = useState(() => orbitGestures(setOrbit, (x, y) => tap.get()?.(x, y)));
  const nextSpace = () => {
    const at = spaces.findIndex((s) => s.nodeId === selected);
    setSel(spaces[(at + 1) % spaces.length]?.nodeId);
  };

  return (
    <View style={styles.fill}>
      <View
        style={styles.view}
        onLayout={(e) => {
          size.current = e.nativeEvent.layout;
        }}
      >
        <Canvas flat frameloop="demand" camera={{ fov: FOV }}>
          <ambientLight intensity={2} />
          <directionalLight position={[1, 2, 3]} intensity={1.4} />
          <directionalLight position={[-3, 1, -1]} intensity={0.6} />
          <Rig orbit={orbit} sphere={sphere} />
          {shown.map((b) => (
            <BoardMesh
              key={b.id}
              board={b}
              colour={
                b.id === view.picked ? theme.accent : (colours.get(b.materialId) ?? NO_MATERIAL)
              }
              picture={b.id === view.picked ? undefined : pictures.get(b.id)}
            />
          ))}
          {box && <BoxLines box={box} colour={theme.accent} />}
          {measuring && (
            <MeasureMarks
              points={view.points}
              colour={theme.accent}
              aim={aimed && { point: aimed.point, colour: theme.warn }}
            />
          )}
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
      <ScrollView style={styles.panel} contentContainerStyle={styles.controls}>
        {!!said && <Text style={styles.note}>{said}</Text>}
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
          <Button
            label={t('Exploded 3D')}
            toggle
            on={exploded}
            onPress={() => {
              view.stopMeasure();
              setExploded(!exploded);
            }}
          />
          <Button
            label={t('Measure')}
            toggle
            on={measuring}
            disabled={exploded}
            onPress={view.toggleMeasure}
          />
          {measuring && view.points.length > 0 && (
            <Button label={t('Clear')} onPress={view.clearMeasure} />
          )}
          <BoardButtons view={view} />
        </View>
        {measuring && <CornerButtons view={view} panels={visible} />}
        {!exploded && !measuring && (
          <View style={styles.row}>
            <Button
              label={t('Select the whole piece')}
              on={selected === null}
              onPress={() => setSel(null)}
            />
            <Button label={t('Next space')} disabled={!spaces.length} onPress={nextSpace} />
            <Button
              label={t('Up one level')}
              disabled={selected === undefined}
              onPress={() => setSel(parentOf(model, selected))}
            />
          </View>
        )}
        {!exploded && !measuring && selected !== undefined && (
          <QuickCounts
            product={design.product}
            selected={selected}
            onStep={(key, delta) => props.apply(countStep(design, selected, key, delta))}
          />
        )}
      </ScrollView>
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1 },
    view: { flex: 1, minHeight: 200 },
    panel: { flexGrow: 0, maxHeight: '45%' },
    controls: { padding: 16, gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    note: { textAlign: 'center', fontSize: 14, color: colours.muted },
  }),
}));
