// The project's 3D view (ADR-326, ADR-093): its pieces in the room, moved and turned by a drag or by buttons. Every
// box comes from the shared model (ADR-004); every move is the shared project's (projectView.ts).
import { t, tr } from '@furniture-builder/i18n';
import { Canvas } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { latest } from './latest';
import {
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { BufferGeometry, Vector3 } from 'three';
import { buildProjectModel, type Project } from '@furniture-builder/core/project';
import type { SnapResult } from '@furniture-builder/core/snap';
import { BoardMesh, geometryOf, NO_MATERIAL, Rig, touchesOf } from './boards3d';
import { Button } from './Button';
import {
  boxBoard,
  dropItem,
  dropOf,
  itemsOf,
  nudge,
  pick,
  rayAt,
  startDrag,
  turn,
  type Change,
  type Drag,
} from './projectView';
import {
  boards,
  boundingSphere,
  FOV,
  HOME,
  orbitBy,
  zoomBy,
  type Board,
  type Orbit,
} from './scene3d';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** A finger moving less than this is a tap. */
const TAP = 6;
/** How far one press of a view button goes, as a finger drag in screen points. */
const VIEW_STEP = 60;
const HISTORY = 100;

/** What the finger can do on the view; `press` gives the drag when one starts there. */
interface Handlers {
  press: (x: number, y: number) => Drag | null;
  drag: (drag: Drag, x: number, y: number) => void;
  drop: (drag: Drag) => void;
  cancel: () => void;
  tap: (x: number, y: number) => void;
  orbit: (change: (o: Orbit) => Orbit) => void;
}

/** One finger moves a piece or turns the view, two pinch it, a tap picks. */
function projectGestures(on: () => Handlers | null) {
  let start = { x: 0, y: 0 };
  let last: ReturnType<typeof touchesOf> = null;
  let drag: Drag | null = null;
  let moved = false;
  const stop = () => {
    if (drag) on()?.cancel();
    drag = null;
  };
  const move = (e: GestureResponderEvent, dx: number, dy: number) => {
    const from = last;
    const to = touchesOf(e);
    last = to;
    if (!to) return;
    if (to.count > 1) {
      // A second finger ends the piece drag without moving anything.
      moved = true;
      stop();
      if (from && from.count === to.count && from.apart > 0)
        on()?.orbit((o) => zoomBy(o, to.apart / from.apart));
      return;
    }
    if (!moved && Math.hypot(dx, dy) < TAP) return;
    moved = true;
    if (drag) on()?.drag(drag, start.x + dx, start.y + dy);
    else if (from && from.count === 1) on()?.orbit((o) => orbitBy(o, to.x - from.x, to.y - from.y));
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
      last = touchesOf(e);
      moved = false;
      drag = on()?.press(start.x, start.y) ?? null;
    },
    onPanResponderMove: (e, g) => move(e, g.dx, g.dy),
    onPanResponderRelease: () => {
      if (!moved) on()?.tap(start.x, start.y);
      else if (drag) on()?.drop(drag);
      drag = null;
    },
    onPanResponderTerminate: stop,
  });
}

/** A board's edges alone: the outline of the picked piece and of where a drag lands. */
function Outline({ board, colour }: { board: Board; colour: string }) {
  const { solid, edges } = useMemo(() => geometryOf(board), [board]);
  useEffect(
    () => () => {
      solid.dispose();
      edges.dispose();
    },
    [solid, edges],
  );
  return (
    <lineSegments geometry={edges}>
      {/* Drawn over the boards, so the outline is seen all round. */}
      <lineBasicMaterial color={colour} depthTest={false} />
    </lineSegments>
  );
}

/** The room's walls as lines: the floor outline, the same at the ceiling, and the corners. */
function RoomLines({ room, colour }: { room: NonNullable<Project['room']>; colour: string }) {
  const geometry = useMemo(() => {
    const points = room.outline.flatMap(([x, z], i) => {
      const [nx, nz] = room.outline[(i + 1) % room.outline.length]!;
      const at = (px: number, y: number, pz: number) => new Vector3(px, y, pz);
      return [
        at(x, 0, z),
        at(nx, 0, nz),
        at(x, room.height, z),
        at(nx, room.height, nz),
        at(x, 0, z),
        at(x, room.height, z),
      ];
    });
    return new BufferGeometry().setFromPoints(points);
  }, [room]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={colour} />
    </lineSegments>
  );
}

/** A sphere round everything in the project; taken when the view opens, so a move does not shift the camera. */
function around(project: Project) {
  const built = buildProjectModel(project);
  const list = boards(built.model.panels, false).concat(
    built.models.map((m) => boxBoard(m.item.id, m.box)),
  );
  for (const [x, z] of project.room?.outline ?? [])
    list.push(boxBoard('room', { x, y: 0, z, w: 0, h: project.room!.height, d: 0 }));
  return boundingSphere(list);
}

export default function ProjectView3D(props: {
  project: Project;
  /** The project as saved, or undefined when the change was refused. */
  onChange: (next: Project) => Project | undefined;
}) {
  const { project, onChange } = props;
  const { colours, styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [home, setHome] = useState(() => ({ id: project.id, sphere: around(project) }));
  // Another project: its own framing.
  if (home.id !== project.id) setHome({ id: project.id, sphere: around(project) });
  const { sphere } = home;
  const [inside, setInside] = useState(false);
  const [moving, setMoving] = useState(false);
  const [snap, setSnap] = useState(true);
  const [step, setStep] = useState(10);
  const [picked, setPicked] = useState<string>();
  const [message, setMessage] = useState<{ text: string }>({ text: '' });
  const [ghost, setGhost] = useState<{ drop: SnapResult; kind: Drag['kind'] } | null>(null);
  // Each change made here with the project before it; only the newest can be undone.
  const [past, setPast] = useState<{ before: Project; after: Project }[]>([]);
  const size = useRef({ width: 0, height: 0 });
  const lastDrop = useRef<SnapResult | null>(null);

  const built = useMemo(() => buildProjectModel(project), [project]);
  const items = useMemo(() => itemsOf(project, built), [project, built]);
  const shown = useMemo(() => boards(built.model.panels, inside), [built, inside]);
  const colourOf = useMemo(() => new Map(built.materials.map((m) => [m.id, m.color])), [built]);
  const selected = items.find((i) => i.id === picked);
  const picture = useMemo(() => selected && boxBoard('picked', selected.box), [selected]);
  const target = useMemo(() => ghost && boxBoard('drop', ghost.drop.box), [ghost]);
  useAnnounce(message.text, message);

  const commit = (change: Change) => {
    setMessage({ text: change.reason ?? '' });
    if (change.project === project) return;
    const after = onChange(change.project);
    if (after) setPast([...past, { before: project, after }].slice(-HISTORY));
  };
  const undo = past.at(-1)?.after === project ? past.at(-1) : undefined;

  const ray = (x: number, y: number) =>
    size.current.width && size.current.height
      ? rayAt(orbit, sphere, size.current, x, y)
      : undefined;
  const clearDrag = () => {
    lastDrop.current = null;
    setGhost(null);
  };
  const turnView = (change: Parameters<typeof setOrbit>[0]) => setOrbit(change);
  const [handlers] = useState(() => latest<Handlers>());
  useEffect(() => {
    handlers.set({
      press: (x, y) => {
        lastDrop.current = null;
        const r = moving ? ray(x, y) : undefined;
        const hit = r && pick(items, r);
        // A drag that starts beside the selected piece turns the view, not a neighbour (ADR-314).
        if (!r || !hit || (selected && selected.id !== hit.item.id)) return null;
        return startDrag(hit.item, hit.at, r);
      },
      drag: (drag, x, y) => {
        const r = ray(x, y);
        const drop = r && dropOf(project, built, drag, r, snap);
        // Off the floor the drag keeps its last place.
        if (!drop) return;
        lastDrop.current = drop;
        setPicked(drag.id);
        setGhost({ drop, kind: drag.kind });
      },
      drop: (drag) => {
        if (lastDrop.current) commit(dropItem(project, drag, lastDrop.current));
        clearDrag();
      },
      cancel: clearDrag,
      tap: (x, y) => {
        const r = ray(x, y);
        setPicked(r ? pick(items, r)?.item.id : undefined);
        setMessage({ text: '' });
      },
      orbit: turnView,
    });
  });
  const [touch] = useState(() => projectGestures(handlers.get));

  const cycle = (by: 1 | -1) => {
    if (!items.length) return;
    const at = items.findIndex((i) => i.id === picked);
    const next = at < 0 ? (by > 0 ? 0 : items.length - 1) : (at + by + items.length) % items.length;
    setPicked(items[next]!.id);
    setMessage({ text: '' });
  };
  const go = (dx: number, dz: number) =>
    selected && commit(nudge(project, selected, dx * step, dz * step, step));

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
          {project.room && <RoomLines room={project.room} colour={colours.control} />}
          {shown.map((b) => (
            <BoardMesh key={b.id} board={b} colour={colourOf.get(b.materialId) ?? NO_MATERIAL} />
          ))}
          {built.models.map((m) => (
            <Outline key={m.item.id} board={boxBoard(m.item.id, m.box)} colour={colours.muted} />
          ))}
          {picture && <Outline board={picture} colour={colours.accent} />}
          {target && <Outline board={target} colour={colours.warn} />}
        </Canvas>
        {/* Over the canvas, so the touches are read here and not by the canvas. */}
        <View
          {...touch.panHandlers}
          collapsable={false}
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('3D view of {name}', { name: tr(project.name) })}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <ScrollView style={styles.panel} contentContainerStyle={styles.controls}>
        {ghost && (
          <Text style={styles.note}>
            {[ghost.drop.snap?.label, ghost.drop.hint].filter(Boolean).join(' · ')}
          </Text>
        )}
        {!!message.text && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.warn}>
            {message.text}
          </Text>
        )}
        {built.models.length > 0 && (
          <Text style={styles.note}>{t('3D models are shown as their boxes.')}</Text>
        )}
        <View style={styles.row}>
          <Button label={t('Move pieces')} toggle on={moving} onPress={() => setMoving(!moving)} />
          <Button label={t('Snap')} toggle on={snap} onPress={() => setSnap(!snap)} />
          <Button label={t('Show inside')} toggle on={inside} onPress={() => setInside(!inside)} />
        </View>
        {items.length === 0 ? (
          <Text style={styles.note}>{t('This project has no pieces yet.')}</Text>
        ) : (
          <>
            <Text accessibilityLiveRegion="polite" style={styles.note}>
              {selected
                ? t('Picked: {name}', { name: tr(selected.name) })
                : t('Nothing is picked yet.')}
            </Text>
            <View style={styles.row}>
              <Button label={t('Previous piece')} onPress={() => cycle(-1)} />
              <Button label={t('Next piece')} onPress={() => cycle(1)} />
            </View>
          </>
        )}
        {moving && selected && (
          <>
            <Text style={styles.note}>
              {t('At x {x} mm, z {z} mm', { x: selected.box.x, z: selected.box.z })}
            </Text>
            <View style={styles.row}>
              <Button label="←" name={t('Move left')} onPress={() => go(-1, 0)} />
              <Button label="→" name={t('Move right')} onPress={() => go(1, 0)} />
              <Button label="↑" name={t('Move towards the back wall')} onPress={() => go(0, -1)} />
              <Button label="↓" name={t('Move away from the back wall')} onPress={() => go(0, 1)} />
            </View>
            <View style={styles.row}>
              {[10, 100].map((n) => (
                <Button
                  key={n}
                  label={t('Step {n} mm', { n })}
                  on={step === n}
                  onPress={() => setStep(n)}
                />
              ))}
              <Button label={t('Turn ↺')} onPress={() => commit(turn(project, selected, -1))} />
              <Button label={t('Turn ↻')} onPress={() => commit(turn(project, selected, 1))} />
            </View>
          </>
        )}
        <View style={styles.row}>
          <Button
            label={t('Undo')}
            disabled={!undo}
            onPress={() => {
              if (!undo) return;
              setPast(past.slice(0, -1));
              setMessage({ text: '' });
              onChange(undo.before);
            }}
          />
          <Button
            label="⟲"
            name={t('Turn view left')}
            onPress={() => setOrbit((o) => orbitBy(o, -VIEW_STEP, 0))}
          />
          <Button
            label="⟳"
            name={t('Turn view right')}
            onPress={() => setOrbit((o) => orbitBy(o, VIEW_STEP, 0))}
          />
          <Button label="+" name={t('Zoom in')} onPress={() => setOrbit((o) => zoomBy(o, 1.25))} />
          <Button label="−" name={t('Zoom out')} onPress={() => setOrbit((o) => zoomBy(o, 0.8))} />
          <Button label={t('Reset view')} onPress={() => setOrbit(HOME)} />
        </View>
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
    warn: { textAlign: 'center', fontSize: 14, color: colours.warn },
  }),
}));
