// The project's 3D view (ADR-326, ADR-093): its pieces in the room with the walls' backgrounds and the imported models.
// Pieces are moved, turned and hung higher; walls moved (ADR-308); a wall picture adjusted (ADR-146); a space selected
// for its quick counts (ADR-085); boards measured, hidden or pushed apart (G-745). Every drag has buttons, every box
// comes from the shared model (ADR-004) and every change is the shared project's.
import { t, tr } from '@furniture-builder/i18n';
import { Canvas } from '@react-three/fiber/native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { BufferGeometry, Vector3 } from 'three';
import { buildModel } from '@furniture-builder/core/build';
import { floorPoint } from '@furniture-builder/core/drag3d';
import { explode } from '@furniture-builder/core/explode';
import { dragHeight, heightDraggable, heightLabel } from '@furniture-builder/core/height';
import { MOVE_TO_ACTIONS, moveToOptions } from '@furniture-builder/core/moveTo';
import { buildProjectModel, type Project } from '@furniture-builder/core/project';
import { pieceBoxToRoom, roomToPiece } from '@furniture-builder/core/projectPlace';
import { wallFinish, wallLength, type Room, type WallRect } from '@furniture-builder/core/room';
import { moveWall } from '@furniture-builder/core/roomEdit';
import { drill, parentOf, selectionBox, type Selection } from '@furniture-builder/core/selectPath';
import { setRooms } from '@furniture-builder/core/setRoom';
import type { SnapResult } from '@furniture-builder/core/snap';
import type { Panel } from '@furniture-builder/core/types';
import {
  dragPicture,
  pictureRect,
  wallPlanePoint,
  rectLabel,
} from '@furniture-builder/core/wallPicture';
import { BoardMesh, geometryOf, NO_MATERIAL, Rig, touchesOf } from './boards3d';
import { BoardButtons, CornerButtons, measureText, useBoardView } from './boardTools';
import { Button } from './Button';
import { phone } from './device';
import { latest } from './latest';
import { MeasureMarks } from './measureMarks';
import { wallDrop } from './planDrag';
import { commit, editRoom, hangPiece, sendPiece, type Change as Edit } from './projectEdit';
import { countPiece, setWallFinish } from './projectMedia';
import { moveToLabel } from './moveLabels';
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
} from './projectView';
import { QuickCounts, selectionName } from './SelectionCounts';
import { ModelMesh, RoomShell, useBoardPictures, Volume } from './room3d';
import {
  boards,
  boundingSphere,
  FOV,
  HOME,
  orbitBy,
  zoomBy,
  type Board,
  type Orbit,
  type Sphere,
} from './scene3d';
import { themed } from './theme';
import { useAnnounce, useAnnounceChange } from './useAnnounce';
import { coreRay, handleAt, heightAt, hitBoard, wallAt } from './view3d';

/** A finger moving less than this is a tap. */
const TAP = 6;
/** How far one press of a view button goes, as a finger drag in screen points. */
const VIEW_STEP = 60;
const HISTORY = 100;
const ZONE = { none: '#3f8f5a', warning: '#d99a00', error: '#b3261e' };
const SOLID_KEY = 'solid-walls';

/** A drag of something in the view; `drop` commits it, a second finger forgets it. */
interface Grab {
  move: (x: number, y: number) => void;
  drop: () => void;
}

/** What the finger can do on the view; `press` gives the grab when one starts there. */
interface Handlers {
  press: (x: number, y: number) => Grab | null;
  cancel: () => void;
  tap: (x: number, y: number) => void;
}

/** One finger drags what it grabbed or turns the view, two pinch it, a tap picks. */
function projectGestures(on: () => Handlers | null, orbit: (change: (o: Orbit) => Orbit) => void) {
  let start = { x: 0, y: 0 };
  let last: ReturnType<typeof touchesOf> = null;
  let grab: Grab | null = null;
  let moved = false;
  const stop = () => {
    if (grab) on()?.cancel();
    grab = null;
  };
  const move = (e: GestureResponderEvent, dx: number, dy: number) => {
    const from = last;
    const to = touchesOf(e);
    last = to;
    if (!to) return;
    if (to.count > 1) {
      // A second finger ends the drag without changing anything.
      moved = true;
      stop();
      if (from && from.count === to.count && from.apart > 0)
        orbit((o) => zoomBy(o, to.apart / from.apart));
      return;
    }
    if (!moved && Math.hypot(dx, dy) < TAP) return;
    moved = true;
    if (grab) grab.move(start.x + dx, start.y + dy);
    else if (from && from.count === 1) orbit((o) => orbitBy(o, to.x - from.x, to.y - from.y));
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      start = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
      last = touchesOf(e);
      moved = false;
      grab = on()?.press(start.x, start.y) ?? null;
    },
    onPanResponderMove: (e, g) => move(e, g.dx, g.dy),
    onPanResponderRelease: () => {
      if (!moved) on()?.tap(start.x, start.y);
      else grab?.drop();
      grab = null;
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
function RoomLines({ room, colour }: { room: Room; colour: string }) {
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

/** The panels pushed apart, each piece (and run part) as one group. */
function exploded(panels: readonly Panel[]): Panel[] {
  const groups = new Map<string, Panel[]>();
  for (const p of panels) {
    const key = p.id.split(':')[0]!;
    const list = groups.get(key);
    if (list) list.push(p);
    else groups.set(key, [p]);
  }
  return explode([...groups.values()]);
}

type Tool = 'look' | 'move' | 'walls' | 'picture';

export default function ProjectView3D(props: {
  project: Project;
  /** False when the change was refused; the editor says why and keeps the history. */
  change: (c: Edit) => boolean;
}) {
  const { project } = props;
  const { colours, styles } = useTheme();
  const [orbit, setOrbit] = useState(HOME);
  const [home, setHome] = useState(() => ({ id: project.id, sphere: around(project) }));
  // Another project: its own framing.
  if (home.id !== project.id) setHome({ id: project.id, sphere: around(project) });
  const [inside, setInside] = useState(false);
  const [tool, setTool] = useState<Tool>('look');
  const [snap, setSnap] = useState(true);
  const [apart, setApart] = useState(false);
  const [zones, setZones] = useState(false);
  const [solid, setSolid] = useState(() => phone.setting(SOLID_KEY) === 'yes');
  const [lifting, setLifting] = useState(false);
  const [step, setStep] = useState(10);
  const [picked, setPicked] = useState<string>();
  const [space, setSpace] = useState<Selection>(undefined);
  const [wall, setWall] = useState<number>();
  const [message, setMessage] = useState<{ text: string }>({ text: '' });
  const [ghost, setGhost] = useState<{ drop: SnapResult; kind: 'piece' | 'model' } | null>(null);
  const [live, setLive] = useState<{ wall: number; rect: WallRect }>();
  const [wallGhost, setWallGhost] = useState<Room>();
  const [lift, setLift] = useState<number>();
  const view = useBoardView(project.id);
  // Each change made here with the project before it; only the newest can be undone.
  const [past, setPast] = useState<{ before: Project; after: Project }[]>([]);
  const size = useRef({ width: 0, height: 0 });

  const built = useMemo(() => buildProjectModel(project), [project]);
  const items = useMemo(() => itemsOf(project, built), [project, built]);
  const panels = useMemo(
    () => (apart ? exploded(built.model.panels) : built.model.panels),
    [built, apart],
  );
  const visible = view.shown(panels);
  const shown = boards(visible, inside);
  const sphere: Sphere = useMemo(
    () => (apart ? boundingSphere(boards(panels, false)) : home.sphere),
    [apart, panels, home],
  );
  const colourOf = useMemo(() => new Map(built.materials.map((m) => [m.id, m.color])), [built]);
  const pictures = useBoardPictures(panels, built.materials);
  const copies = useMemo(() => setRooms(project), [project]);

  const room = project.room;
  const selected = items.find((i) => i.id === picked);
  const item = project.items.find((i) => i.id === picked);
  const own = useMemo(() => (item ? buildModel(item.design) : undefined), [item]);
  // A space an edit removed is no longer selected.
  const sel =
    typeof space === 'string' && !own?.spaces.some((s) => s.nodeId === space) ? undefined : space;
  const spaceBox = item && own && !apart ? selectionBox(own, sel) : undefined;
  const picture = selected && boxBoard('picked', selected.box);
  const spacePicture =
    item && own && spaceBox && boxBoard('space', pieceBoxToRoom(item, own, spaceBox));
  const target = ghost && boxBoard('drop', ghost.drop.box);
  const moving = tool === 'move' && !apart;
  const movingWalls = tool === 'walls' && !apart && !!room;
  const adjusting = tool === 'picture' && !apart && !!room;
  const measuring = view.measuring && !apart;
  const liftable = !!item && heightDraggable(project, item.id) && item.placement?.kind === 'wall';
  const height = item?.placement?.kind === 'wall' ? item.placement.height : 0;
  const pictured = (room?.walls ?? []).filter((f) => f.image).map((f) => f.wall);
  const chosen = room && wall !== undefined && wall < room.outline.length ? wall : undefined;
  const chosenImage = chosen === undefined ? undefined : wallFinish(room!, chosen)?.image;
  const chosenRect =
    chosen !== undefined && chosenImage ? pictureRect(room!, chosen, chosenImage) : undefined;

  const note = measuring
    ? measureText(view.points)
    : lift !== undefined
      ? heightLabel(lift)
      : ghost
        ? [ghost.drop.snap?.label, ghost.drop.hint].filter(Boolean).join(' · ')
        : adjusting
          ? chosenRect && chosen !== undefined
            ? t('Wall {n} picture: {rect}', {
                n: chosen + 1,
                rect: rectLabel(live?.rect ?? chosenRect),
              })
            : t('Tap a wall with a picture to adjust it')
          : movingWalls
            ? chosen === undefined
              ? t('Tap a wall to choose it, then drag it.')
              : t('Wall {n}: length {len} mm. Drag it to move it.', {
                  n: chosen + 1,
                  len: wallLength(wallGhost ?? room!, chosen),
                })
            : '';
  useAnnounce(message.text, message);
  useAnnounceChange(note);
  const picked3d = selected
    ? t('Picked: {name}', { name: tr(selected.name) })
    : t('Nothing is picked yet.');
  const pickedText = `${picked3d}${item && sel !== undefined ? ` · ${selectionName(item.design.product, sel)}` : ''}`;
  useAnnounceChange(pickedText);

  const apply = (c: Edit): boolean => {
    setMessage({ text: c.ok ? (c.note ?? '') : '' });
    if (!props.change(c) || !c.ok) return false;
    if (c.project !== project)
      setPast([...past, { before: project, after: c.project }].slice(-HISTORY));
    return true;
  };
  /** A move or turn of the plan's kind: its reason is said, and what did move is saved. */
  const commitMove = (c: Change) => {
    if (c.project !== project) apply(commit(project, c.project, c.reason));
    else setMessage({ text: c.reason ?? '' });
  };
  const undo = past.at(-1)?.after === project ? past.at(-1) : undefined;

  const ray = (x: number, y: number) =>
    size.current.width && size.current.height
      ? rayAt(orbit, sphere, size.current, x, y)
      : undefined;
  const choose = (id: string | undefined) => {
    setPicked(id);
    setSpace(undefined);
    setLifting(false);
    setMessage({ text: '' });
  };
  const use = (next: Tool) => {
    view.stopMeasure();
    setWall(undefined);
    setLifting(false);
    setTool(tool === next ? 'look' : next);
  };
  const clearDrag = () => {
    setGhost(null);
    setLive(undefined);
    setWallGhost(undefined);
    setLift(undefined);
  };

  /** The chosen wall's picture over `rect`. */
  const fit = (rect: WallRect | undefined) => {
    if (chosen === undefined || !chosenImage) return;
    const { fit: _fit, ...image } = chosenImage;
    void _fit;
    apply(
      setWallFinish(project, chosen, {
        colour: wallFinish(room!, chosen)!.colour,
        image: rect ? { ...image, fit: rect } : image,
      }),
    );
  };
  const press = (x: number, y: number): Grab | null => {
    const r = ray(x, y);
    if (!r || measuring) return null;
    if (movingWalls && chosen !== undefined) {
      const at = wallAt(room!, r);
      const floor = () => floorPoint(coreRay(r), 0);
      const from = floor();
      if (!at || at.wall !== chosen || !from) return null;
      let delta = 0;
      return {
        move: (mx, my) => {
          const to = ray(mx, my);
          const point = to && floorPoint(coreRay(to), 0);
          if (!point) return;
          delta = wallDrop(room!, chosen, from, point);
          const edit = moveWall(room!, chosen, delta);
          setWallGhost(edit.reason ? undefined : edit.room);
        },
        drop: () => {
          if (delta) apply(editRoom(project, moveWall(room!, chosen, delta)));
          clearDrag();
        },
      };
    }
    if (adjusting && chosen !== undefined && chosenImage && chosenRect) {
      const from = wallPlanePoint(coreRay(r), room!, chosen);
      if (!from) return null;
      const handle = handleAt(chosenRect, from.u, from.y, 120);
      // A press beside the picture turns the view.
      if (
        handle === 'move' &&
        (from.u < chosenRect.x ||
          from.u > chosenRect.x + chosenRect.w ||
          from.y < chosenRect.y ||
          from.y > chosenRect.y + chosenRect.h)
      )
        return null;
      let rect: WallRect | undefined;
      return {
        move: (mx, my) => {
          const to = ray(mx, my);
          const at = to && wallPlanePoint(coreRay(to), room!, chosen);
          if (!at) return;
          rect = dragPicture(
            chosenRect,
            handle,
            at.u - from.u,
            at.y - from.y,
            { len: wallLength(room!, chosen), height: room!.height },
            snap,
          );
          setLive({ wall: chosen, rect });
        },
        drop: () => {
          if (rect) fit(rect);
          clearDrag();
        },
      };
    }
    if (!moving) return null;
    const hit = pick(items, r);
    // A drag that starts beside the selected piece turns the view, not a neighbour (ADR-314).
    if (!hit || (selected && selected.id !== hit.item.id)) return null;
    if (lifting && liftable) {
      const at = hit.at.toArray();
      let next: number | undefined;
      return {
        move: (mx, my) => {
          const to = ray(mx, my);
          const y2 = to && heightAt(to, at);
          if (y2 === undefined) return;
          next = dragHeight(height, y2 - at[1]);
          setLift(next);
        },
        drop: () => {
          if (next !== undefined && next !== height) apply(hangPiece(project, hit.item.id, next));
          clearDrag();
        },
      };
    }
    const drag = startDrag(hit.item, hit.at, r);
    if (!drag) return null;
    let last: SnapResult | undefined;
    return {
      move: (mx, my) => {
        const to = ray(mx, my);
        const drop = to && dropOf(project, built, drag, to, snap);
        // Off the floor the drag keeps its last place.
        if (!drop) return;
        last = drop;
        setPicked(drag.id);
        setGhost({ drop, kind: drag.kind });
      },
      drop: () => {
        if (last) commitMove(dropItem(project, drag, last));
        clearDrag();
      },
    };
  };

  const tap = (x: number, y: number) => {
    const r = ray(x, y);
    if (!r) return;
    const board = hitBoard(shown, r);
    if (measuring) {
      const panel = board && panels.find((p) => p.id === board.id);
      if (panel) view.addCorner(panel, board.point);
      return;
    }
    if (movingWalls || adjusting) {
      const at = wallAt(room!, r);
      setWall(at && (movingWalls || pictured.includes(at.wall)) ? at.wall : undefined);
      return;
    }
    const model = pick(
      items.filter((i) => i.kind === 'model'),
      r,
    );
    const far = model ? model.at.distanceTo(r.origin) : Infinity;
    const piece = board && board.far < far ? board.id.split(':')[0]! : undefined;
    const id = piece && items.some((i) => i.id === piece) ? piece : model?.item.id;
    view.pick(piece ? board!.id : undefined);
    const tapped = project.items.find((i) => i.id === id);
    // A further tap on the picked piece selects the space under it, one level smaller each time (ADR-083).
    if (!tapped || tapped.id !== picked || apart) return choose(id);
    const inner = buildModel(tapped.design);
    const at = roomToPiece(tapped, {
      x: Math.round(board!.point[0]),
      y: Math.round(board!.point[1]),
      z: Math.round(board!.point[2]),
    });
    setSpace(drill(inner, at.x, at.y, sel === undefined ? null : sel));
  };

  const [handlers] = useState(() => latest<Handlers>());
  useEffect(() => {
    handlers.set({ press, cancel: clearDrag, tap });
  });
  const [touch] = useState(() => projectGestures(handlers.get, setOrbit));

  const cycle = (by: 1 | -1) => {
    if (!items.length) return;
    const at = items.findIndex((i) => i.id === picked);
    const next = at < 0 ? (by > 0 ? 0 : items.length - 1) : (at + by + items.length) % items.length;
    view.pick(undefined);
    choose(items[next]!.id);
  };
  const cycleWall = (by: 1 | -1, among: number[]) => {
    if (!among.length) return;
    const at = chosen === undefined ? -1 : among.indexOf(chosen);
    const next = at < 0 ? (by > 0 ? 0 : among.length - 1) : (at + by + among.length) % among.length;
    setWall(among[next]);
  };
  const ownBoards = picked ? visible.filter((p) => p.id.split(':')[0] === picked) : [];
  const nextBoard = () => {
    const at = ownBoards.findIndex((p) => p.id === view.picked);
    view.pick(ownBoards[(at + 1) % ownBoards.length]?.id);
  };
  // The boards the corner buttons step through: the picked piece's, or all of them.
  const cornerBoards = ownBoards.length ? ownBoards : visible;
  const aimed = measuring ? view.aimed(cornerBoards) : undefined;
  const spaces = own?.spaces.filter((s) => s.view !== 'side') ?? [];
  const nextSpace = () => {
    const at = spaces.findIndex((s) => s.nodeId === sel);
    setSpace(spaces[(at + 1) % spaces.length]?.nodeId);
  };
  const go = (dx: number, dz: number) =>
    selected && commitMove(nudge(project, selected, dx * step, dz * step, step));
  const shift = (handle: 'move' | 'e' | 'n', du: number, dy: number) =>
    chosenRect &&
    fit(
      dragPicture(
        chosenRect,
        handle,
        du,
        dy,
        { len: wallLength(room!, chosen!), height: room!.height },
        false,
      ),
    );
  const options = item ? moveToOptions(project, item.id) : undefined;
  const drawn = wallGhost ?? room;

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
          {drawn && !apart && (
            <>
              <RoomShell room={drawn} solid={solid} live={live} />
              <RoomLines room={drawn} colour={colours.control} />
            </>
          )}
          {!apart && copies.map((sr) => <RoomShell key={sr.set.id} room={sr.room} solid={solid} />)}
          {shown.map((b) => (
            <BoardMesh
              key={b.id}
              board={b}
              colour={
                b.id === view.picked ? colours.accent : (colourOf.get(b.materialId) ?? NO_MATERIAL)
              }
              picture={b.id === view.picked ? undefined : pictures.get(b.id)}
            />
          ))}
          {!apart &&
            built.models.map((m) => <ModelMesh key={m.item.id} item={m.item} box={m.box} />)}
          {zones &&
            !apart &&
            built.zones.map((z, i) => (
              <Volume
                key={i}
                box={z.box}
                colour={ZONE[z.severity]}
                opacity={z.kind === 'body' ? 0.12 : 0.22}
              />
            ))}
          {picture && !apart && <Outline board={picture} colour={colours.accent} />}
          {spacePicture && <Outline board={spacePicture} colour={colours.warn} />}
          {target && <Outline board={target} colour={colours.warn} />}
          {lift !== undefined && selected && (
            <Outline
              board={boxBoard('lift', { ...selected.box, y: selected.box.y + lift - height })}
              colour={colours.warn}
            />
          )}
          {measuring && (
            <MeasureMarks
              points={view.points}
              colour={colours.accent}
              aim={aimed && { point: aimed.point, colour: colours.warn }}
            />
          )}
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
        {!!note && (
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {note}
          </Text>
        )}
        {!!message.text && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.warn}>
            {message.text}
          </Text>
        )}
        <View style={styles.row}>
          <Button
            label={t('Move pieces')}
            toggle
            on={moving}
            disabled={apart}
            onPress={() => use('move')}
          />
          <Button label={t('Snap')} toggle on={snap} onPress={() => setSnap(!snap)} />
          <Button label={t('Show inside')} toggle on={inside} onPress={() => setInside(!inside)} />
          <Button
            label={t('Exploded 3D')}
            toggle
            on={apart}
            onPress={() => {
              view.stopMeasure();
              setTool('look');
              setApart(!apart);
            }}
          />
          <Button
            label={t('Clearances')}
            toggle
            on={zones}
            disabled={apart}
            onPress={() => setZones(!zones)}
          />
          <Button
            label={t('Measure')}
            toggle
            on={measuring}
            disabled={apart}
            onPress={() => {
              setTool('look');
              view.toggleMeasure();
            }}
          />
          {measuring && view.points.length > 0 && (
            <Button label={t('Clear')} onPress={view.clearMeasure} />
          )}
          {room && (
            <>
              <Button
                label={t('Solid walls')}
                toggle
                on={solid}
                onPress={() => {
                  setSolid(!solid);
                  phone.saveSetting(SOLID_KEY, solid ? 'no' : 'yes');
                }}
              />
              <Button
                label={t('Move walls')}
                toggle
                on={movingWalls}
                disabled={apart}
                onPress={() => use('walls')}
              />
              <Button
                label={t('Adjust wall picture')}
                toggle
                on={adjusting}
                disabled={apart || !pictured.length}
                onPress={() => use('picture')}
              />
            </>
          )}
          <BoardButtons view={view} />
        </View>
        {apart && <Text style={styles.note}>{t('Turn off Exploded 3D to move pieces')}</Text>}
        {(movingWalls || adjusting) && (
          <View style={styles.row}>
            <Button
              label={t('Previous wall')}
              onPress={() => cycleWall(-1, movingWalls ? room!.outline.map((_, i) => i) : pictured)}
            />
            <Button
              label={t('Next wall')}
              onPress={() => cycleWall(1, movingWalls ? room!.outline.map((_, i) => i) : pictured)}
            />
          </View>
        )}
        {movingWalls && chosen !== undefined && (
          <View style={styles.row}>
            {(
              [
                [t('In {mm}', { mm: 10 }), 10],
                [t('Out {mm}', { mm: 10 }), -10],
                [t('In {mm}', { mm: 100 }), 100],
                [t('Out {mm}', { mm: 100 }), -100],
              ] as const
            ).map(([label, delta]) => (
              <Button
                key={label}
                label={label}
                name={t('Move wall {n}: {how} mm', { n: chosen + 1, how: label })}
                onPress={() => apply(editRoom(project, moveWall(room!, chosen, delta)))}
              />
            ))}
          </View>
        )}
        {adjusting && chosenRect && (
          <View style={styles.row}>
            <Button
              label="←"
              name={t('Move the picture left')}
              onPress={() => shift('move', -100, 0)}
            />
            <Button
              label="→"
              name={t('Move the picture right')}
              onPress={() => shift('move', 100, 0)}
            />
            <Button
              label="↑"
              name={t('Move the picture up')}
              onPress={() => shift('move', 0, 100)}
            />
            <Button
              label="↓"
              name={t('Move the picture down')}
              onPress={() => shift('move', 0, -100)}
            />
            <Button label={t('Wider')} onPress={() => shift('e', 100, 0)} />
            <Button label={t('Narrower')} onPress={() => shift('e', -100, 0)} />
            <Button label={t('Taller')} onPress={() => shift('n', 0, 100)} />
            <Button label={t('Shorter')} onPress={() => shift('n', 0, -100)} />
            <Button label={t('Fill wall')} onPress={() => fit(undefined)} />
          </View>
        )}
        {items.length === 0 ? (
          <Text style={styles.note}>{t('This project has no pieces yet.')}</Text>
        ) : (
          <>
            <Text accessibilityLiveRegion="polite" style={styles.note}>
              {pickedText}
            </Text>
            <View style={styles.row}>
              <Button label={t('Previous piece')} onPress={() => cycle(-1)} />
              <Button label={t('Next piece')} onPress={() => cycle(1)} />
              {ownBoards.length > 0 && !measuring && (
                <Button label={t('Next board')} onPress={nextBoard} />
              )}
            </View>
          </>
        )}
        {measuring && <CornerButtons view={view} panels={cornerBoards} />}
        {item && !apart && !measuring && (
          <View style={styles.row}>
            <Button
              label={t('Select the whole piece')}
              on={sel === null}
              onPress={() => setSpace(null)}
            />
            <Button label={t('Next space')} disabled={!spaces.length} onPress={nextSpace} />
            <Button
              label={t('Up one level')}
              disabled={sel === undefined}
              onPress={() => setSpace(parentOf(own!, sel))}
            />
          </View>
        )}
        {item && !apart && sel !== undefined && (
          <QuickCounts
            product={item.design.product}
            selected={sel}
            onStep={(key, delta) => apply(countPiece(project, item.id, sel, key, delta))}
          />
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
              <Button label={t('Turn ↺')} onPress={() => commitMove(turn(project, selected, -1))} />
              <Button label={t('Turn ↻')} onPress={() => commitMove(turn(project, selected, 1))} />
            </View>
          </>
        )}
        {moving && item && liftable && (
          <>
            <Text style={styles.note}>{heightLabel(height)}</Text>
            <View style={styles.row}>
              <Button
                label={t('Drag height')}
                toggle
                on={lifting}
                onPress={() => setLifting(!lifting)}
              />
              <Button
                label={t('Raise {n} mm', { n: step })}
                onPress={() => apply(hangPiece(project, item.id, height + step))}
              />
              <Button
                label={t('Lower {n} mm', { n: step })}
                disabled={height < step}
                onPress={() => apply(hangPiece(project, item.id, height - step))}
              />
            </View>
          </>
        )}
        {moving && item && options && (
          <View style={styles.row}>
            {MOVE_TO_ACTIONS.filter((a) => !options[a]).map((a) => (
              <Button
                key={a}
                label={moveToLabel(a)}
                onPress={() => apply(sendPiece(project, item.id, a))}
              />
            ))}
          </View>
        )}
        <View style={styles.row}>
          <Button
            label={t('Undo')}
            disabled={!undo}
            onPress={() => {
              if (!undo) return;
              setPast(past.slice(0, -1));
              setMessage({ text: '' });
              props.change({
                ok: true,
                project: { ...undo.before, updatedAt: new Date().toISOString() },
              });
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
