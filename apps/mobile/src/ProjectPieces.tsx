// The pieces of a project (ADR-326): the plan, the list, the chosen piece's place in the room and Add a piece. A piece
// is dragged on the plan, and every drag has buttons and typed fields here (ADR-093).
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DEFAULT_MOUNT_HEIGHT, templates, upgradeDesign } from '@furniture-builder/core/design';
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { groupOf, sameIds } from '@furniture-builder/core/selection';
import type { ProjectTemplate } from '@furniture-builder/core/projectTemplate';
import { newerCount, newerText } from '@furniture-builder/core/templateRevision';
import { modelDrop } from '@furniture-builder/core/drag3d';
import { moveModelTo } from '@furniture-builder/core/modelPlace';
import { MOVE_TO_ACTIONS, moveToOptions } from '@furniture-builder/core/moveTo';
import type { Project, ProjectItem } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { isLocked, placementBases, rotationOf } from '@furniture-builder/core/projectMove';
import { leftNeighbour } from '@furniture-builder/core/projectRuns';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { CatalogPick } from './CatalogPick';
import { phone } from './device';
import { insertInto, moveSelection } from './pieceOps';
import { ProjectPieceActions } from './ProjectPieceActions';
import { ProjectGroups, ProjectSelection } from './ProjectSelection';
import { TvWalls, useTvWalls } from './ReadyMade';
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
import { moveToLabel } from './moveLabels';
import { dragGhost, pieceDrop } from './planDrag';
import { Choice, confirm, NameForm, NumberField, useProjectTheme } from './projectFields';
import { ProjectPieceExtras } from './ProjectPieceExtras';
import { ProjectModels } from './ProjectModels';
import { ProjectPlan } from './ProjectPlan';
import { PieceSettingRows } from './ProjectSettingsTab';

type Placed = 'floor' | 'wall' | 'above' | 'free';

export function ProjectPieces(props: {
  project: Project;
  model: ProjectModel;
  change: (c: Change) => boolean;
  /** Opens a piece's own editor or its wizard, or the wizard for a new piece. */
  onEdit: (id: string | undefined, kind: 'draw' | 'wizard') => void;
}) {
  const { colours, styles } = useProjectTheme();
  const { project, model, change } = props;
  const [chosen, setIds] = useState<string[]>([]);
  const [multi, setMulti] = useState(false);
  // What is gone (removed, undone) is no longer chosen.
  const ids = chosen.filter(
    (id) => project.items.some((i) => i.id === id) || project.models?.some((m) => m.id === id),
  );
  const selected = ids.length === 1 ? ids[0] : undefined;
  const setSelected = (id: string | undefined) => setIds(id ? [id] : []);
  /** A tap on a piece: in Select mode it joins or leaves; else a group is chosen first, then the piece (ADR-097). */
  const tap = (id: string) => {
    if (multi) return setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    const group = groupOf(project, id);
    if (group && !sameIds(ids, group.itemIds) && !(ids.length === 1 && ids[0] === id))
      return setIds([id, ...group.itemIds.filter((x) => x !== id)]);
    setSelected(ids.length === 1 && ids[0] === id ? undefined : id);
  };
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
        also={ids}
        onSelect={tap}
        onModel={multi ? tap : undefined}
        preview={problem.chosen?.preview}
        drag={{
          allow: ['piece', 'model'],
          ghost: (hit, from, to) => dragGhost(project, model, hit, from, to, snap, ids),
          onDrop: (hit, from, to) => {
            if (hit.kind === 'model') {
              const drop = modelDrop(project, model.pieces, hit.id, from, to, snap);
              if (drop) change(commit(project, moveModelTo(project, hit.id, drop.position)));
              return;
            }
            if (hit.kind !== 'piece') return;
            const together = ids.length > 1 && ids.includes(hit.id);
            if (!together) setSelected(hit.id);
            const drop = pieceDrop(project, model, hit.id, from, to, snap);
            if (!drop) return;
            change(
              together
                ? moveSelection(project, ids, drop.dx, drop.dz, drop.snapped)
                : movePiece(project, hit.id, drop.dx, drop.dz, drop.snapped),
            );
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
        <Button
          label={t('Add a piece')}
          on={adding}
          expanded={adding}
          onPress={() => setAdding(!adding)}
        />
        <Button label={t('Snap')} toggle on={snap} onPress={() => setSnap(!snap)} />
        <Button label={t('Clearances')} toggle on={zones} onPress={() => setZones(!zones)} />
        {!!project.items.length && (
          <Button label={t('Select')} toggle on={multi} onPress={() => setMulti(!multi)} />
        )}
      </View>
      {multi && !!project.models?.length && (
        <View style={styles.wrap}>
          {project.models.map((m) => (
            <Button
              key={m.id}
              label={m.name}
              toggle
              on={ids.includes(m.id)}
              onPress={() => tap(m.id)}
            />
          ))}
        </View>
      )}
      {ids.length > 1 && (
        <ProjectSelection
          project={project}
          model={model}
          ids={ids}
          setIds={setIds}
          change={change}
        />
      )}
      <NewerNote project={project} />
      {adding && (
        <AddList
          project={project}
          onAdd={add}
          onWizard={() => props.onEdit(undefined, 'wizard')}
          onInsert={(c) => {
            if (change(c)) setAdding(false);
          }}
        />
      )}
      {!project.items.length && (
        <Text style={styles.note}>
          {t('No pieces yet. Add a cabinet, a corner unit or a desk to start.')}
        </Text>
      )}
      {project.items.map((i, n) => {
        const b = model.pieces.find((p) => p.item.id === i.id)?.bounds;
        const name = `${n + 1}. ${i.quantity > 1 ? `${i.quantity} × ` : ''}${tr(i.design.name)}`;
        return (
          <View key={i.id} style={[styles.card, ids.includes(i.id) && styles.on]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: i.id === selected, selected: ids.includes(i.id) }}
              android_ripple={{ color: colours.line }}
              onPress={() => {
                setPlacing(false);
                tap(i.id);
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
                model={model}
                onSelect={setSelected}
                onEdit={(kind) => props.onEdit(i.id, kind)}
              />
            )}
          </View>
        );
      })}
      <ProjectGroups project={project} ids={ids} setIds={setIds} change={change} />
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
  model: ProjectModel;
  onSelect: (id: string) => void;
  onEdit: (kind: 'draw' | 'wizard') => void;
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
      <ProjectPieceActions
        project={project}
        model={props.model}
        item={item}
        change={change}
        onSelect={props.onSelect}
        onEdit={props.onEdit}
      />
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

/** "2 pieces have a newer template" (ADR-096). */
function NewerNote({ project }: { project: Project }) {
  const { styles } = useProjectTheme();
  const [locals] = useState(() => {
    try {
      return phone.templates();
    } catch {
      return [];
    }
  });
  const n = useMemo(
    () => newerCount(project.items, catalogFamilies, locals),
    [project.items, locals],
  );
  if (!n) return null;
  return (
    <Text
      style={styles.note}
    >{`${newerText(n)}. ${t('Select one to keep it or replace it.')}`}</Text>
  );
}

/**
 * The templates, the saved pieces and the imported piece templates, a catalog item, a new piece from the wizard, or a
 * whole project template; a copy goes into the project.
 */
function AddList(props: {
  project: Project;
  onAdd: (design: Design, libraryId?: string) => void;
  onWizard: () => void;
  onInsert: (c: Change) => void;
}) {
  const { styles } = useProjectTheme();
  const library = useMemo(() => phone.load(), []);
  const [from, setFrom] = useState<'catalog' | 'project'>();
  const tvWalls = useTvWalls('');
  const own = library.templates.flatMap((x) =>
    x.family.variants.flatMap(({ id, name, design }) =>
      design ? [{ key: `${x.id}/${id}`, label: `${tr(x.family.name)}, ${tr(name)}`, design }] : [],
    ),
  );
  const [rooms] = useState(() => {
    try {
      return phone.projectTemplates().flatMap((r) => (r.template ? [r] : []));
    } catch {
      return [];
    }
  });
  const insert = (tpl: ProjectTemplate) => props.onInsert(insertInto(props.project, tpl));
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
      <View style={styles.wrap}>
        <Button
          label={t('From the catalog')}
          on={from === 'catalog'}
          onPress={() => setFrom(from === 'catalog' ? undefined : 'catalog')}
        />
        <Button label={t('New piece')} onPress={props.onWizard} />
        <Button
          label={t('Insert a project template')}
          on={from === 'project'}
          onPress={() => setFrom(from === 'project' ? undefined : 'project')}
        />
      </View>
      {from === 'catalog' && (
        <CatalogPick into={tr(props.project.name)} onPick={(d) => props.onAdd(d)} />
      )}
      {from === 'project' && (
        <>
          {!rooms.length && <Text style={styles.note}>{t('No project templates yet.')}</Text>}
          {rooms.map((r) => (
            <Button
              key={r.key}
              label={t('Insert {name}', { name: tr(r.name) })}
              onPress={() => insert({ ...r.template!, name: tr(r.name) })}
            />
          ))}
          <TvWalls walls={tvWalls} into={{ name: tr(props.project.name), add: insert }} />
        </>
      )}
    </View>
  );
}
