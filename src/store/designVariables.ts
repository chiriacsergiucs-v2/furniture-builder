import {
  followProject,
  setListSetting,
  SETTING_LABEL,
} from '@furniture-builder/core/projectSettings';
import {
  addList,
  linkItem,
  removeList,
  renameList,
  setItemOverride,
  setListValue,
} from '@furniture-builder/core/defLists';
import { requestKey } from '@furniture-builder/core/project';
import { t } from '@furniture-builder/i18n';
import { addSet, removeSet, updateSet } from '@furniture-builder/core/sets';
import {
  addDesignVariable,
  addVariable,
  deleteDesignVariable,
  deleteVariable,
  setBinding,
  setDesignBinding,
  updateDesignVariable,
  setRequestBinding,
  updateVariable,
} from '@furniture-builder/core/variables';
import type { State, StoreHelpers } from './designState';

type VariableActions = Pick<
  State,
  | 'addVariable'
  | 'updateVariable'
  | 'deleteVariable'
  | 'bindRequest'
  | 'bindTarget'
  | 'addDesignVariable'
  | 'updateDesignVariable'
  | 'deleteDesignVariable'
  | 'bindDesignTarget'
  | 'addVariableSet'
  | 'updateVariableSet'
  | 'removeVariableSet'
  | 'followProject'
  | 'addDefinitionList'
  | 'renameDefinitionList'
  | 'setDefinitionListValue'
  | 'setDefinitionListSetting'
  | 'removeDefinitionList'
  | 'linkToList'
  | 'setListOverride'
>;

/** The project and piece variable actions (ADR-166, ADR-167, ADR-210), split out of designStore.ts. */
export function variableActions(h: StoreHelpers): VariableActions {
  const { get, commit, commitProject, projectAction } = h;
  return {
    addVariable: (name, expr) => {
      const p = get().project;
      if (!p) return '';
      const res = addVariable(p, name, expr);
      commitProject(res.project, t('Add variable {name}', { name: name.trim() }));
      return res.id;
    },
    updateVariable: (id, patch) =>
      projectAction((p) => updateVariable(p, id, patch), t('Change variable')),
    deleteVariable: (id) => projectAction((p) => deleteVariable(p, id), t('Delete variable')),
    bindRequest: (r, target, expr) => {
      const p = get().project;
      if (!p) return;
      const key = requestKey(r);
      // A suggested worktop is asked for first (ADR-075), with its binding (ADR-209).
      if (!p.runRequests?.some((x) => requestKey(x) === key)) {
        if (expr === null) return;
        get().setRunRequest({ ...r, bindings: [{ target, expr: expr.trim() }] });
        return;
      }
      commitProject(
        setRequestBinding(p, key, target, expr),
        expr === null ? t('Unbind') : t('Bind to variable'),
      );
    },
    bindTarget: (itemId, target, expr) => {
      const p = get().project;
      if (!p) return;
      commitProject(
        setBinding(p, itemId, target, expr),
        expr === null ? t('Unbind') : t('Bind to variable'),
      );
    },
    addDesignVariable: (name, expr) => {
      const res = addDesignVariable(get().design, name, expr);
      commit(res.design);
      return res.id;
    },
    updateDesignVariable: (id, patch) => {
      const d = get().design;
      const next = updateDesignVariable(d, id, patch);
      if (next !== d) commit(next);
    },
    deleteDesignVariable: (id) => {
      const d = get().design;
      const next = deleteDesignVariable(d, id);
      if (next !== d) commit(next);
    },
    bindDesignTarget: (target, expr) => commit(setDesignBinding(get().design, target, expr)),
    addVariableSet: () => {
      const p = get().project;
      if (!p) return '';
      const res = addSet(p);
      commitProject(res.project, t('Add value set'));
      return res.id;
    },
    updateVariableSet: (id, patch) =>
      projectAction((p) => updateSet(p, id, patch), t('Change value set')),
    removeVariableSet: (id) => projectAction((p) => removeSet(p, id), t('Remove value set')),
    addDefinitionList: () => {
      const p = get().project;
      if (!p) return '';
      const res = addList(p);
      if (res.id) commitProject(res.project, t('Add definition list'));
      return res.id;
    },
    renameDefinitionList: (id, name) =>
      projectAction((p) => renameList(p, id, name), t('Rename definition list')),
    setDefinitionListValue: (listId, variableId, expr) =>
      projectAction(
        (p) => setListValue(p, listId, variableId, expr),
        t('Change definition list value'),
      ),
    setDefinitionListSetting: (listId, key, value) => {
      const p = get().project;
      if (!p) return [];
      const res = setListSetting(p, listId, key, value);
      // Refused when it would resize a size-locked piece (ADR-122), as a project setting.
      if (
        commitProject(
          res.project,
          t('Set {setting}', { setting: SETTING_LABEL[key].toLowerCase() }),
        )
      )
        return [];
      return res.applied;
    },
    removeDefinitionList: (id) =>
      projectAction((p) => removeList(p, id), t('Delete definition list')),
    linkToList: (itemId, listId) =>
      projectAction(
        (p) => linkItem(p, itemId, listId),
        listId ? t('Link to definition list') : t('Unlink from definition list'),
      ),
    setListOverride: (itemId, variableId, expr) =>
      projectAction(
        (p) => setItemOverride(p, itemId, variableId, expr),
        expr ? t('Override list value') : t('Use list value'),
      ),
    followProject: (id, key) =>
      projectAction(
        (p) => followProject(p, id, key),
        t('Follow project {setting}', { setting: SETTING_LABEL[key].toLowerCase() }),
      ),
  };
}
