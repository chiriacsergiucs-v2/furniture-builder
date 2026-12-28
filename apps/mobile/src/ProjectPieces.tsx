// The pieces of a project (ADR-326): the plan, the list, the chosen piece's place in the room and Add a piece. A piece
// is dragged on the plan, and every drag has buttons and typed fields here (ADR-093).
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DEFAULT_MOUNT_HEIGHT, templates, upgradeDesign } from '@furniture-builder/core/design';
import { modelDrop } from '@furniture-builder/core/drag3d';
import { moveModelTo } from '@furniture-builder/core/modelPlace';
import { MOVE_TO_ACTIONS, moveToOptions, type MoveToAction } from '@furniture-builder/core/moveTo';
import type { Project, ProjectItem } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { isLocked, placementBases, rotationOf } from '@furniture-builder/core/projectMove';
import { leftNeighbour } from '@furniture-builder/core/projectRuns';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { phone } from './device';
import { ProjectProblems, useProblemRepairs } from './ProjectProblems';
import {
  addPiece,
  commit,
  copyPiece,
  gapPiece,
  hangPiece,
  lockPiece,
  movePiece,
  patchPiece,
  placePiece,
  removePiece,
  renamePiece,
  rotatePiece,
  sendPiece,
  turnPiece,
  type Change,
} from './projectEdit';
import { dragGhost, pieceDrop } from './planDrag';
import { Choice, confirm, NameForm, NumberField, useProjectTheme } from './projectFields';
import { ProjectPieceExtras } from './ProjectPieceExtras';
import { ProjectModels } from './ProjectModels';
import { ProjectPlan } from './ProjectPlan';
import { PieceSettingRows } from './ProjectSettingsTab';

type Placed = 'floor' | 'wall' | 'above' | 'free';

export const moveToLabel = (a: MoveToAction): string =>
  ({
    wall: t('To wall'),
    left: t('To left piece'),
    right: t('To right piece'),
    corner: t('Into corner'),
    centre: t('Centre'),
    ceiling: t('To ceiling'),
    down: t('Down'),
    alignTopLeft: t('Align top ←'),
    alignTopRight: t('Align top →'),
    alignFrontLeft: t('Align front ←'),
    alignFrontRight: t('Align front →'),
  })[a];

export function ProjectPieces(props: {
  project: Project;
  model: ProjectModel;
  change: (c: Change) => boolean;
}) {
  const { colours, styles } = useProjectTheme();
  const { project, model, change } = props;
  const [selected, setSelected] = useState<string>();
  const [placing, setPlacing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [snap, setSnap] = useState(true);
  const [zones, setZones] = useState(false);
  const item = project.items.find((i) => i.id === selected);
  const problem = useProblemRepairs(project, model);
  const add = (design: Design, libraryId?: string) => {
    const c = addPiece(project, design, libraryId);
    if (!change(c) || !c.ok) return;
    setSelected(c.project.items.at(-1)!.id);
    setAdding(false);
  };
  return (
    <>
      <ProjectPlan
        zones={zones}
        room={project.room}
        model={model}
        selected={selected}
        onSelect={setSelected}
        preview={problem.chosen?.preview}
        drag={{
          allow: ['piece', 'model'],
          ghost: (hit, from, to) => dragGhost(project, model, hit, from, to, snap),
          onDrop: (hit, from, to) => {
            if (hit.kind === 'model') {
              const drop = modelDrop(project, model.pieces, hit.id, from, to, snap);
              if (drop) change(commit(project, moveModelTo(project, hit.id, drop.position)));
              return;
            }
            if (hit.kind !== 'piece') return;
            setSelected(hit.id);
            const drop = pieceDrop(project, model, hit.id, from, to, snap);
            if (drop) change(movePiece(project, hit.id, drop.dx, drop.dz, drop.snapped));
          },
        }}
        onPoint={
          placing && item
            ? (x, z) => {
                change(placePiece(project, item.id, x, z));
                setPlacing(false);
              }
            : undefined
        }
      />
      {!!project.items.length && (
        <Text style={styles.note}>
          {t('Drag a piece on the plan to move it, or choose it and use its buttons.')}
        </Text>
      )}
      <View style={styles.wrap}>
        <Button label={t('Add a piece')} on={adding} onPress={() => setAdding(!adding)} />
        <Button label={t('Snap')} toggle on={snap} onPress={() => setSnap(!snap)} />
        <Button label={t('Clearances')} toggle on={zones} onPress={() => setZones(!zones)} />
      </View>
      {adding && <AddList onAdd={add} />}
      {!project.items.length && (
        <Text style={styles.note}>
          {t('No pieces yet. Add a cabinet, a corner unit or a desk to start.')}
        </Text>
      )}
      {project.items.map((i, n) => {
        const b = model.pieces.find((p) => p.item.id === i.id)?.bounds;
        const name = `${n + 1}. ${i.quantity > 1 ? `${i.quantity} × ` : ''}${tr(i.design.name)}`;
        return (
          <View key={i.id} style={[styles.card, i.id === selected && styles.on]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: i.id === selected }}
              android_ripple={{ color: colours.line }}
              onPress={() => {
                setPlacing(false);
                setSelected(i.id === selected ? undefined : i.id);
              }}
            >
              <Text style={styles.name}>{name}</Text>
              {b && (
                <Text style={styles.note}>
                  {t('{w} × {h} × {d} mm', { w: b.w, h: b.h, d: b.d })}
                </Text>
              )}
            </Pressable>
            {i.id === selected && (
              <Piece
                project={project}
                item={i}
                change={change}
                placing={placing}
                onPlacing={() => setPlacing(!placing)}
              />
            )}
          </View>
        );
      })}
      <ProjectProblems
        project={project}
        model={model}
        problem={problem}
        change={change}
        onSelect={setSelected}
      />
      <ProjectModels project={project} model={model} change={change} />
    </>
  );
}

function Piece(props: {
  project: Project;
  item: ProjectItem;
  change: (c: Change) => boolean;
  placing: boolean;
  onPlacing: () => void;
}) {
  const { styles } = useProjectTheme();
  const { project, item, change } = props;
  const [step, setStep] = useState<'10' | '100'>('100');
  const [naming, setNaming] = useState(false);
  const id = item.id;
  const name = tr(item.design.name);
  const pos = item.position;
  const pl = item.placement;
  const kind: Placed = pl?.kind ?? 'free';
  const bases = useMemo(() => placementBases(project, id), [project, id]);
  const left = useMemo(() => leftNeighbour(project, id), [project, id]);
  const options = useMemo(() => moveToOptions(project, id), [project, id]);
  const setPlacement = (next: Placed) => {
    if (next === 'free') change(patchPiece(project, id, { placement: undefined }));
    else if (next === 'floor') change(patchPiece(project, id, { placement: { kind: 'floor' } }));
    else if (next === 'wall')
      change(
        patchPiece(project, id, {
          placement: { kind: 'wall', height: pos.y > 0 ? pos.y : DEFAULT_MOUNT_HEIGHT },
        }),
      );
    else if (bases[0])
      change(
        patchPiece(project, id, {
          placement: { kind: 'above', baseId: bases[0].id, gap: 0, offsetX: 0 },
        }),
      );
  };
  const s = Number(step);
  const moves: [string, string, number, number][] = [
    ['←', t('Move left'), -s, 0],
    ['→', t('Move right'), s, 0],
    ['↑', t('Move towards the back'), 0, -s],
    ['↓', t('Move forward'), 0, s],
  ];
  return (
    <>
      {naming ? (
        <NameForm
          label={t('Name of this piece')}
          initial={name}
          save={t('Save')}
          onSave={(v) => {
            if (change(renamePiece(project, id, v))) setNaming(false);
          }}
          onCancel={() => setNaming(false)}
        />
      ) : (
        <View style={styles.wrap}>
          <Button
            label={t('Rename')}
            name={t('Rename {name}', { name })}
            onPress={() => setNaming(true)}
          />
          <Button
            label={t('Duplicate')}
            name={t('Duplicate {name}', { name })}
            onPress={() => change(copyPiece(project, id))}
          />
          <Button
            label={t('Lock')}
            toggle
            on={isLocked(item)}
            onPress={() => change(lockPiece(project, id, !isLocked(item)))}
          />
          <Button
            label={t('Remove')}
            name={t('Remove {name}', { name })}
            onPress={() =>
              confirm(
                t('Remove “{name}” from this project? Undo brings it back.', { name }),
                t('Remove'),
                () => change(removePiece(project, id)),
              )
            }
          />
        </View>
      )}
      <NumberField
        label={t('Quantity')}
        value={item.quantity}
        onSet={(quantity) => change(patchPiece(project, id, { quantity }))}
      />
      <PieceSettingRows project={project} item={item} change={change} />
      <ProjectPieceExtras project={project} item={item} change={change} />
      <Choice
        label={t('Move by, mm')}
        value={step}
        onChange={setStep}
        options={[
          { value: '10', label: '10' },
          { value: '100', label: '100' },
        ]}
      />
      <View style={styles.wrap}>
        {moves.map(([label, spoken, dx, dz]) => (
          <Button
            key={label}
            label={label}
            name={spoken}
            onPress={() => change(movePiece(project, id, dx, dz))}
          />
        ))}
        <Button label={t('Place on the plan')} on={props.placing} onPress={props.onPlacing} />
      </View>
      <View style={styles.wrap}>
        <Button label={t('Turn left')} onPress={() => change(turnPiece(project, id, -1))} />
        <Button label={t('Turn right')} onPress={() => change(turnPiece(project, id, 1))} />
      </View>
      <View style={styles.wrap}>
        <NumberField
          label={t('From left')}
          value={pos.x}
          onSet={(x) => change(patchPiece(project, id, { position: { ...pos, x } }))}
        />
        <NumberField
          label={t('From back')}
          value={pos.z}
          onSet={(z) => change(patchPiece(project, id, { position: { ...pos, z } }))}
        />
        <NumberField
          label={t('Rotation (°)')}
          value={rotationOf(item)}
          onSet={(deg) => change(rotatePiece(project, id, deg))}
        />
      </View>
      <Choice<Placed>
        label={t('Placed')}
        value={kind}
        onChange={setPlacement}
        options={[
          { value: 'floor', label: t('Floor') },
          { value: 'wall', label: t('Wall') },
          ...(bases.length ? [{ value: 'above' as const, label: t('On a piece') }] : []),
          { value: 'free', label: t('Anywhere') },
        ]}
      />
      {pl?.kind === 'wall' && (
        <NumberField
          label={t('Underside above the floor')}
          value={pl.height}
          onSet={(v) => change(hangPiece(project, id, v))}
        />
      )}
      {pl?.kind === 'above' && (
        <>
          <Choice
            label={t('On or above')}
            value={pl.baseId}
            onChange={(baseId) => change(patchPiece(project, id, { placement: { ...pl, baseId } }))}
            options={bases.map((b) => ({ value: b.id, label: tr(b.design.name) }))}
          />
          <View style={styles.wrap}>
            <NumberField
              label={t('Gap above it')}
              value={pl.gap}
              onSet={(gap) => change(patchPiece(project, id, { placement: { ...pl, gap } }))}
            />
            <NumberField
              label={t('From its left edge')}
              value={pl.offsetX}
              onSet={(offsetX) =>
                change(patchPiece(project, id, { placement: { ...pl, offsetX } }))
              }
            />
          </View>
        </>
      )}
      {!pl && (
        <NumberField
          label={t('Above floor')}
          value={pos.y}
          onSet={(y) => change(patchPiece(project, id, { position: { ...pos, y } }))}
        />
      )}
      {pl?.kind !== 'above' && left && (
        <NumberField
          label={t('Gap to {name} on the left', { name: tr(left.item.design.name) })}
          value={left.gap}
          onSet={(gap) => change(gapPiece(project, id, gap))}
        />
      )}
      <View style={styles.wrap}>
        {MOVE_TO_ACTIONS.filter((a) => !options[a]).map((a) => (
          <Button
            key={a}
            label={moveToLabel(a)}
            onPress={() => change(sendPiece(project, id, a))}
          />
        ))}
      </View>
    </>
  );
}

/** The templates, the saved pieces and the imported piece templates; a copy goes into the project. */
function AddList(props: { onAdd: (design: Design, libraryId?: string) => void }) {
  const { styles } = useProjectTheme();
  const library = useMemo(() => phone.load(), []);
  const own = library.templates.flatMap((x) =>
    x.family.variants.flatMap(({ id, name, design }) =>
      design ? [{ key: `${x.id}/${id}`, label: `${tr(x.family.name)}, ${tr(name)}`, design }] : [],
    ),
  );
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Start from')}
      </Text>
      <View style={styles.wrap}>
        {templates.map((x) => (
          <Button key={x.id} label={tr(x.name)} onPress={() => props.onAdd(x.create())} />
        ))}
        {own.map((x) => (
          <Button
            key={x.key}
            label={x.label}
            onPress={() => props.onAdd(upgradeDesign(x.design))}
          />
        ))}
      </View>
      {library.designs.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('Your saved pieces')}
        </Text>
      )}
      <View style={styles.wrap}>
        {library.designs.map((d) => (
          <Button key={d.id} label={tr(d.name)} onPress={() => props.onAdd(d, d.id)} />
        ))}
      </View>
    </View>
  );
}
