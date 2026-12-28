// The room of a project (ADR-326): a ready shape or walls typed one by one, each wall's length and place, and doors,
// windows, obstacles, pipes and outlets. Walls can also be drawn by tapping the plan, and features and walls dragged on
// it; each has typed fields or buttons too (ADR-093, ADR-308). Every wall rule is the shared room code's (ADR-059).
import type { CommitChange } from './projectEdit';
import { useAnnounce } from './useAnnounce';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { roomToPicture } from '@furniture-builder/core/planPicture';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import {
  checkRoomSizes,
  closeOutline,
  DEFAULT_ROOM_HEIGHT,
  keepWallFinishes,
  outlineIssues,
  setWallLength,
  shapeOutline,
  snapCorner,
  suggestRoomSize,
  wallLength,
  type Pt,
  type Room,
  type RoomFeature,
  type RoomShape,
  type ShapeSizes,
} from '@furniture-builder/core/room';
import {
  canMergeWalls,
  mergeWalls,
  moveWall,
  splitWall,
  walkOutline,
} from '@furniture-builder/core/roomEdit';
import { Button } from './Button';
import { Diagnostics } from './Diagnostics';
import { useUnsaved } from './leaveGuard';
import { dragGhost, featureDrop, wallDrop } from './planDrag';
import { editRoom, setRoom } from './projectEdit';
import { Choice, confirm, Field, NumberField, useProjectTheme, SaveField } from './projectFields';
import { ProjectPlan } from './ProjectPlan';
import { Fold } from './SettingsFields';
import { setPlanPicture } from './projectMedia';
import { FloorBackground, PlanPictureSection, RoomFromModel, WallBackground } from './RoomSurfaces';
import { newFeature, planFrame } from './projectRoom';

export function ProjectRoom(props: {
  project: Project;
  model: ProjectModel;
  change: CommitChange;
}) {
  const { styles } = useProjectTheme();
  const { project, model, change } = props;
  const room = project.room;
  const save = (next: Room) => change(setRoom(project, next));
  // The corners being tapped, while walls are drawn.
  const [draft, setDraft] = useState<Pt[]>();
  useAnnounce(draft ? t('{n|# corner|# corners}', { n: draft.length }) : '');
  const [area, setArea] = useState(1);
  const [movingWalls, setMovingWalls] = useState(false);
  // Setting the plan picture's scale (ADR-208): two taps on the plan; the first is kept here.
  const [scaling, setScaling] = useState<{ first?: Pt }>();
  useUnsaved(draft?.length ? t('Discard the walls being drawn?') : undefined);
  const scalePoint = (x: number, z: number) => {
    const pp = project.planPicture;
    if (!pp || !scaling) return;
    const at = roomToPicture(pp, x, z);
    if (!scaling.first) return setScaling({ first: at });
    const [a, b] = [scaling.first, at];
    setScaling(undefined);
    if (a[0] === b[0] && a[1] === b[1]) return;
    // The picture's corner pixels only: a tap beside it lands on its edge of zero.
    const inside = ([px, pz]: Pt): Pt => [Math.max(0, px), Math.max(0, pz)];
    change(setPlanPicture(project, { ...pp, a: inside(a), b: inside(b) }));
  };
  const addCorner = (x: number, z: number) => {
    if (!draft) return;
    const last = draft.at(-1);
    const next = snapCorner(last, x, z, 10, draft.length >= 2 ? draft[0] : undefined);
    // A corner equal to the last one adds no wall (ADR-257).
    if (!last || last[0] !== next[0] || last[1] !== next[1]) setDraft([...draft, next]);
  };
  const closeRoom = () => {
    const outline = closeOutline(draft!);
    const ok = save({
      height: room?.height ?? DEFAULT_ROOM_HEIGHT,
      features: room?.features ?? [],
      outline,
      ...keepWallFinishes(room?.walls, outline),
    });
    if (ok) setDraft(undefined);
  };
  const feature = (id: string, patch: Partial<RoomFeature>) =>
    save({
      ...room!,
      features: room!.features.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  const addNames: [RoomFeature['kind'], string][] = [
    ['door', t('Add door')],
    ['window', t('Add window')],
    ['obstacle', t('Add obstacle')],
    ['pipe', t('Add pipe')],
    ['outlet', t('Add outlet')],
  ];
  const removeNames: Record<RoomFeature['kind'], string> = {
    door: t('Remove door'),
    window: t('Remove window'),
    obstacle: t('Remove obstacle'),
    pipe: t('Remove pipe'),
    outlet: t('Remove outlet'),
  };
  return (
    <>
      <ProjectPlan
        room={room}
        model={model}
        draft={draft}
        frame={
          draft
            ? planFrame([
                [0, 0],
                [6000 * area, 5000 * area],
                ...(room?.outline ?? []),
                ...model.pieces.flatMap((p) => p.footprint),
              ])
            : undefined
        }
        picture={project.planPicture}
        onPoint={draft ? addCorner : scaling ? scalePoint : undefined}
        drag={
          room && !draft && !scaling
            ? {
                allow: movingWalls ? ['wall'] : ['feature'],
                ghost: (hit, from, to) => dragGhost(project, model, hit, from, to, false),
                onDrop: (hit, from, to) => {
                  if (hit.kind === 'feature') {
                    const next = featureDrop(room, hit.id, from, to);
                    if (next) feature(hit.id, next);
                  } else if (hit.kind === 'wall') {
                    const delta = wallDrop(room, hit.index, from, to);
                    if (delta) change(editRoom(project, moveWall(room, hit.index, delta)));
                  }
                },
              }
            : undefined
        }
      />
      {draft ? (
        <View style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {t(
              'Tap the corners of the room, going round it ({n} so far). Walls snap along the room.',
              { n: draft.length },
            )}
          </Text>
          <View style={styles.wrap}>
            <Button label={t('Close the room')} disabled={draft.length < 3} onPress={closeRoom} />
            <Button
              label={t('Remove the last corner')}
              disabled={!draft.length}
              onPress={() => setDraft(draft.slice(0, -1))}
            />
            <Button label={t('Show a larger area')} onPress={() => setArea(area * 2)} />
            <Button label={t('Cancel')} onPress={() => setDraft(undefined)} />
          </View>
        </View>
      ) : (
        <View style={styles.wrap}>
          <Button
            label={t('Draw the walls')}
            onPress={() => {
              setArea(1);
              setDraft([]);
            }}
          />
          {room && (
            <Button
              label={t('Move walls')}
              toggle
              on={movingWalls}
              onPress={() => setMovingWalls(!movingWalls)}
            />
          )}
        </View>
      )}
      {room && !draft && (
        <Text style={styles.note}>
          {movingWalls
            ? t('Drag a wall on the plan, or use the buttons of each wall.')
            : t('Drag a door, window or zone on the plan, or type its place below.')}
        </Text>
      )}
      <ShapeForm project={project} model={model} onSave={save} />
      <RoomFromModel project={project} change={change} />
      <PlanPictureSection
        project={project}
        change={change}
        scaling={!!scaling}
        onScale={() => setScaling(scaling ? undefined : {})}
      />
      {room && (
        <>
          <NumberField
            label={t('Room height')}
            value={room.height}
            onSet={(height) => save({ ...room, height })}
          />
          {outlineIssues(room.outline).map((m) => (
            <Text key={m} style={styles.warning}>
              {m}
            </Text>
          ))}
          <Text accessibilityRole="header" style={styles.head}>
            {t('Walls')}
          </Text>
          {room.outline.map((_, i) => (
            <Wall key={i} project={project} room={room} index={i} change={change} />
          ))}
          <FloorBackground project={project} room={room} change={change} />
          <Text accessibilityRole="header" style={styles.head}>
            {t('Doors, windows, obstacles, pipes and outlets')}
          </Text>
          {room.features.map((f) => (
            <View key={f.id} style={styles.card}>
              <Text style={styles.name}>{tr(f.label)}</Text>
              <Choice
                of={tr(f.label)}
                label={t('On')}
                value={f.wall === null ? 'floor' : String(f.wall)}
                onChange={(v) =>
                  feature(f.id, v === 'floor' ? { wall: null, x: 0, z: 0 } : { wall: Number(v) })
                }
                options={[
                  ...room.outline.map((_, i) => ({
                    value: String(i),
                    label: t('Wall {n}', { n: i + 1 }),
                  })),
                  ...(f.kind === 'obstacle' ? [{ value: 'floor', label: t('Free-standing') }] : []),
                ]}
              />
              <View style={styles.wrap}>
                {f.wall === null ? (
                  <>
                    <NumberField
                      of={tr(f.label)}
                      label={t('From left')}
                      value={f.x ?? 0}
                      onSet={(x) => feature(f.id, { x })}
                    />
                    <NumberField
                      of={tr(f.label)}
                      label={t('From back')}
                      value={f.z ?? 0}
                      onSet={(z) => feature(f.id, { z })}
                    />
                  </>
                ) : (
                  <NumberField
                    of={tr(f.label)}
                    label={t("From the wall's start")}
                    value={f.from}
                    onSet={(from) => feature(f.id, { from })}
                  />
                )}
                <NumberField
                  of={tr(f.label)}
                  label={t('Width')}
                  value={f.width}
                  onSet={(width) => feature(f.id, { width })}
                />
                {f.kind !== 'door' && (
                  <NumberField
                    of={tr(f.label)}
                    label={f.kind === 'window' ? t('Sill height') : t('Bottom above floor')}
                    value={f.sill}
                    onSet={(sill) => feature(f.id, { sill })}
                  />
                )}
                <NumberField
                  of={tr(f.label)}
                  label={t('Height')}
                  value={f.height}
                  onSet={(height) => feature(f.id, { height })}
                />
                {f.kind === 'obstacle' && (
                  <NumberField
                    of={tr(f.label)}
                    label={t('Comes out')}
                    value={f.depth}
                    onSet={(depth) => feature(f.id, { depth })}
                  />
                )}
              </View>
              <Button
                label={removeNames[f.kind]}
                name={`${removeNames[f.kind]}: ${tr(f.label)}`}
                onPress={() =>
                  save({ ...room, features: room.features.filter((x) => x.id !== f.id) })
                }
              />
            </View>
          ))}
          <View style={styles.wrap}>
            {addNames.map(([kind, label]) => (
              <Button
                key={kind}
                label={label}
                onPress={() =>
                  save({ ...room, features: [...room.features, newFeature(room, kind)] })
                }
              />
            ))}
          </View>
          <OutletDistances room={room} save={save} />
          <Button
            label={t('Remove the room')}
            onPress={() =>
              confirm(t('Remove the room? The pieces stay.'), t('Remove'), () =>
                change(setRoom(project, undefined)),
              )
            }
          />
        </>
      )}
      <Diagnostics model={{ ...model.model, diagnostics: model.diagnostics }} />
    </>
  );
}

function Wall(props: { project: Project; room: Room; index: number; change: CommitChange }) {
  const { styles } = useProjectTheme();
  const { project, room, index: i, change } = props;
  const [at, setAt] = useState('');
  const len = wallLength(room, i);
  const n = i + 1;
  const moves: [string, number][] = [
    [t('In {mm}', { mm: 10 }), 10],
    [t('Out {mm}', { mm: 10 }), -10],
    [t('In {mm}', { mm: 100 }), 100],
    [t('Out {mm}', { mm: 100 }), -100],
  ];
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{t('Wall {n}, {len} mm', { n, len })}</Text>
      <NumberField
        label={t('Wall {n} length', { n })}
        value={len}
        onSet={(v) =>
          v > 0
            ? change(setRoom(project, setWallLength(room, i, v)))
            : change({
                ok: false,
                errors: [t('Wall {n} must be a whole number of mm above 0.', { n })],
              })
        }
      />
      <View style={styles.wrap}>
        {moves.map(([label, delta]) => (
          <Button
            key={label}
            label={label}
            name={t('Move wall {n}: {how} mm', { n, how: label })}
            onPress={() => change(editRoom(project, moveWall(room, i, delta)))}
          />
        ))}
      </View>
      <View style={styles.wrap}>
        <Field label={t('Split at, mm')} value={at} onChange={setAt} numeric />
        <Button
          label={t('Split the wall')}
          name={t('Split wall {n}', { n })}
          onPress={() => {
            if (change(editRoom(project, splitWall(room, i, Number(at.trim()))))) setAt('');
          }}
        />
        {canMergeWalls(room, i) && (
          <Button
            label={t('Join with the next wall')}
            name={t('Join wall {n} with the next wall', { n })}
            onPress={() => change(editRoom(project, mergeWalls(room, i)))}
          />
        )}
      </View>
      <WallBackground project={project} room={room} wall={i} change={change} />
    </View>
  );
}

/** A new outline: a ready shape and its sizes, or walls typed one by one as measured with a tape. */
function ShapeForm(props: {
  project: Project;
  model: ProjectModel;
  onSave: (room: Room) => boolean;
}) {
  const { styles } = useProjectTheme();
  const room = props.project.room;
  const [open, setOpen] = useState<'shape' | 'walls'>();
  const [shape, setShape] = useState<RoomShape>(room?.shape?.kind ?? 'rectangle');
  const [sizes, setSizes] = useState<Record<keyof ShapeSizes, string>>(() => {
    const s = room?.shape?.sizes ?? suggestRoomSize(props.model.pieces);
    return {
      width: String(s.width),
      depth: String(s.depth),
      cutWidth: String(s.cutWidth),
      cutDepth: String(s.cutDepth),
      offset: String(s.offset),
    };
  });
  const [steps, setSteps] = useState<{ length: string; turn: 'left' | 'right' }[]>(() =>
    [1, 2, 3].map(() => ({ length: '', turn: 'right' })),
  );
  const [problems, setProblems] = useState<string[]>([]);

  const make = (next: Pick<Room, 'outline' | 'shape'>) => {
    const ok = props.onSave({
      height: room?.height ?? DEFAULT_ROOM_HEIGHT,
      features: room?.features ?? [],
      ...next,
      ...keepWallFinishes(room?.walls, next.outline),
    });
    if (ok) setOpen(undefined);
  };
  const fromShape = () => {
    const s: ShapeSizes = {
      width: Number(sizes.width),
      depth: Number(sizes.depth),
      cutWidth: Number(sizes.cutWidth),
      cutDepth: Number(sizes.cutDepth),
      offset: Number(sizes.offset),
    };
    const bad = checkRoomSizes(shape, s, room?.height ?? DEFAULT_ROOM_HEIGHT);
    setProblems(bad.map((d) => d.message));
    if (!bad.length) make({ outline: shapeOutline(shape, s), shape: { kind: shape, sizes: s } });
  };
  const fromWalls = () => {
    const { outline, issues } = walkOutline(
      steps.map((x) => ({ length: Number(x.length.trim()), turn: x.turn })),
    );
    setProblems(issues);
    if (!issues.length) make({ outline });
  };
  const keys: [keyof ShapeSizes, string][] = [
    ['width', t('Width')],
    ['depth', t('Depth')],
    ...(shape === 'rectangle'
      ? []
      : ([
          ['cutWidth', t('Cut width')],
          ['cutDepth', t('Cut depth')],
        ] as [keyof ShapeSizes, string][])),
    ...(shape === 'u-shape' || shape === 'alcove'
      ? ([['offset', t('Cut offset')]] as [keyof ShapeSizes, string][])
      : []),
  ];
  return (
    <>
      <View style={styles.wrap}>
        {(
          [
            ['shape', t('Shape and sizes')],
            ['walls', t('Type the walls')],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            label={label}
            on={open === id}
            onPress={() => {
              setProblems([]);
              setOpen(open === id ? undefined : id);
            }}
          />
        ))}
      </View>
      {open === 'shape' && (
        <View style={styles.card}>
          <Choice<RoomShape>
            label={t('Shape')}
            value={shape}
            onChange={setShape}
            options={[
              { value: 'rectangle', label: t('Rectangle') },
              { value: 'l-shape', label: t('L-shape') },
              { value: 'u-shape', label: t('U-shape') },
              { value: 'alcove', label: t('Alcove') },
            ]}
          />
          <View style={styles.wrap}>
            {keys.map(([k, label]) => (
              <Field
                key={k}
                label={label}
                value={sizes[k]}
                onChange={(v) => setSizes({ ...sizes, [k]: v })}
                numeric
              />
            ))}
          </View>
          <Button label={t('Make the room')} onPress={fromShape} />
        </View>
      )}
      {open === 'walls' && (
        <View style={styles.card}>
          <Text style={styles.note}>
            {t(
              'Walk the walls in order and type each length, with the turn at its end. The wall that closes the room is worked out.',
            )}
          </Text>
          {steps.map((x, i) => {
            const set = (patch: Partial<typeof x>) =>
              setSteps(steps.map((s, k) => (k === i ? { ...s, ...patch } : s)));
            return (
              <View key={i} style={styles.wrap}>
                <Field
                  label={t('Wall {n} length', { n: i + 1 })}
                  value={x.length}
                  onChange={(length) => set({ length })}
                  numeric
                />
                <Choice
                  label={t('Turn after wall {n}', { n: i + 1 })}
                  value={x.turn}
                  onChange={(turn) => set({ turn })}
                  options={[
                    { value: 'left', label: t('Left') },
                    { value: 'right', label: t('Right') },
                  ]}
                />
              </View>
            );
          })}
          <View style={styles.wrap}>
            <Button
              label={t('Add a wall')}
              onPress={() => setSteps([...steps, { length: '', turn: 'right' }])}
            />
            <Button
              label={t('Remove the last wall')}
              disabled={steps.length <= 3}
              onPress={() => setSteps(steps.slice(0, -1))}
            />
            <Button label={t('Make the room')} onPress={fromWalls} />
          </View>
        </View>
      )}
      {problems.map((m) => (
        <Text key={m} accessibilityRole="alert" style={styles.error}>
          {m}
        </Text>
      ))}
    </>
  );
}

/** ADR-100: the person's own outlet distances; an empty field means no check. */
function OutletDistances({ room, save }: { room: Room; save: (next: Room) => boolean }) {
  const rows = [
    ['sink', t('Outlet to a sink')],
    ['hob', t('Outlet to a hob')],
    ['pipe', t('Outlet to a pipe')],
  ] as const;
  const set = (key: 'sink' | 'hob' | 'pipe', value: number | undefined) => {
    const next = { ...room.outletDistances, [key]: value };
    if (value === undefined) delete next[key];
    const { outletDistances: _old, ...rest } = room;
    void _old;
    save(Object.keys(next).length ? { ...rest, outletDistances: next } : rest);
  };
  return (
    <Fold title={t('Outlet distances (your rule)')}>
      {rows.map(([key, label]) => {
        const value = room.outletDistances?.[key];
        return (
          <SaveField
            key={key}
            label={label}
            of={t('Room')}
            numeric
            value={value === undefined ? '' : String(value)}
            placeholder={t('No check')}
            problem={t('Whole number, 1 or more. Not saved until it is.')}
            onSave={(text) => {
              const n = Number(text);
              if (text && !(Number.isInteger(n) && n >= 1)) return false;
              set(key, text ? n : undefined);
              return true;
            }}
          />
        );
      })}
    </Fold>
  );
}
