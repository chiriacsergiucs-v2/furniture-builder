// ADR-166, ADR-167, ADR-209, ADR-307, ADR-100, ADR-326: the project's variables, value sets, definition lists, run
// request bindings and compatibility rules (web Settings of a project).
import { boardChoices } from '@furniture-builder/core/boards';
import { COMPAT_RULES } from '@furniture-builder/core/compat';
import { appliesText, severityText } from '@furniture-builder/core/compatText';
import {
  addList,
  listNameProblem,
  listUsers,
  listValues,
  removeList,
  renameList,
  setListValue,
} from '@furniture-builder/core/defLists';
import type {
  DefinitionList,
  Project,
  RequestTarget,
  RunRequest,
} from '@furniture-builder/core/projectDoc';
import { materialKey } from '@furniture-builder/core/projectModel';
import {
  setListSetting,
  SETTING_LABEL,
  type SettingKey,
} from '@furniture-builder/core/projectSettings';
import { requestKey } from '@furniture-builder/core/project';
import { requestName } from '@furniture-builder/core/projectWorktops';
import {
  addSet,
  projectFromSet,
  removeSet,
  setComplete,
  setProgress,
  updateSet,
} from '@furniture-builder/core/sets';
import type { FrontStyle, Handle, Material } from '@furniture-builder/core/types';
import {
  addVariable,
  deleteVariable,
  evaluatedText,
  evaluateVariables,
  REQUEST_TARGET_LABEL,
  setRequestBinding,
  updateVariable,
  variableScope,
  variableUsers,
} from '@furniture-builder/core/variables';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Commit, Heading, Line, Note, Status } from './form';
import { commit, type Change } from './projectEdit';
import { NumberField } from './projectFields';
import { confirmRemove, Fold } from './SettingsFields';
import { BindField, VariableList } from './VariableList';

type Props = { project: Project; change: (c: Change) => boolean };

const HANDLES: Record<string, Handle | null> = {
  bar: { kind: 'bar' },
  knob: { kind: 'knob' },
  push: { kind: 'push' },
  none: null,
};

export function ProjectRules({ project, change }: Props) {
  const save = (next: Project) => change(commit(project, next));
  const vars = project.variables ?? [];
  return (
    <>
      <VariableList
        intro={t(
          'A named number or formula. Bind a piece’s width, height, depth, a division or its position to it under the piece; change the variable and every bound piece follows.',
        )}
        vars={vars}
        add={(name, expr) => save(addVariable(project, name, expr).project)}
        update={(id, patch) => save(updateVariable(project, id, patch))}
        remove={(id) => save(deleteVariable(project, id))}
        usersOf={(id) => {
          const users = variableUsers(project, id);
          return [
            ...users.items.map((i) => tr(i.design.name)),
            ...users.vars.map((x) => x.name),
            ...users.sets,
          ];
        }}
      />
      <RequestBindings project={project} change={change} />
      {!!vars.length && <ValueSets project={project} change={change} />}
      <DefinitionLists project={project} change={change} />
      <Fold title={t('Rules')}>
        <Note>
          {t(
            'Compatibility rules used when snapping on the plan and in Checks. Warnings never block export.',
          )}
        </Note>
        {COMPAT_RULES.map((r) => (
          <Fold key={r.id} title={tr(r.name)}>
            <Line>{tr(r.text)}</Line>
            <Note>{t('Applies to: {list}', { list: appliesText(r) })}</Note>
            <Note>{severityText(r)}</Note>
          </Fold>
        ))}
      </Fold>
    </>
  );
}

/** Worktop overhangs and crown or pelmet heights that follow a variable (ADR-209). */
function RequestBindings({ project, change }: Props) {
  const requests = project.runRequests ?? [];
  if (!requests.length) return null;
  const targets = (r: RunRequest): RequestTarget[] =>
    r.kind === 'worktop'
      ? ['front', 'side']
      : r.kind === 'crown' || r.kind === 'pelmet'
        ? ['height']
        : [];
  return requests.flatMap((r) =>
    targets(r).map((target) => (
      <BindField
        key={`${requestKey(r)}:${target}`}
        label={`${requestName(r, project)}, ${REQUEST_TARGET_LABEL[target]}`}
        current={r.bindings?.find((b) => b.target === target)?.expr}
        vars={project.variables ?? []}
        scope={variableScope(project.variables ?? [])}
        onBind={(expr) =>
          change(commit(project, setRequestBinding(project, requestKey(r), target, expr)))
        }
      />
    )),
  );
}

function ValueSets({ project, change }: Props) {
  const save = (next: Project) => change(commit(project, next));
  const [said, setSaid] = useState<string>();
  const vars = project.variables ?? [];
  const separate = (id: string, set: string) => {
    const copy = projectFromSet(project, id);
    if (!copy) return;
    phone.saveProject(copy);
    setSaid(t('Saved as “{name}”. {set} is still in this project.', { name: copy.name, set }));
  };
  return (
    <>
      <Heading>{t('Value sets')}</Heading>
      <Note>
        {t(
          'Set 1 is the values above. Another set duplicates every bound piece with its own values, beside set 1.',
        )}
      </Note>
      {(project.variableSets ?? []).map((set) => {
        const progress = setProgress(project, set);
        const complete = setComplete(project, set);
        const values = evaluateVariables(vars, set.values);
        const count = project.items.filter((i) => i.set?.id === set.id).length;
        return (
          <Fold
            key={set.id}
            title={`${set.name}: ${
              complete
                ? t('{n|# piece|# pieces}', { n: count })
                : t('{done} of {total} values set', { done: progress.done, total: progress.total })
            }`}
          >
            <Commit
              key={`name:${set.name}`}
              label={t('Name of {name}', { name: set.name })}
              value={set.name}
              onCommit={(text) =>
                text.trim() && save(updateSet(project, set.id, { name: text.trim() }))
              }
            />
            {vars.map((v) => {
              const r = values.get(v.id);
              const typed = set.values[v.id] ?? '';
              return (
                <Commit
                  key={`${v.id}:${typed}`}
                  label={`${t('{set}: value of {name}', { set: set.name, name: v.name })}${
                    typed.trim() && r ? ` (${evaluatedText(r)})` : ''
                  }`}
                  value={typed}
                  onCommit={(text) =>
                    save(
                      updateSet(project, set.id, {
                        values: { ...set.values, [v.id]: text.trim() },
                      }),
                    )
                  }
                />
              );
            })}
            <NumberField
              label={t('Set origin from left')}
              of={set.name}
              value={set.origin.x}
              onSet={(x) => save(updateSet(project, set.id, { origin: { ...set.origin, x } }))}
            />
            <NumberField
              label={t('Set origin from back')}
              of={set.name}
              value={set.origin.z}
              onSet={(z) => save(updateSet(project, set.id, { origin: { ...set.origin, z } }))}
            />
            <Button
              label={t('Save as separate project')}
              disabled={!complete}
              onPress={() => separate(set.id, set.name)}
            />
            {!complete && (
              <Note>{t('The set draws its pieces and can be saved once every value is set.')}</Note>
            )}
            <Button
              label={t('Remove set')}
              name={`${t('Remove set')}: ${set.name}`}
              onPress={() =>
                confirmRemove(
                  count
                    ? t('Remove {set} and its {n|# piece|# pieces}?', { set: set.name, n: count })
                    : t('Remove {set}?', { set: set.name }),
                  t('Remove'),
                  () => save(removeSet(project, set.id)),
                )
              }
            />
          </Fold>
        );
      })}
      <Button label={t('Add set')} onPress={() => save(addSet(project).project)} />
      <Status text={said} />
    </>
  );
}

function DefinitionLists({ project, change }: Props) {
  return (
    <>
      <Heading>{t('Definition lists')}</Heading>
      <Note>
        {t(
          'A list gives the variables and the project settings other values. Link a piece to a list under the piece; a change to the list reaches every linked piece. An empty field keeps the project’s value.',
        )}
      </Note>
      {(project.definitionLists ?? []).map((l) => (
        <ListCard key={l.id} project={project} change={change} list={l} />
      ))}
      <Button
        label={t('Add list')}
        onPress={() => change(commit(project, addList(project).project))}
      />
    </>
  );
}

function ListCard({ project, change, list }: Props & { list: DefinitionList }) {
  const [said, setSaid] = useState<{ text: string; error?: boolean }>();
  const [round, setRound] = useState(0);
  const save = (next: Project) => change(commit(project, next));
  const vars = project.variables ?? [];
  const values = evaluateVariables(vars, listValues(project, { list: { id: list.id } }));
  const users = listUsers(project, list.id);
  const s = list.settings ?? {};
  const boards = boardChoices(project, null).filter((b) => !b.key.startsWith('decor:'));
  const apply = (key: SettingKey, value: Parameters<typeof setListSetting>[3]) => {
    setSaid(undefined);
    const res = setListSetting(project, list.id, key, value);
    // A refusal (a size-locked piece) is said by the editor's notice.
    if (!save(res.project)) return;
    const setting = SETTING_LABEL[key];
    setSaid({
      text:
        value === undefined
          ? t('{setting}: the project’s. Pieces keep what they have.', { setting })
          : t('{setting}: applied to {n|# piece|# pieces}.', { setting, n: res.applied.length }),
    });
  };
  const board = (key: 'body' | 'front' | 'back') => {
    const current = s[key] as Material | undefined;
    return (
      <Choice
        label={SETTING_LABEL[key]}
        value={current ? materialKey(current) : ''}
        options={[
          { value: '', label: t('Project’s') },
          ...boards.map((b) => ({ value: b.key, label: b.label })),
        ]}
        onChange={(v) => apply(key, boards.find((b) => b.key === v)?.board)}
      />
    );
  };
  return (
    <Fold title={`${list.name}: ${t('used by {n|# piece|# pieces}', { n: users.length })}`}>
      <Commit
        key={`n:${list.name}:${round}`}
        label={t('Name of {name}', { name: list.name })}
        value={list.name}
        onCommit={(text) => {
          const name = text.trim();
          const problem = listNameProblem(name, project.definitionLists ?? [], list.id);
          setRound((n) => n + 1);
          setSaid(problem ? { text: problem, error: true } : undefined);
          if (!problem) save(renameList(project, list.id, name));
        }}
      />
      {vars.map((v) => {
        const typed = list.values[v.id] ?? '';
        return (
          <Commit
            key={`${v.id}:${typed}`}
            label={`${t('{name} in {list}', { name: v.name, list: list.name })} (${evaluatedText(values.get(v.id)!)})`}
            value={typed}
            onCommit={(text) => save(setListValue(project, list.id, v.id, text.trim() || null))}
          />
        );
      })}
      {!vars.length && <Note>{t('No variables yet. Add them in Settings › Variables.')}</Note>}
      {board('body')}
      {board('front')}
      {board('back')}
      <Choice
        label={SETTING_LABEL.handle}
        value={s.handle === undefined ? '' : s.handle === null ? 'none' : s.handle.kind}
        options={[
          { value: '', label: t('Project’s') },
          { value: 'bar', label: t('Bar handle') },
          { value: 'knob', label: t('Knob handle') },
          { value: 'push', label: t('Push-to-open') },
          { value: 'none', label: t('No handle') },
        ]}
        onChange={(v) => apply('handle', v === '' ? undefined : HANDLES[v])}
      />
      <Choice<'' | FrontStyle>
        label={SETTING_LABEL.frontStyle}
        value={s.frontStyle ?? ''}
        options={[
          { value: '', label: t('Project’s') },
          { value: 'overlay', label: t('Overlay') },
          { value: 'half', label: t('Half overlay') },
          { value: 'inset', label: t('Inset') },
        ]}
        onChange={(v) => apply('frontStyle', v === '' ? undefined : v)}
      />
      <Button
        label={t('Own plinth height in this list')}
        toggle
        on={s.plinthHeight !== undefined}
        onPress={() => apply('plinthHeight', s.plinthHeight === undefined ? 100 : undefined)}
      />
      {s.plinthHeight !== undefined && (
        <NumberField
          label={SETTING_LABEL.plinthHeight}
          of={list.name}
          value={s.plinthHeight}
          onSet={(v) =>
            v >= 0 && v <= 500
              ? apply('plinthHeight', v)
              : change({ ok: false, errors: [t('Whole number from 0 to {max}.', { max: 500 })] })
          }
        />
      )}
      <Status text={said?.text} error={said?.error} />
      <Button
        label={t('Delete {name}', { name: list.name })}
        onPress={() =>
          confirmRemove(
            users.length
              ? t(
                  'Delete “{name}”? Used by: {list}. Their bound sizes go back to the project’s values.',
                  {
                    name: list.name,
                    list: users.map((i) => tr(i.design.name)).join(', '),
                  },
                )
              : t('Delete “{name}”?', { name: list.name }),
            t('Delete'),
            () => save(removeList(project, list.id)),
          )
        }
      />
    </Fold>
  );
}
