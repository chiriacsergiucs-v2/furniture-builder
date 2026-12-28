import { POSITION_MAX } from '@furniture-builder/core/limits';
import { useId, useMemo, useState } from 'react';
import { groupSizeFields, type WidthSplit } from '@furniture-builder/core/groupSize';
import { t, tr } from '@furniture-builder/i18n';
import { commonPanelCheck } from '@furniture-builder/core/common';
import { sharedSideCheck } from '@furniture-builder/core/shared';
import { connectionCheck, isConnected } from '@furniture-builder/core/connections';
import { pieceName, type Project } from '@furniture-builder/core/project';
import { groupOf, sameIds, type Group } from '@furniture-builder/core/selection';
import { useDesign } from '../store/designStore';
import { askConfirm } from './Confirm';
import { InfoTip, MmField, RowButton, Segmented, Toggle } from './controls';
import { MoveToButtons } from './MoveTo';
import { useGroupsOn } from './DrawerGroups';

/**
 * Several pieces selected (ADR-097): what acts on the whole selection — Delete, Duplicate, Turn about its centre,
 * Group or Ungroup, Align, and Move to as one block (ADR-182). Each is one undo step; the main piece's card follows below for what is one piece's.
 */
/** A selected group's Width and Height, shown under the drawer's Sizing group (flow cost audit 2026-12-08, P11). */
export function SelectionSize() {
  const ids = useDesign((s) => s.selectedItemIds);
  const project = useDesign((s) => s.project);
  const groupsOn = useGroupsOn();
  const [msg, setMsg] = useState<{ for: string; text: string | null }>({ for: '', text: null });
  if (!groupsOn || !project || ids.length < 2) return null;
  const g = groupOf(project, ids[0]);
  if (!g || !sameIds(g.itemIds, ids)) return null;
  return (
    <section className="selection-card section" aria-label={g.name}>
      <GroupSize project={project} group={g} say={(text) => setMsg({ for: g.id, text })} />
      {msg.for === g.id && msg.text && (
        <p className="hint" role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}

export function SelectionCard() {
  const ids = useDesign((s) => s.selectedItemIds);
  const groupsOn = useGroupsOn();
  const project = useDesign((s) => s.project);
  const del = useDesign((s) => s.deleteSelection);
  const dup = useDesign((s) => s.duplicateSelection);
  const turn = useDesign((s) => s.turnSelectionBy);
  const mirror = useDesign((s) => s.mirrorSelection);
  const group = useDesign((s) => s.groupSelection);
  const ungroup = useDesign((s) => s.ungroup);
  const clear = useDesign((s) => s.selectItem);
  const align = useDesign((s) => s.alignSelection);
  const distribute = useDesign((s) => s.distributeSelection);
  const setCommon = useDesign((s) => s.setCommon);
  const setShared = useDesign((s) => s.setShared);
  const setConnected = useDesign((s) => s.setConnected);
  const hang = useDesign((s) => s.setWallHung);
  const [msg, setMsg] = useState<{ for: string; text: string | null }>({ for: '', text: null });
  // Align, distribute and Move to act on the pieces (3D models are display only, ADR-076), to the first selected one.
  const pieceIds = useMemo(
    () => ids.filter((id) => project?.items.some((i) => i.id === id)),
    [ids, project],
  );
  if (!project || ids.length < 2) return null;
  const key = ids.join(',');
  // 3D models are display only (ADR-076): never grouped, and named apart from the pieces (ADR-252).
  const models = ids.length - pieceIds.length;
  const g = groupOf(project, ids[0]);
  const isGroup = !!g && sameIds(g.itemIds, ids);
  const say = (text: string | null) => setMsg({ for: key, text });
  return (
    <section
      className="selection-card section"
      aria-label={`${
        models
          ? t('{p|# piece|# pieces} and {m|# 3D model|# 3D models} selected', {
              p: pieceIds.length,
              m: models,
            })
          : t('{n} pieces selected', { n: ids.length })
      }${isGroup ? `: ${g!.name}` : ''}`}
    >
      <div className="card-title">
        <span className="info-row">
          <span>{isGroup ? g!.name : t('Selected pieces')}</span>
          <InfoTip label={t('About the selected pieces')} align="start">
            {t('These act on all {n}; drag any of them on the plan to move them together.', {
              n: ids.length,
            })}
            {isGroup &&
              t(' The pieces of a group always move together; ungroup to move one alone.')}
          </InfoTip>
        </span>
        <span className="chip">{t('{n} pieces', { n: ids.length })}</span>
      </div>
      {isGroup && <GroupName key={g!.id} group={g!} />}
      <div className="arrange-actions">
        <button
          type="button"
          className="btn outline sm"
          onClick={() => {
            say(null);
            dup();
          }}
        >
          {t('Duplicate')}
        </button>
        <button
          type="button"
          className="btn outline sm"
          aria-label={t('Turn the selection 90° anticlockwise about its centre')}
          onClick={() => say(turn(1))}
        >
          {t('Turn 90° ↺')}
        </button>
        <button
          type="button"
          className="btn outline sm"
          aria-label={t('Turn the selection 90° clockwise about its centre')}
          onClick={() => say(turn(-1))}
        >
          {t('Turn 90° ↻')}
        </button>
        {/* Mirror left–right about the selection's centre (ADR-121); one undo step. */}
        {pieceIds.length >= 2 && (
          <button
            type="button"
            className="btn outline sm"
            aria-label={t('Mirror the selection left to right')}
            onClick={() => say(mirror() || null)}
          >
            {t('Mirror')}
          </button>
        )}
        {/* The second click of a double tap does nothing (ADR-252): one tap groups, it does not also ungroup. */}
        {isGroup ? (
          <button
            type="button"
            className="btn outline sm"
            onClick={(e) => {
              if (e.detail > 1) return;
              ungroup(g!.id);
            }}
          >
            {t('Ungroup')}
          </button>
        ) : pieceIds.length >= 2 ? (
          <button
            type="button"
            className="btn outline sm"
            onClick={(e) => {
              if (e.detail > 1) return;
              group();
              if (models) say(t('3D models are not grouped.'));
            }}
          >
            {t('Group')}
          </button>
        ) : null}
        <button
          type="button"
          className="btn outline sm danger"
          onClick={async () => {
            if (
              await askConfirm(
                t('Remove these {n} pieces from this project? Undo brings them back.', {
                  n: ids.length,
                }),
                {
                  confirmLabel: t('Remove'),
                  danger: true,
                  cancelFirst: true,
                },
              )
            )
              del();
          }}
        >
          {t('Remove')}
        </button>
        <button type="button" className="btn ghost sm" onClick={() => clear(null)}>
          {t('Clear selection')}
        </button>
      </div>
      {/* Hang the pieces on the wall rail, backs set in by the rail gap, or stand them (ADR-318); one undo step. */}
      {pieceIds.length >= 2 && (
        <div className="arrange-actions" role="group" aria-label={t('Wall rail')}>
          {([true, false] as const).map((on) => (
            <button
              key={String(on)}
              type="button"
              className="btn outline sm"
              onClick={() => {
                const r = hang(on);
                const n = r.applied.length;
                const done = !n
                  ? t('No piece changed.')
                  : on
                    ? t('Hung on the wall rail: {n|# piece|# pieces}.', { n })
                    : t('Standing on the floor: {n|# piece|# pieces}.', { n });
                say([done, ...r.skipped].join(' '));
              }}
            >
              {on ? t('Hang on wall rail') : t('Stand on floor')}
            </button>
          ))}
        </div>
      )}
      {/* Align to the first selected piece and distribute along the wall (ADR-099); each is one undo step. */}
      {pieceIds.length >= 2 && (
        <div
          className="align-actions"
          role="group"
          aria-label={t('Align to the first selected piece')}
        >
          <span className="hint">
            {t('Align to {name}:', { name: tr(pieceName(project, pieceIds[0])) })}
          </span>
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
          ).map(([how, label, name]) => (
            <button
              key={how}
              type="button"
              className="btn outline sm"
              aria-label={name}
              onClick={() => say(align(how) || null)}
            >
              {label}
            </button>
          ))}
          {pieceIds.length >= 3 && (
            <button
              type="button"
              className="btn outline sm"
              onClick={() => say(distribute() || null)}
            >
              {t('Distribute evenly')}
            </button>
          )}
        </div>
      )}
      {/* Move to as one block (ADR-182): the selection keeps its layout; each tap is one undo step. */}
      {pieceIds.length >= 2 && (
        <div className="selection-move-to">
          <p className="hint">
            {t('Move to, as one block, from the front of {name}:', {
              name: tr(pieceName(project, pieceIds[0])),
            })}
          </p>
          <MoveToButtons key={`move-to-${key}`} id={pieceIds} onlyWorking />
        </div>
      )}
      <CommonToggles
        project={project}
        ids={pieceIds}
        setCommon={setCommon}
        setShared={setShared}
        say={say}
      />
      {pieceIds.length === 2 && (
        <ConnectToggle project={project} ids={pieceIds} setConnected={setConnected} say={say} />
      )}
      {/* With drawer groups, a group's size is under Sizing (P11, `SelectionSize`). */}
      {isGroup && !groupsOn && <GroupSize project={project} group={g!} say={say} />}
      {msg.for === key && msg.text && (
        <p className="hint" role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}

/**
 * The two selected pieces connected (ADR-168): on when a connection between them is stored; disabled with the
 * reason when they cannot be connected.
 */
function ConnectToggle({
  project,
  ids,
  setConnected,
  say,
}: {
  project: Project;
  ids: string[];
  setConnected: (on: boolean) => string;
  say: (text: string | null) => void;
}) {
  const on = isConnected(project, ids[0], ids[1]);
  const why = useMemo(
    () => (on ? null : connectionCheck(project, ids[0], ids[1]).reason),
    [project, ids, on],
  );
  return (
    <div className="connect-toggle">
      <Toggle
        label={t('Connected')}
        checked={on}
        disabled={!!why}
        onChange={(v) => say(setConnected(v) || null)}
        info={
          <InfoTip label={t('About connections')} align="start">
            {t(
              'Connected pieces move together; a snap connects them, Alt while dragging or Move alone moves one alone. A pair that no longer touches is warned about.',
            )}
          </InfoTip>
        }
      />
      {why && <p className="hint">{why}</p>}
    </div>
  );
}

/**
 * One top or bottom panel across the selected items (ADR-165): on when they are all in the same common panel of
 * that kind; disabled with the reason when they cannot share one.
 */
function CommonToggles({
  project,
  ids,
  setCommon,
  setShared,
  say,
}: {
  project: Project;
  ids: string[];
  setCommon: (kind: 'top' | 'bottom', on: boolean) => string;
  setShared: (on: boolean) => string;
  say: (text: string | null) => void;
}) {
  const sharedWhy = useMemo(() => sharedSideCheck(project, ids).reason, [project, ids]);
  const sharedOn = (project.sharedSides ?? []).some((c) => ids.every((x) => c.itemIds.includes(x)));
  const plans = useMemo(
    () => ({
      top: commonPanelCheck(project, ids, 'top').reason,
      bottom: commonPanelCheck(project, ids, 'bottom').reason,
    }),
    [project, ids],
  );
  const isOn = (kind: 'top' | 'bottom') =>
    (project.common ?? []).some((c) => c.kind === kind && ids.every((x) => c.itemIds.includes(x)));
  return (
    <div className="common-panels" role="group" aria-label={t('Common top, bottom and sides')}>
      {(['top', 'bottom'] as const).map((kind) => {
        const on = isOn(kind);
        const why = on ? null : plans[kind];
        return (
          <div key={kind}>
            <Toggle
              label={kind === 'top' ? t('Common top') : t('Common bottom')}
              checked={on}
              disabled={!!why}
              onChange={(v) => say(setCommon(kind, v) || null)}
              info={
                <InfoTip
                  label={kind === 'top' ? t('About the common top') : t('About the common bottom')}
                  align="start"
                >
                  {kind === 'top'
                    ? t('One top panel across these items; each keeps its own sides.')
                    : t('One bottom panel across these items; each keeps its own sides.')}
                </InfoTip>
              }
            />
            {why && <p className="hint">{why}</p>}
          </div>
        );
      })}
      <div>
        <Toggle
          label={t('Shared sides')}
          checked={sharedOn}
          disabled={!sharedOn && !!sharedWhy}
          onChange={(v) => say(setShared(v) || null)}
          info={
            <InfoTip label={t('About shared sides')} align="start">
              {t(
                'Neighbours share one side panel: the left item leaves out its right side; sizes and places stay, fronts meet over the middle.',
              )}
            </InfoTip>
          }
        />
        {!sharedOn && sharedWhy && <p className="hint">{sharedWhy}</p>}
      </div>
    </div>
  );
}

/**
 * The size of a whole group (ADR-148): Width along the wall, shared by the columns Proportionally or Equally; Height
 * and Depth set on every piece. Each change is one undo step; why nothing changed, or which pieces kept their size,
 * goes to the card's message.
 */
function GroupSize({
  project,
  group,
  say,
}: {
  project: Project;
  group: Group;
  say: (text: string | null) => void;
}) {
  const resize = useDesign((s) => s.resizeGroup);
  const [split, setSplit] = useState<WidthSplit>('proportional');
  const fields = useMemo(() => groupSizeFields(project, group.itemIds), [project, group.itemIds]);
  return (
    <div className="group-size" role="group" aria-label={t('Size of the group')}>
      <span className="field-label">{t('Size of the group')}</span>
      <div className={fields.length === 3 ? 'dims3' : 'dims2'}>
        {fields.map((f) => (
          <MmField
            key={f.key}
            label={tr(f.label)}
            value={f.value}
            min={1}
            max={POSITION_MAX}
            hint={f.differs ? t('Pieces differ') : undefined}
            commitSame={f.differs}
            onChange={(v) => say(resize(group.id, f.key, v, split) || null)}
          />
        ))}
      </div>
      <Segmented<WidthSplit>
        label={t('Split width')}
        value={split}
        options={[
          {
            value: 'proportional',
            label: t('Proportionally'),
            title: t('Each column by its share of the width'),
          },
          { value: 'equal', label: t('Equally'), title: t('The same for each column') },
        ]}
        onChange={setSplit}
      />
    </div>
  );
}

/** The project's groups (ADR-097): select one, or ungroup it. */
export function GroupList() {
  const groups = useDesign((s) => s.project?.groups);
  const ids = useDesign((s) => s.selectedItemIds);
  const selectItems = useDesign((s) => s.selectItems);
  const ungroup = useDesign((s) => s.ungroup);
  if (!groups?.length) return null;
  return (
    <section className="groups section" aria-label={t('Groups')}>
      <div className="card-title">
        <span>{t('Groups')}</span>
      </div>
      <ul className="pieces">
        {groups.map((g) => {
          const on = sameIds(ids, g.itemIds);
          return (
            <li key={g.id} className="group-row">
              <RowButton
                className={on ? 'on' : ''}
                aria-pressed={on}
                onClick={() => selectItems(g.itemIds)}
                heading={g.name}
                sub={t('{n|# piece|# pieces}', { n: g.itemIds.length })}
              />
              <button
                type="button"
                className="btn sm ghost"
                aria-label={t('Ungroup {name}', { name: g.name })}
                onClick={() => ungroup(g.id)}
              >
                {t('Ungroup')}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The group's name, kept as typed (ADR-252, user 2026-11-10): one undo step; an empty name is refused at the field. */
function GroupName({ group }: { group: Group }) {
  const rename = useDesign((s) => s.renameGroup);
  const id = useId();
  const [text, setText] = useState(group.name);
  const empty = !text.trim();
  const commit = () => {
    if (!empty && text.trim() !== group.name) rename(group.id, text);
  };
  return (
    <div className="field">
      <label htmlFor={id}>{t('Group name')}</label>
      <input
        id={id}
        value={text}
        aria-invalid={empty || undefined}
        aria-describedby={empty ? `${id}-err` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      {empty && (
        <p id={`${id}-err`} className="field-error" role="alert">
          {t('Type a name for the group.')}
        </p>
      )}
    </div>
  );
}
