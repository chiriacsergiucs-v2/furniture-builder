// ADR-326: more of one project piece (web piece card): locks, material and styles, variable bindings, its definition
// list and its clearance zones.
import {
  linkItem,
  listValues,
  setItemOverride,
  valueSource,
} from '@furniture-builder/core/defLists';
import {
  kneeSpan,
  MAX_ZONE_DEPTH,
  tidyZones,
  type ItemZones,
  type ServiceSide,
} from '@furniture-builder/core/envelopes';
import {
  isBoardsLocked,
  isConstructionLocked,
  keepLockedPieces,
  setBoardsLocked,
  setConstructionLocked,
} from '@furniture-builder/core/pieceLocks';
import {
  isWallHung,
  SIZE_AXES,
  type Project,
  type ProjectItem,
} from '@furniture-builder/core/projectDoc';
import {
  isAxisLocked,
  isSizeLocked,
  setAxisLocked,
  setSizeLocked,
} from '@furniture-builder/core/sizeLock';
import type { FinishScope } from '@furniture-builder/core/finish';
import {
  applyStyle,
  builtInStyles,
  HANDLE_NAMES,
  yourStyles,
  type Style,
} from '@furniture-builder/core/styles';
import {
  bindingOf,
  evaluatedText,
  evaluateVariables,
  hasTarget,
  scopeFor,
  setBinding,
  targetLabel,
} from '@furniture-builder/core/variables';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { designTargets, targetName } from './bindTargets';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Commit, Line, Note, Status } from './form';
import { MaterialForm } from './MaterialForm';
import { commit, type Change } from './projectEdit';
import { SaveField } from './projectFields';
import { Fold } from './SettingsFields';
import { BindField } from './VariableList';

type Props = { project: Project; item: ProjectItem; change: (c: Change) => boolean };

export function ProjectPieceExtras(props: Props) {
  return (
    <>
      <Fold title={t('Locks')}>
        <Locks {...props} />
      </Fold>
      <Fold title={t('Material')}>
        <MaterialForm project={props.project} itemId={props.item.id} change={props.change} />
      </Fold>
      <Fold title={t('Suggest a style')}>
        <Styles {...props} />
      </Fold>
      <Fold title={t('Variables')}>
        <Bindings {...props} />
      </Fold>
      <Fold title={t('Definition list')}>
        <ListLink {...props} />
      </Fold>
      <Fold title={t('Clearance zones')}>
        <Zones {...props} />
      </Fold>
    </>
  );
}

function Locks({ project, item, change }: Props) {
  const set = (next: Project) => change(commit(project, next));
  const axis = { width: t('Width'), height: t('Height'), depth: t('Depth') };
  const name = tr(item.design.name);
  return (
    <>
      <Button
        label={t('Lock size')}
        name={`${t('Lock size')}: ${name}`}
        toggle
        on={isSizeLocked(item)}
        onPress={() => set(setSizeLocked(project, item.id, !isSizeLocked(item)))}
      />
      {!isSizeLocked(item) &&
        SIZE_AXES.map((a) => (
          <Button
            key={a}
            label={t('Lock {axis}', { axis: axis[a] })}
            toggle
            on={isAxisLocked(item, a)}
            onPress={() => set(setAxisLocked(project, item.id, a, !isAxisLocked(item, a)))}
          />
        ))}
      <Button
        label={t('Lock boards')}
        toggle
        on={isBoardsLocked(item)}
        onPress={() => set(setBoardsLocked(project, item.id, !isBoardsLocked(item)))}
      />
      <Button
        label={t('Lock construction')}
        toggle
        on={isConstructionLocked(item)}
        onPress={() => set(setConstructionLocked(project, item.id, !isConstructionLocked(item)))}
      />
    </>
  );
}

function Styles({ project, item, change }: Props) {
  const [mine] = useState(() =>
    yourStyles(phone.load().projects.flatMap((r) => (r.project ? [r.project] : []))),
  );
  const [scope, setScope] = useState<FinishScope>('piece');
  const [said, setSaid] = useState<string>();
  const styles = [...mine, ...builtInStyles()];
  const apply = (style: Style) => {
    setSaid(undefined);
    const r = applyStyle(project, item.id, style, scope);
    const kept = keepLockedPieces(project, r.project, ['boardsLocked', 'constructionLocked']);
    const applied = r.applied.length - kept.kept.length;
    const skipped = [...r.skipped, ...kept.kept.map((name) => t('{name}: locked', { name }))];
    if (applied < 1)
      return setSaid(
        t('Nothing changed: {why}.', {
          why: skipped.map((s) => tr(s)).join('; ') || t('no piece reached'),
        }),
      );
    if (change(commit(project, kept.project)))
      setSaid(t('{name} applied to {n|# piece|# pieces}.', { name: tr(style.name), n: applied }));
  };
  return (
    <>
      <Note>
        {t(
          "Suggestions only: board and handle combinations from the app's board list and from your own projects.",
        )}
      </Note>
      <Choice<FinishScope>
        label={t('Apply to')}
        value={scope}
        options={[
          { value: 'piece', label: t('Item@@scope') },
          { value: 'run', label: t('Group@@scope') },
          { value: 'project', label: t('Whole project') },
        ]}
        onChange={setScope}
      />
      {styles.map((st) => (
        <Fold key={st.id} title={tr(st.name)}>
          <Line>
            {st.source === 'yours'
              ? t('Yours, on {n|# piece|# pieces} · ', { n: String(st.uses) })
              : ''}
            {t('Fronts {front}, carcass {body}', {
              front: tr(st.front.name),
              body: tr(st.body.name),
            })}
            {st.handle ? `, ${tr(HANDLE_NAMES[st.handle])}` : ''}
          </Line>
          <Button label={t('Apply {name}', { name: tr(st.name) })} onPress={() => apply(st)} />
        </Fold>
      ))}
      <Status text={said} />
    </>
  );
}

function Bindings({ project, item, change }: Props) {
  // A value set's duplicate takes its bindings from its original (ADR-167).
  if (item.set) return <Note>{t('A value-set duplicate keeps its set’s values.')}</Note>;
  const targets = [
    ...designTargets(item.design),
    'mountHeight',
    'x',
    'z',
    ...(item.placement ? [] : ['y']),
    ...(item.bindings ?? []).map((b) => b.target),
  ].filter((x, i, all) => all.indexOf(x) === i && (bindingOf(item, x) || hasTarget(item, x)));
  const vars = project.variables ?? [];
  const scope = scopeFor(project, item);
  return (
    <>
      {!vars.length && <Note>{t('No variables yet. Add them in Settings › Variables.')}</Note>}
      {targets.map((target) => (
        <BindField
          key={`${item.id}:${target}`}
          label={targetName(item.design, target, targetLabel(target))}
          current={bindingOf(item, target)?.expr}
          vars={vars}
          scope={scope}
          onBind={(expr) => change(commit(project, setBinding(project, item.id, target, expr)))}
        />
      ))}
    </>
  );
}

function ListLink({ project, item, change }: Props) {
  if (item.set) return <Note>{t('A value-set duplicate keeps its set’s values.')}</Note>;
  const lists = project.definitionLists ?? [];
  const vars = project.variables ?? [];
  const list = item.list ? lists.find((l) => l.id === item.list!.id) : undefined;
  const values = list ? evaluateVariables(vars, listValues(project, item)) : undefined;
  return (
    <>
      <Choice
        label={t('Definition list')}
        value={list?.id ?? ''}
        options={[
          { value: '', label: t('None') },
          ...lists.map((l) => ({ value: l.id, label: l.name })),
        ]}
        onChange={(v) => change(commit(project, linkItem(project, item.id, v || null)))}
      />
      {list &&
        values &&
        vars.map((v) => {
          const source = valueSource(project, item, v.id);
          const own = item.list?.values?.[v.id] ?? '';
          const override = (expr: string | null) =>
            change(commit(project, setItemOverride(project, item.id, v.id, expr)));
          return (
            <Fold
              key={v.id}
              title={`${v.name} = ${evaluatedText(values.get(v.id)!)} ${
                source === 'piece'
                  ? t('(own)')
                  : source === 'list'
                    ? t('(from {list})', { list: list.name })
                    : t('(from project)')
              }`}
            >
              <Commit
                key={`${v.id}:${own}`}
                label={t('Own value of {name}', { name: v.name })}
                value={own}
                onCommit={(text) => override(text.trim() || null)}
              />
              {source === 'piece' && (
                <Button label={t('Use list value')} onPress={() => override(null)} />
              )}
            </Fold>
          );
        })}
    </>
  );
}

function Zones({ project, item, change }: Props) {
  const z = item.zones ?? {};
  const set = (patch: Partial<ItemZones>) =>
    change(
      commit(project, {
        ...project,
        items: project.items.map((i) =>
          i.id === item.id ? { ...i, zones: tidyZones({ ...z, ...patch }) } : i,
        ),
      }),
    );
  /** An empty text is "not set"; anything but a whole number in range is refused, never clamped. */
  const depth = (
    label: string,
    value: number | undefined,
    save: (v: number | undefined) => boolean,
  ) => (
    <SaveField
      label={label}
      of={tr(item.design.name)}
      numeric
      value={value === undefined ? '' : String(value)}
      placeholder={t('not set')}
      problem={t('Whole number from 1 to {max}, or leave it empty for none. Not saved yet.', {
        max: MAX_ZONE_DEPTH,
      })}
      onSave={(text) => {
        const n = Number(text);
        if (text && !(Number.isInteger(n) && n >= 1 && n <= MAX_ZONE_DEPTH)) return false;
        return save(text ? n : undefined);
      }}
    />
  );
  return (
    <>
      {kneeSpan(item.design) && (
        <>
          {depth(t('Chair space depth'), z.chairDepth, (chairDepth) => set({ chairDepth }))}
          <Note>
            {t(
              'Free space in front of the knee space for the chair and the person. No default: enter the depth you plan for.',
            )}
          </Note>
        </>
      )}
      <Choice<ServiceSide | 'none'>
        label={t('Service zone')}
        value={z.service?.side ?? 'none'}
        options={[
          { value: 'none', label: t('None') },
          { value: 'front', label: t('Front@@side') },
          { value: 'back', label: t('Back@@side') },
          { value: 'left', label: t('Left') },
          { value: 'right', label: t('Right') },
        ]}
        onChange={(v) =>
          set({ service: v === 'none' ? undefined : { side: v, depth: z.service?.depth } })
        }
      />
      {z.service && (
        <>
          {depth(t('Service zone depth'), z.service.depth, (v) =>
            set({ service: { side: z.service!.side, depth: v } }),
          )}
          <Note>
            {t(
              'Space kept free on that side, for example behind an appliance. No default: enter the size the appliance needs.',
            )}
          </Note>
        </>
      )}
      {!isWallHung(item.design) && item.placement?.kind !== 'above' && (
        <>
          <Button
            label={t('Assembled lying down')}
            toggle
            on={!!z.lyingDown}
            onPress={() => set({ lyingDown: !z.lyingDown })}
          />
          <Note>
            {t(
              'A piece tipped up from lying on its back sweeps its side diagonal. When it is assembled lying down, no room to stand it up is an error; otherwise a warning.',
            )}
          </Note>
        </>
      )}
    </>
  );
}
