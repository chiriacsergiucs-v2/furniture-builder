// Several pieces chosen (web SelectionCard, ADR-097): what acts on the whole selection, and the project's groups.
// Every change is one undo step, through `commit`.
import { pieceName } from '@furniture-builder/core/project';
import { connectionCheck, isConnected } from '@furniture-builder/core/connections';
import { commonPanelCheck } from '@furniture-builder/core/common';
import { groupSizeFields, type WidthSplit } from '@furniture-builder/core/groupSize';
import { MOVE_TO_ACTIONS, moveToOptions } from '@furniture-builder/core/moveTo';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { groupOf, sameIds } from '@furniture-builder/core/selection';
import { sharedSideCheck } from '@furniture-builder/core/shared';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './Button';
import {
  alignSelected,
  commonPanel,
  connectPieces,
  distributeSelected,
  duplicateSelected,
  groupSelected,
  hangSelected,
  mirrorSelected,
  moveSelection,
  nameGroup,
  pieceIdsOf,
  removeSelected,
  sendSelected,
  sharedSides,
  sizeGroup,
  turnSelected,
  ungroupGroup,
} from './pieceOps';
import type { Change } from './projectEdit';
import { Choice, confirm, NameForm, NumberField, useProjectTheme } from './projectFields';
import { moveToLabel } from './moveLabels';

type Props = {
  project: Project;
  model: ProjectModel;
  ids: string[];
  setIds: (ids: string[]) => void;
  change: (c: Change) => boolean;
};

export function ProjectSelection({ project, model, ids, setIds, change }: Props) {
  const { styles } = useProjectTheme();
  const [step, setStep] = useState<'10' | '100'>('100');
  const pieces = pieceIdsOf(project, ids);
  const models = ids.length - pieces.length;
  const group = groupOf(project, ids[0]!);
  const isGroup = !!group && sameIds(group.itemIds, ids);
  const many = pieces.length >= 2;
  const first = pieces[0] ? tr(pieceName(project, pieces[0])) : '';
  const s = Number(step);
  const moves: [string, string, number, number][] = [
    ['←', t('Move left'), -s, 0],
    ['→', t('Move right'), s, 0],
    ['↑', t('Move towards the back'), 0, -s],
    ['↓', t('Move forward'), 0, s],
  ];
  // Move to is offered when it works for the whole block, as the web app hides what cannot.
  const options = useMemo(
    () => (pieces.length >= 2 ? moveToOptions(project, pieces) : undefined),
    // `ids` names the pieces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, ids],
  );
  const plans = useMemo(() => {
    if (pieces.length < 2) return undefined;
    return {
      top: commonPanelCheck(project, pieces, 'top').reason,
      bottom: commonPanelCheck(project, pieces, 'bottom').reason,
      shared: sharedSideCheck(project, pieces).reason,
    };
    // `ids` names the pieces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, ids]);
  const onCommon = (kind: 'top' | 'bottom') =>
    (project.common ?? []).some(
      (c) => c.kind === kind && pieces.every((x) => c.itemIds.includes(x)),
    );
  const sharedOn = (project.sharedSides ?? []).some((c) =>
    pieces.every((x) => c.itemIds.includes(x)),
  );
  const connected = pieces.length === 2 && isConnected(project, pieces[0]!, pieces[1]!);
  const noConnect =
    pieces.length === 2 && !connected
      ? connectionCheck(project, pieces[0]!, pieces[1]!, model.pieces).reason
      : null;

  return (
    <View style={[styles.card, styles.on]}>
      <Text accessibilityRole="header" style={styles.name}>
        {isGroup
          ? group.name
          : models
            ? t('{p|# piece|# pieces} and {m|# 3D model|# 3D models} selected', {
                p: pieces.length,
                m: models,
              })
            : t('{n} pieces selected', { n: ids.length })}
      </Text>
      {isGroup && (
        <GroupName
          key={group.id}
          name={group.name}
          onName={(v) => change(nameGroup(project, group.id, v))}
        />
      )}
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
            onPress={() => change(moveSelection(project, ids, dx, dz))}
          />
        ))}
      </View>
      <View style={styles.wrap}>
        <Button
          label={t('Turn 90° ↺')}
          name={t('Turn the selection 90° anticlockwise about its centre')}
          onPress={() => change(turnSelected(project, ids, 1))}
        />
        <Button
          label={t('Turn 90° ↻')}
          name={t('Turn the selection 90° clockwise about its centre')}
          onPress={() => change(turnSelected(project, ids, -1))}
        />
        <Button
          label={t('Duplicate')}
          onPress={() => {
            const r = duplicateSelected(project, ids);
            if (change(r.change) && r.ids.length) setIds(r.ids);
          }}
        />
        {many && (
          <Button
            label={t('Mirror')}
            name={t('Mirror the selection left to right')}
            onPress={() => change(mirrorSelected(project, ids))}
          />
        )}
        {isGroup ? (
          <Button label={t('Ungroup')} onPress={() => change(ungroupGroup(project, group.id))} />
        ) : (
          many && (
            <Button label={t('Group')} onPress={() => change(groupSelected(project, pieces))} />
          )
        )}
        <Button
          label={t('Remove')}
          onPress={() =>
            confirm(
              t('Remove these {n} pieces from this project? Undo brings them back.', {
                n: ids.length,
              }),
              t('Remove'),
              () => {
                if (change(removeSelected(project, ids))) setIds([]);
              },
            )
          }
        />
        <Button label={t('Clear selection')} onPress={() => setIds([])} />
      </View>
      {many && (
        <>
          <Text style={styles.head}>{t('Wall rail')}</Text>
          <View style={styles.wrap}>
            <Button
              label={t('Hang on wall rail')}
              onPress={() => change(hangSelected(project, pieces, true))}
            />
            <Button
              label={t('Stand on floor')}
              onPress={() => change(hangSelected(project, pieces, false))}
            />
          </View>
          <Text style={styles.head}>{t('Align to {name}:', { name: first })}</Text>
          <View style={styles.wrap}>
            {(
              [
                ['left', t('Left'), t('Align left')],
                ['centre', t('Centre'), t('Align centre')],
                ['right', t('Right'), t('Align right')],
                ['back', t('Back@@side'), t('Align back')],
                ['front', t('Front@@side'), t('Align front')],
                ['top', t('Top@@side'), t('Align top')],
                ['bottom', t('Bottom'), t('Align bottom')],
              ] as const
            ).map(([how, label, spoken]) => (
              <Button
                key={how}
                label={label}
                name={spoken}
                onPress={() => change(alignSelected(project, pieces, how))}
              />
            ))}
            {pieces.length >= 3 && (
              <Button
                label={t('Distribute evenly')}
                onPress={() => change(distributeSelected(project, pieces))}
              />
            )}
          </View>
          <Text style={styles.head}>
            {t('Move to, as one block, from the front of {name}:', { name: first })}
          </Text>
          <View style={styles.wrap}>
            {MOVE_TO_ACTIONS.filter((a) => !options?.[a]).map((a) => (
              <Button
                key={a}
                label={moveToLabel(a)}
                onPress={() => change(sendSelected(project, pieces, a))}
              />
            ))}
          </View>
          <Text style={styles.head}>{t('Common top, bottom and sides')}</Text>
          {(['top', 'bottom'] as const).map((kind) => {
            const on = onCommon(kind);
            const why = on ? null : plans?.[kind];
            return (
              <View key={kind}>
                <Button
                  label={kind === 'top' ? t('Common top') : t('Common bottom')}
                  toggle
                  on={on}
                  disabled={!!why}
                  onPress={() => change(commonPanel(project, pieces, kind, !on))}
                />
                {!!why && <Text style={styles.note}>{why}</Text>}
              </View>
            );
          })}
          <Button
            label={t('Shared sides')}
            toggle
            on={sharedOn}
            disabled={!sharedOn && !!plans?.shared}
            onPress={() => change(sharedSides(project, pieces, !sharedOn))}
          />
          {!sharedOn && !!plans?.shared && <Text style={styles.note}>{plans.shared}</Text>}
        </>
      )}
      {pieces.length === 2 && (
        <>
          <Button
            label={t('Connected')}
            toggle
            on={connected}
            disabled={!!noConnect}
            onPress={() => change(connectPieces(project, pieces[0]!, pieces[1]!, !connected))}
          />
          {!!noConnect && <Text style={styles.note}>{noConnect}</Text>}
        </>
      )}
      {isGroup && <GroupSize project={project} ids={group.itemIds} change={change} />}
    </View>
  );
}

function GroupName({ name, onName }: { name: string; onName: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <NameForm
      label={t('Group name')}
      initial={name}
      save={t('Save')}
      onSave={(v) => {
        setOpen(false);
        if (v !== name) onName(v);
      }}
      onCancel={() => setOpen(false)}
    />
  ) : (
    <Button label={t('Rename')} name={t('Rename {name}', { name })} onPress={() => setOpen(true)} />
  );
}

/** The size of a whole group (ADR-148). */
function GroupSize(props: { project: Project; ids: string[]; change: (c: Change) => boolean }) {
  const { styles } = useProjectTheme();
  const { project, ids, change } = props;
  const [split, setSplit] = useState<WidthSplit>('proportional');
  const fields = useMemo(() => groupSizeFields(project, ids), [project, ids]);
  return (
    <>
      <Text style={styles.head}>{t('Size of the group')}</Text>
      <View style={styles.wrap}>
        {fields.map((f) => (
          <NumberField
            key={f.key}
            label={f.differs ? `${tr(f.label)} (${t('Pieces differ')})` : tr(f.label)}
            value={f.value}
            onSet={(v) => change(sizeGroup(project, ids, f.key, v, split))}
          />
        ))}
      </View>
      <Choice<WidthSplit>
        label={t('Split width')}
        value={split}
        options={[
          { value: 'proportional', label: t('Proportionally') },
          { value: 'equal', label: t('Equally') },
        ]}
        onChange={setSplit}
      />
    </>
  );
}

/** The project's groups (ADR-097): choose one, or ungroup it. */
export function ProjectGroups({ project, ids, setIds, change }: Omit<Props, 'model'>) {
  const { styles } = useProjectTheme();
  if (!project.groups?.length) return null;
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Groups')}
      </Text>
      {project.groups.map((g) => (
        <View key={g.id} style={styles.wrap}>
          <Button
            label={`${g.name} · ${t('{n|# piece|# pieces}', { n: g.itemIds.length })}`}
            on={sameIds(ids, g.itemIds)}
            onPress={() => setIds(g.itemIds)}
          />
          <Button
            label={t('Ungroup')}
            name={t('Ungroup {name}', { name: g.name })}
            onPress={() => change(ungroupGroup(project, g.id))}
          />
        </View>
      ))}
    </>
  );
}
