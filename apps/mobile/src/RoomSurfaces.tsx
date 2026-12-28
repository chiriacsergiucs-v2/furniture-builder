// ADR-326: the room's surfaces: each wall's background (ADR-145, ADR-146), the floor's (ADR-208), the plan picture to
// trace over (G-012) and a room read from a 3D model. Pictures stay on this phone; the geometry is the shared room's.
import type { CommitChange } from './projectEdit';
import { t } from '@furniture-builder/i18n';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { MODEL_LIMITS } from '@furniture-builder/core/model3d';
import type { PlanPicture } from '@furniture-builder/core/planPicture';
import { newPlanPicture } from '@furniture-builder/core/planPicture';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  isQuad,
  wallFinish,
  type Pt,
  type Room,
  type WallImage,
} from '@furniture-builder/core/room';
import { MAX_TILE } from '@furniture-builder/core/surface';
import {
  DEFAULT_CORNERS,
  PHOTO_UNITS,
  pictureRect,
  rectLabel,
} from '@furniture-builder/core/wallPicture';
import { Button } from './Button';
import { pickPicture, pictureSize, pictureUri } from './pictures';
import { Choice, confirm, NumberField, SaveField, useProjectTheme } from './projectFields';
import { FLOOR_GREY, setFloor, setPlanPicture, setWallFinish, WALL_GREY } from './projectMedia';
import { setRoom } from './projectEdit';
import { drawWall, heldScanFor, holdScan, scanRoom, type Scan } from './roomScan';
import { useAnnounce } from './useAnnounce';

/** Ready paint colours; any other is typed. */
const SWATCHES = [
  '#ffffff',
  '#efe9dc',
  '#c9cdc8',
  '#d9b48f',
  '#8fa9bf',
  '#9bb59a',
  '#b07a6e',
  '#4a4f52',
];

function ColourRow(props: { of: string; value: string; onChange: (colour: string) => void }) {
  const { styles } = useProjectTheme();
  return (
    <>
      <View style={styles.wrap}>
        {SWATCHES.map((c) => (
          <View key={c} style={[local.swatch, { backgroundColor: c }]}>
            <Button
              label={props.value.toLowerCase() === c ? '✓' : ' '}
              name={`${t('{name} colour', { name: props.of })}: ${c}`}
              on={props.value.toLowerCase() === c}
              onPress={() => props.onChange(c)}
            />
          </View>
        ))}
      </View>
      <SaveField
        of={props.of}
        label={t('Colour')}
        value={props.value}
        problem={t('Enter a colour as #rrggbb.')}
        onSave={(v) => {
          if (!/^#[0-9a-fA-F]{6}$/.test(v)) return false;
          props.onChange(v.toLowerCase());
          return true;
        }}
      />
    </>
  );
}

/** A picture choice, one at a time, with its problem said. */
function usePick() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string }>({ text: '' });
  useAnnounce(problem.text, problem);
  const pick = async (
    take: (p: Extract<Awaited<ReturnType<typeof pickPicture>>, { ok: true }>) => void,
  ) => {
    setBusy(true);
    setProblem({ text: '' });
    const r = await pickPicture();
    setBusy(false);
    if (!r) return;
    if (!r.ok) return setProblem({ text: r.problem });
    take(r);
  };
  return { busy, problem: problem.text, setProblem, pick };
}

type Kind = 'none' | 'colour' | 'picture';
const kinds = (): { value: Kind; label: string }[] => [
  { value: 'none', label: t('None') },
  { value: 'colour', label: t('Colour') },
  { value: 'picture', label: t('Picture') },
];

export function WallBackground(props: {
  project: Project;
  room: Room;
  wall: number;
  change: CommitChange;
}) {
  const { styles } = useProjectTheme();
  const { project, room, wall, change } = props;
  const f = wallFinish(room, wall);
  const img = f?.image;
  const name = t('Wall {n}', { n: wall + 1 });
  const [want, setWant] = useState(false);
  const [straightening, setStraightening] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const { busy, problem, setProblem, pick } = usePick();
  const kind: Kind = img || want ? 'picture' : f ? 'colour' : 'none';
  const set = (colour: string, image?: WallImage) =>
    change((p) => setWallFinish(p, wall, image ? { colour, image } : { colour }));
  const held = heldScanFor(project.id, room);
  const fromModel = async (scan: Scan) => {
    setDrawing(true);
    setProblem({ text: '' });
    const r = await drawWall(scan, room, wall);
    setDrawing(false);
    if (!r.ok)
      return setProblem({
        text: `${r.problem} ${t('{name} keeps its current background.', { name })}`,
      });
    if (set(r.color, r.image) && r.note) setProblem({ text: r.note });
  };
  const rect = img && pictureRect(room, wall, img);
  const uri = img && pictureUri(img.id);
  return (
    <View style={local.block}>
      <Choice<Kind>
        label={t('{name} background', { name })}
        value={kind}
        options={kinds()}
        onChange={(v) => {
          setProblem({ text: '' });
          setWant(v === 'picture');
          if (v === 'none') change(setWallFinish(project, wall, undefined));
          else if (v === 'colour') set(f?.colour ?? WALL_GREY);
        }}
      />
      {kind === 'colour' && f && <ColourRow of={name} value={f.colour} onChange={(c) => set(c)} />}
      {kind === 'picture' && (
        <View style={styles.wrap}>
          {uri && (
            <Image
              source={{ uri }}
              style={local.thumb}
              accessibilityLabel={t('Picture on {name}', { name })}
            />
          )}
          <Button
            label={busy ? t('Preparing picture…') : img ? t('Replace picture') : t('Add a picture')}
            name={
              img
                ? t('Replace picture for {name}', { name })
                : t('Add a picture for {name}', { name })
            }
            disabled={busy}
            // A new picture covers the whole wall (ADR-146, G-284).
            onPress={() => void pick((r) => set(r.color, r.image))}
          />
        </View>
      )}
      {img && !uri && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(
            'The picture {file} is not on this device. Its average colour is shown; add the picture again to see it.',
            { file: img.name },
          )}
        </Text>
      )}
      {held && (
        <Button
          label={drawing ? t('Drawing the wall…') : t("Use the model's wall as background")}
          name={t("Use the model's wall as background for {name}", { name })}
          disabled={drawing || busy}
          onPress={() => void fromModel(held)}
        />
      )}
      {!!problem && <Text style={styles.warning}>{problem}</Text>}
      {img && rect && (
        <>
          <Text style={styles.note}>
            {t('Covers: {rect}', { rect: rectLabel(rect) })}
            {img.straighten ? t(' · straightened') : ''}
          </Text>
          <View style={styles.wrap}>
            {(
              [
                ['x', t('From left'), -MAX_TILE],
                ['y', t('From floor'), -MAX_TILE],
                ['w', t('Width'), 1],
                ['h', t('Height'), 1],
              ] as const
            ).map(([key, label, min]) => (
              <NumberField
                key={key}
                of={t('Picture on {name}', { name })}
                label={label}
                value={rect[key]}
                onSet={(v) =>
                  v < min || v > MAX_TILE
                    ? change({
                        ok: false,
                        errors: [t('Enter a number from {min} to {max}.', { min, max: MAX_TILE })],
                      })
                    : set(f!.colour, { ...img, fit: { ...rect, [key]: v } })
                }
              />
            ))}
          </View>
          <View style={styles.wrap}>
            <Button
              label={t('Fill wall')}
              disabled={!img.fit}
              onPress={() => {
                const { fit: _fit, ...rest } = img;
                void _fit;
                set(f!.colour, rest);
              }}
            />
            <Button
              label={t('Straighten photo')}
              name={t('Straighten photo on {name}', { name })}
              disabled={!uri}
              on={straightening}
              onPress={() => setStraightening(!straightening)}
            />
          </View>
          {straightening && uri && (
            <Straighten
              wallName={name}
              uri={uri}
              size={pictureSize(img.id)!}
              corners={img.straighten}
              onClose={() => setStraightening(false)}
              onApply={(corners) => {
                setStraightening(false);
                const { straighten: _s, ...rest } = img;
                void _s;
                set(f!.colour, corners ? { ...rest, straighten: corners } : rest);
              }}
            />
          )}
          <Text style={styles.note}>
            {t('Move and stretch it on the wall in 3D with Adjust wall picture.')}
          </Text>
        </>
      )}
    </View>
  );
}

const clampUnit = (v: number) => Math.min(PHOTO_UNITS, Math.max(0, Math.round(v)));

/** The photo with the wall's four corners on it, dragged or moved by buttons (ADR-146). */
function Straighten(props: {
  wallName: string;
  uri: string;
  size: { width: number; height: number };
  corners?: [Pt, Pt, Pt, Pt];
  onApply: (corners: [Pt, Pt, Pt, Pt] | undefined) => void;
  onClose: () => void;
}) {
  const { styles, colours } = useProjectTheme();
  const [q, setQ] = useState<[Pt, Pt, Pt, Pt]>(props.corners ?? DEFAULT_CORNERS);
  const [picked, setPicked] = useState(0);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const names = [
    t('Bottom-left corner of the wall'),
    t('Bottom-right corner of the wall'),
    t('Top-right corner of the wall'),
    t('Top-left corner of the wall'),
  ];
  const put = (k: number, p: Pt) =>
    setQ((now) => now.map((old, i) => (i === k ? p : old)) as [Pt, Pt, Pt, Pt]);
  const touch = (x: number, y: number) => {
    if (box.width && box.height)
      put(picked, [
        clampUnit((x / box.width) * PHOTO_UNITS),
        clampUnit((y / box.height) * PHOTO_UNITS),
      ]);
  };
  const ok = isQuad(q);
  return (
    <View style={local.block}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Straighten the photo on {wall}', { wall: props.wallName })}
      </Text>
      <Text style={styles.note}>
        {t('Choose a corner, then tap or drag on the photo, or use the arrow buttons.')}
      </Text>
      <View style={styles.wrap}>
        {names.map((n, i) => (
          <Button
            key={n}
            label={String(i + 1)}
            name={n}
            on={picked === i}
            onPress={() => setPicked(i)}
          />
        ))}
      </View>
      <Text style={styles.note}>{names[picked]}</Text>
      <View
        style={{ width: '100%', aspectRatio: props.size.width / props.size.height }}
        onLayout={(e) => setBox(e.nativeEvent.layout)}
      >
        <Image
          source={{ uri: props.uri }}
          style={StyleSheet.absoluteFill}
          accessibilityLabel={t('Photo on {wall}', { wall: props.wallName })}
        />
        {q.map(([x, y], i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[
              local.handle,
              {
                left: `${(x / PHOTO_UNITS) * 100}%`,
                top: `${(y / PHOTO_UNITS) * 100}%`,
                borderColor: ok ? colours.accent : colours.error,
                backgroundColor: i === picked ? colours.accent : colours.card,
              },
            ]}
          />
        ))}
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => touch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
          onResponderMove={(e) => touch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        />
      </View>
      <View style={styles.wrap}>
        {(
          [
            ['←', t('Move the corner left'), -50, 0],
            ['→', t('Move the corner right'), 50, 0],
            ['↑', t('Move the corner up'), 0, -50],
            ['↓', t('Move the corner down'), 0, 50],
          ] as const
        ).map(([label, name, dx, dy]) => (
          <Button
            key={label}
            label={label}
            name={name}
            onPress={() =>
              put(picked, [clampUnit(q[picked]![0] + dx), clampUnit(q[picked]![1] + dy)])
            }
          />
        ))}
      </View>
      {!ok && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("The corners cross or lie in a line. Put them on the wall's four corners in order.")}
        </Text>
      )}
      <View style={styles.wrap}>
        <Button label={t('Apply')} disabled={!ok} onPress={() => props.onApply(q)} />
        <Button label={t('Reset')} onPress={() => props.onApply(undefined)} />
        <Button label={t('Cancel')} onPress={props.onClose} />
      </View>
    </View>
  );
}

export function FloorBackground(props: { project: Project; room: Room; change: CommitChange }) {
  const { styles } = useProjectTheme();
  const { project, room, change } = props;
  const f = room.floor;
  const img = f?.image;
  const [want, setWant] = useState(false);
  const { busy, problem, setProblem, pick } = usePick();
  const kind: Kind = img || want ? 'picture' : f ? 'colour' : 'none';
  const uri = img && pictureUri(img.id);
  return (
    <View style={styles.card}>
      <Choice<Kind>
        label={t('Floor background')}
        value={kind}
        options={kinds()}
        onChange={(v) => {
          setProblem({ text: '' });
          setWant(v === 'picture');
          if (v === 'none') change(setFloor(project, undefined));
          else if (v === 'colour') change(setFloor(project, { colour: f?.colour ?? FLOOR_GREY }));
        }}
      />
      {kind === 'colour' && f && (
        <ColourRow
          of={t('Floor')}
          value={f.colour}
          onChange={(colour) => change(setFloor(project, { colour }))}
        />
      )}
      {kind === 'picture' && (
        <View style={styles.wrap}>
          {uri && (
            <Image
              source={{ uri }}
              style={local.thumb}
              accessibilityLabel={t('Picture on the floor')}
            />
          )}
          <Button
            label={busy ? t('Preparing picture…') : img ? t('Replace picture') : t('Add a picture')}
            name={img ? t('Replace picture for the floor') : t('Add a picture for the floor')}
            disabled={busy}
            onPress={() =>
              void pick((r) => change((p) => setFloor(p, { colour: r.color, image: r.image })))
            }
          />
        </View>
      )}
      {img && !uri && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(
            'The picture {file} is not on this device. Its average colour is shown; add the picture again to see it.',
            { file: img.name },
          )}
        </Text>
      )}
      {!!problem && <Text style={styles.error}>{problem}</Text>}
    </View>
  );
}

export function PlanPictureSection(props: {
  project: Project;
  change: CommitChange;
  scaling: boolean;
  onScale: () => void;
}) {
  const { styles } = useProjectTheme();
  const { project, change } = props;
  const pp = project.planPicture;
  const { busy, problem, pick } = usePick();
  const set = (next: PlanPicture | undefined) => change((p) => setPlanPicture(p, next));
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Plan picture')}
      </Text>
      {!pp ? (
        <Button
          label={busy ? t('Preparing picture…') : t('Add a plan picture')}
          disabled={busy}
          onPress={() => void pick((r) => set(newPlanPicture(r.image.id, r.image.name, r.width)))}
        />
      ) : (
        <>
          <Text style={styles.note}>{pp.name}</Text>
          <Button label={t('Set the scale')} on={props.scaling} onPress={props.onScale} />
          <Text style={styles.note}>
            {t('Tap a corner of the plan, then the other end of a wall you know.')}
          </Text>
          <NumberField
            label={t('Known length')}
            value={pp.length}
            onSet={(length) =>
              length < 1 || length > 100_000
                ? change({
                    ok: false,
                    errors: [t('Enter a number from {min} to {max}.', { min: 1, max: 100_000 })],
                  })
                : set({ ...pp, length })
            }
          />
          <Button
            label={t('Show the plan picture')}
            toggle
            on={!pp.hidden}
            onPress={() => {
              const { hidden: _h, ...rest } = pp;
              void _h;
              set(pp.hidden ? rest : { ...rest, hidden: true });
            }}
          />
          <Button
            label={t('Remove the plan picture')}
            onPress={() =>
              confirm(t('Remove the plan picture? The room stays.'), t('Remove'), () =>
                set(undefined),
              )
            }
          />
        </>
      )}
      {!!problem && <Text style={styles.error}>{problem}</Text>}
    </View>
  );
}

/** A room read from a 3D model file of it, which then gives each wall its picture. */
export function RoomFromModel(props: { project: Project; change: CommitChange }) {
  const { styles } = useProjectTheme();
  const { project, change } = props;
  const [busy, setBusy] = useState('');
  const [lines, setLines] = useState<{ all: string[]; error: boolean }>({ all: [], error: false });
  useAnnounce(lines.all.join(' '), lines);
  const [found, setFound] = useState<Scan>();
  const room = project.room;
  const held = room && heldScanFor(project.id, room);
  const fail = (all: string[]) => setLines({ all, error: true });
  const read = async () => {
    try {
      const picked = await getDocumentAsync({ copyToCacheDirectory: true });
      if (picked.canceled) return;
      const asset = picked.assets[0]!;
      const file = new File(asset.uri);
      setBusy(t('Reading the model…'));
      setFound(undefined);
      setLines({ all: [], error: false });
      try {
        if (file.size > MODEL_LIMITS.bytes)
          return fail([
            t('{name} is {size} MB; the limit is {limit} MB.', {
              name: asset.name,
              size: (file.size / 1024 / 1024).toFixed(1),
              limit: MODEL_LIMITS.bytes / 1024 / 1024,
            }),
          ]);
        const scan = await scanRoom(await file.bytes(), asset.name);
        if (!scan.ok) return fail(scan.problems);
        setFound(scan);
        setLines({ all: scan.warnings, error: false });
      } finally {
        try {
          file.delete();
        } catch {
          // The system clears its cache itself.
        }
        setBusy('');
      }
    } catch {
      setBusy('');
      fail([t('The file could not be opened.')]);
    }
  };
  const takeRoom = (scan: Scan) => {
    const apply = () => {
      if (!change(setRoom(project, scan.room))) return;
      holdScan(project.id, scan);
      setFound(undefined);
    };
    if (!room) return apply();
    confirm(
      t(
        'Replace the room with the one from the 3D model? Its doors, windows, outlets and backgrounds go too. The pieces stay.',
      ),
      t('Replace the room'),
      apply,
    );
  };
  /** Each wall in turn takes its picture from the held model. */
  const drawAll = async (scan: Scan, at: Room) => {
    const problems: string[] = [];
    const drawn: { wall: number; colour: string; image: WallImage }[] = [];
    for (let wall = 0; wall < at.outline.length; wall++) {
      setBusy(t('Drawing wall {n} of {total}…', { n: wall + 1, total: at.outline.length }));
      const r = await drawWall(scan, at, wall);
      if (!r.ok) {
        problems.push(`${t('Wall {n}', { n: wall + 1 })}: ${r.problem}`);
        continue;
      }
      drawn.push({ wall, colour: r.color, image: r.image });
      if (r.note) problems.push(r.note);
    }
    setBusy('');
    // One change, one undo step, on the project as it is now.
    if (drawn.length)
      change((p) => {
        let next = p;
        for (const { wall, colour, image } of drawn) {
          const c = setWallFinish(next, wall, { colour, image });
          if (c.ok) next = c.project;
          else problems.push(...c.errors);
        }
        return { ok: true, project: next };
      });
    setLines({ all: problems, error: problems.length > 0 });
  };
  return (
    <View style={styles.card}>
      <Button
        label={busy || t('Room from a 3D model')}
        disabled={!!busy}
        onPress={() => void read()}
      />
      {found && (
        <>
          <Text style={styles.note}>
            {t('Found {n} walls, {h} mm high, {doors} doors and {windows} windows.', {
              n: found.room.outline.length,
              h: found.room.height,
              doors: found.openings.doors,
              windows: found.openings.windows,
            })}
          </Text>
          <View style={styles.wrap}>
            <Button label={t('Use this room')} onPress={() => takeRoom(found)} />
            <Button label={t('Cancel')} onPress={() => setFound(undefined)} />
          </View>
        </>
      )}
      {held && room && (
        <Button
          label={t('Draw all walls from the model')}
          disabled={!!busy}
          onPress={() => void drawAll(held, room)}
        />
      )}
      {lines.all.map((line, i) => (
        <Text key={i} style={lines.error ? styles.error : styles.warning}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const local = StyleSheet.create({
  block: { gap: 8 },
  swatch: { borderRadius: 10, padding: 3 },
  thumb: { width: 64, height: 48, borderRadius: 6 },
  handle: {
    position: 'absolute',
    width: 22,
    height: 22,
    marginLeft: -11,
    marginTop: -11,
    borderRadius: 11,
    borderWidth: 3,
  },
});
