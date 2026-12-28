import { useRef, useState, type ReactNode } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import type {
  Project,
  ProjectItem,
  RequestTarget,
  RunRequest,
} from '@furniture-builder/core/project';
import type { Design, DesignVariable } from '@furniture-builder/core/types';
import {
  projectFromSet,
  setComplete,
  setProgress,
  type VariableSet,
} from '@furniture-builder/core/sets';
import {
  bindingOf,
  designScope,
  designVariableUsers,
  evaluateBinding,
  evaluateVariables,
  evaluatedText,
  nameProblem,
  REQUEST_TARGET_LABEL,
  scopeFor,
  targetLabel,
  variableScope,
  variableUsers,
} from '@furniture-builder/core/variables';
import { saveProject } from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import { askChoice, askConfirm } from './Confirm';
import { Dialog } from './Dialogs';
import { Group, InfoTip, MmField } from './controls';
import { Icon } from './icons';
import { useUi } from '../store/uiStore';

/** `bottom height = 400`: what a bound field shows instead of being edited (ADR-166). */
export function bindingHint(
  project: Project,
  item: ProjectItem,
  target: string,
): string | undefined {
  const b = bindingOf(item, target);
  if (!b) return undefined;
  const e = evaluateBinding(b.expr, scopeFor(project, item));
  return e.value === undefined
    ? t('{expr}: {problem}', { expr: b.expr, problem: e.problem ?? '' })
    : t('{expr} = {n}', { expr: b.expr, n: e.value });
}

/**
 * The ƒ button beside a bindable size (ADR-166): a sheet to pick a variable or type a formula, or to unbind.
 */
export function BindButton({ itemId, target }: { itemId: string; target: string }) {
  const project = useDesign((s) => s.project);
  const bind = useDesign((s) => s.bindTarget);
  const item = project?.items.find((i) => i.id === itemId);
  if (!project || !item) return null;
  return (
    <BindControl
      label={targetLabel(target)}
      current={bindingOf(item, target)}
      vars={project.variables ?? []}
      scope={scopeFor(project, item)}
      // A value set's duplicate takes its bindings from its original (ADR-167).
      disabled={!!item.set}
      emptyHint={t('No variables yet. Add them in Settings › Variables.')}
      onBind={(expr) => bind(itemId, target, expr)}
    />
  );
}

/** `width = 600`: what a size bound to the piece's own variable shows (ADR-210). */
export function designBindingHint(d: Design, target: string): string | undefined {
  const b = d.bindings?.find((x) => x.target === target);
  if (!b) return undefined;
  const e = evaluateBinding(b.expr, designScope(d));
  return e.value === undefined
    ? t('{expr}: {problem}', { expr: b.expr, problem: e.problem ?? '' })
    : t('{expr} = {n}', { expr: b.expr, n: e.value });
}

/** The ƒ button beside a size of the open piece: binds it to the piece's own variables (ADR-210). */
export function DesignBindButton({ target }: { target: string }) {
  const design = useDesign((s) => s.design);
  const bind = useDesign((s) => s.bindDesignTarget);
  return (
    <BindControl
      label={targetLabel(target)}
      current={design.bindings?.find((b) => b.target === target)}
      vars={design.variables ?? []}
      scope={designScope(design)}
      emptyHint={t('No variables yet. Add them under Variables in this piece’s settings.')}
      onBind={(expr) => bind(target, expr)}
    />
  );
}

/** `front overhang = 30`: what a bound run-request field shows instead of being edited (ADR-209). */
export function requestBindingHint(
  project: Project,
  r: RunRequest,
  target: RequestTarget,
): string | undefined {
  const b = r.bindings?.find((x) => x.target === target);
  if (!b) return undefined;
  const e = evaluateBinding(b.expr, variableScope(project.variables ?? []));
  return e.value === undefined
    ? t('{expr}: {problem}', { expr: b.expr, problem: e.problem ?? '' })
    : t('{expr} = {n}', { expr: b.expr, n: e.value });
}

/** The ƒ button beside a run request's overhang or height (ADR-209): the same sheet pieces have. */
export function RequestBindButton({
  request,
  target,
}: {
  request: RunRequest;
  target: RequestTarget;
}) {
  const project = useDesign((s) => s.project);
  const bind = useDesign((s) => s.bindRequest);
  if (!project) return null;
  return (
    <BindControl
      label={REQUEST_TARGET_LABEL[target]}
      current={request.bindings?.find((b) => b.target === target)}
      vars={project.variables ?? []}
      scope={variableScope(project.variables ?? [])}
      emptyHint={t('No variables yet. Add them in Settings › Variables.')}
      onBind={(expr) => bind(request, target, expr)}
    />
  );
}

/** The ƒ button and its sheet: pick a variable or type a formula, or unbind (ADR-166, ADR-210). */
function BindControl({
  label,
  current,
  vars,
  scope,
  disabled = false,
  emptyHint,
  onBind,
}: {
  label: string;
  current: { expr: string } | undefined;
  vars: readonly { id: string; name: string }[];
  scope: ReadonlyMap<string, number>;
  disabled?: boolean;
  emptyHint: string;
  onBind: (expr: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [expr, setExpr] = useState('');
  const preview = expr.trim() ? evaluateBinding(expr, scope) : null;
  const start = () => {
    setExpr(current?.expr ?? '');
    setOpen(true);
  };
  return (
    <>
      <button
        type="button"
        className={`btn icon sm bind ${current ? 'on' : 'ghost'}`}
        onClick={start}
        disabled={disabled}
        aria-label={
          current
            ? t('{field} follows a variable; change or unbind', { field: label })
            : t('Bind {field} to a variable', { field: label })
        }
        title={current ? current.expr : t('Bind to a variable')}
      >
        ƒ
      </button>
      {open && (
        <Dialog
          open
          onClose={() => setOpen(false)}
          title={t('Bind {field}', { field: label })}
          info={
            <InfoTip label={t('About binding')} align="start">
              {t(
                'The field follows the variable or formula: change the variable in Settings › Variables and every bound piece follows. A non-whole result is rounded to the nearest mm.',
              )}
            </InfoTip>
          }
          footer={
            <>
              {current && (
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => {
                    onBind(null);
                    setOpen(false);
                  }}
                >
                  {t('Unbind')}
                </button>
              )}
              <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
                {t('Cancel')}
              </button>
              <button
                type="button"
                className="btn solid"
                disabled={!preview || preview.value === undefined}
                onClick={() => {
                  onBind(expr);
                  setOpen(false);
                }}
              >
                {t('Bind')}
              </button>
            </>
          }
        >
          {vars.length ? (
            <div className="field">
              <span className="field-label">{t('Variable')}</span>
              <ul className="variable-pick" role="list">
                {vars.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      className={`btn sm ${expr.trim().toLowerCase() === v.name.toLowerCase() ? 'solid' : 'outline'}`}
                      onClick={() => setExpr(v.name)}
                    >
                      {v.name} = {scope.has(v.name) ? scope.get(v.name) : '?'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="hint">{emptyHint}</p>
          )}
          <label className="field">
            <span className="field-label">{t('Formula')}</span>
            <input
              value={expr}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              onChange={(e) => setExpr(e.target.value)}
              placeholder={t('e.g. bottom height + 18')}
              aria-invalid={(!!preview && preview.value === undefined) || undefined}
              aria-describedby={preview ? 'bind-formula-result' : undefined}
              autoFocus
            />
          </label>
          {preview && (
            <p
              id="bind-formula-result"
              className={preview.value === undefined ? 'alert error' : 'hint'}
              role={preview.value === undefined ? 'alert' : 'status'}
            >
              {preview.value === undefined
                ? preview.problem
                : t('= {text}', { text: evaluatedText(preview) })}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}

/**
 * Variables and value sets in Settings (ADR-166, ADR-167); with `scope="design"` the open piece's own variables in
 * the Inspector (ADR-210).
 */
export function VariablesPanel({ scope = 'project' }: { scope?: 'project' | 'design' }) {
  return scope === 'design' ? <DesignVariables /> : <ProjectVariables />;
}

/** The open piece's own variables (ADR-210): its sizes bind to them with the ƒ button beside each size. */
/**
 * The variables of a piece or of the project (ADR-166, ADR-210): one list, one form, the same checks. Formula fields
 * keep the full keyboard (ADR-195: no `inputMode`).
 */
function VariableSection({
  headId,
  intro,
  vars,
  add,
  update,
  remove,
  usersOf,
  usedLabel,
  children,
}: {
  headId: string;
  intro: string;
  vars: DesignVariable[];
  add: (name: string, expr: string) => void;
  update: (id: string, patch: { name?: string; expr?: string }) => void;
  remove: (id: string) => void;
  /** What uses the variable, named for the delete question. */
  usersOf: (id: string) => string[];
  usedLabel: (id: string) => string;
  children?: ReactNode;
}) {
  const [name, setName] = useState('');
  const [expr, setExpr] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const ev = evaluateVariables(vars);
  const problem = nameProblem(name, vars);
  const submit = () => {
    if (problem || !expr.trim())
      return setMsg(problem ?? t('A variable needs a value or a formula.'));
    add(name, expr);
    setName('');
    setExpr('');
    setMsg(null);
  };
  const del = async (id: string) => {
    const v = vars.find((x) => x.id === id)!;
    const names = usersOf(id);
    const message = names.length
      ? t('Delete “{name}”? Used by: {list}. They keep their current numbers.', {
          name: v.name,
          list: names.join(', '),
        })
      : t('Delete “{name}”?', { name: v.name });
    if (await askConfirm(message, { confirmLabel: t('Delete'), danger: true })) remove(id);
  };
  return (
    <section className="variables section" aria-labelledby={headId}>
      <div className="info-row">
        <h3 id={headId}>{t('Variables')}</h3>
        <InfoTip label={t('About variables')} align="start">
          {intro}
        </InfoTip>
      </div>
      {vars.length > 0 && (
        <ul className="variable-list" role="list">
          {vars.map((v) => {
            const r = ev.get(v.id)!;
            return (
              <li key={v.id} className="variable-row">
                <input
                  aria-label={t('Name of {name}', { name: v.name })}
                  defaultValue={v.name}
                  key={`n-${v.id}-${v.name}`}
                  onBlur={(e) => {
                    const n = e.target.value.trim();
                    if (n === v.name) return;
                    const p = nameProblem(
                      n,
                      vars.filter((x) => x.id !== v.id),
                    );
                    if (p) {
                      setMsg(p);
                      e.target.value = v.name;
                    } else update(v.id, { name: n });
                  }}
                />
                <input
                  aria-label={t('Value of {name}', { name: v.name })}
                  defaultValue={v.expr}
                  key={`e-${v.id}-${v.expr}`}
                  // The field with a problem is marked and points to it (ADR-261).
                  aria-invalid={r.value === undefined || undefined}
                  aria-describedby={r.value === undefined ? `var-res-${v.id}` : undefined}
                  onBlur={(e) => {
                    const x = e.target.value.trim();
                    if (x !== v.expr) update(v.id, { expr: x });
                  }}
                />
                <span
                  id={`var-res-${v.id}`}
                  className={`result ${r.value === undefined ? 'error' : ''}`}
                  role={r.value === undefined ? 'alert' : undefined}
                >
                  {evaluatedText(r)}
                </span>
                <button
                  type="button"
                  className="btn icon ghost sm"
                  onClick={() => void del(v.id)}
                  aria-label={t('Delete {name}', { name: v.name })}
                >
                  <Icon name="trash" />
                </button>
                <span className="hint">{usedLabel(v.id)}</span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="variable-add">
        <label className="field">
          <span className="field-label">{t('New variable')}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('e.g. bottom height')}
            aria-invalid={!!msg || undefined}
            aria-describedby={msg ? 'new-variable-problem' : undefined}
          />
        </label>
        <label className="field">
          <span className="field-label">{t('Value or formula')}</span>
          <input value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="400" />
        </label>
        <button type="button" className="btn outline" onClick={submit}>
          {t('Add variable')}
        </button>
      </div>
      {msg && (
        <p id="new-variable-problem" className="alert error" role="alert">
          {msg}
        </p>
      )}
      {children}
    </section>
  );
}

/** The open piece's own variables (ADR-210). */
function DesignVariables() {
  const design = useDesign((s) => s.design);
  const add = useDesign((s) => s.addDesignVariable);
  const update = useDesign((s) => s.updateDesignVariable);
  const remove = useDesign((s) => s.deleteDesignVariable);
  return (
    <VariableSection
      headId="piece-variables-head"
      intro={t(
        'Named numbers or formulas of this piece. Bind its width, height, depth or underside height to one with the ƒ button beside the field; they travel with the piece into projects and templates.',
      )}
      vars={design.variables ?? []}
      add={add}
      update={update}
      remove={remove}
      usersOf={(id) => {
        const users = designVariableUsers(design, id);
        return [
          ...(users.bindings ? [t('{n|# size|# sizes}', { n: users.bindings })] : []),
          ...users.vars.map((x) => x.name),
        ];
      }}
      usedLabel={(id) => {
        const used = designVariableUsers(design, id).bindings;
        return used ? t('used by {n|# size|# sizes}', { n: used }) : t('not used');
      }}
    />
  );
}

/** Project variables and value sets (ADR-166, ADR-167). */
function ProjectVariables() {
  const project = useDesign((s) => s.project)!;
  const add = useDesign((s) => s.addVariable);
  const update = useDesign((s) => s.updateVariable);
  const remove = useDesign((s) => s.deleteVariable);
  const vars = project.variables ?? [];
  return (
    <VariableSection
      headId="variables-head"
      intro={t(
        'A named number or formula. Bind a piece’s width, height, depth, a division or its position to it with the ƒ button beside the field; change the variable and every bound piece follows.',
      )}
      vars={vars}
      add={add}
      update={update}
      remove={remove}
      usersOf={(id) => {
        const users = variableUsers(project, id);
        return [
          ...users.items.map((i) => tr(i.design.name)),
          ...users.vars.map((x) => x.name),
          ...users.sets,
        ];
      }}
      usedLabel={(id) => {
        const n = variableUsers(project, id).items.length;
        return n ? t('used by {n|# piece|# pieces}', { n }) : t('not used');
      }}
    >
      {vars.length > 0 && <ValueSets project={project} />}
    </VariableSection>
  );
}

/** Value sets (ADR-167): set 1 is the variables above; each other set has its values, origin and duplicates. */
function ValueSets({ project }: { project: Project }) {
  const addSet = useDesign((s) => s.addVariableSet);
  const updateSet = useDesign((s) => s.updateVariableSet);
  const removeSet = useDesign((s) => s.removeVariableSet);
  const [saved, setSaved] = useState<{ name: string; project: Project } | null>(null);
  const sets = project.variableSets ?? [];
  const vars = project.variables ?? [];
  // One tap saves one project (ADR-261): a second tap while it saves does nothing; a retry saves the same project.
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const made = useRef<{ setId: string; source: Project; project: Project } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const save = async (set: VariableSet) => {
    if (saving.current) return;
    // A retry reuses the copy only while the project it came from is unchanged.
    const cached = made.current?.setId === set.id && made.current.source === project;
    const p = cached ? made.current!.project : projectFromSet(project, set.id);
    if (!p) return;
    made.current = { setId: set.id, source: project, project: p };
    saving.current = true;
    setBusy(true);
    try {
      await saveProject(p);
    } catch {
      saving.current = false;
      setBusy(false);
      setFailed(set.id);
      return;
    }
    made.current = null;
    setFailed(null);
    setSaved({ name: p.name, project: p });
    // Still one tap until the question is answered: a second tap of a double tap saves nothing more.
    try {
      // Escape or Cancel changes nothing: the set stays.
      const answer = await askChoice(
        t('Saved as “{name}”. Keep {set} in this project?', { name: p.name, set: set.name }),
        { confirmLabel: t('Keep'), altLabel: t('Remove') },
      );
      if (answer === 'alt') removeSet(set.id);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="value-sets" role="group" aria-label={t('Value sets')}>
      <h4>{t('Value sets')}</h4>
      <p className="hint">
        {t(
          'Set 1 is the values above. Another set duplicates every bound piece with its own values, beside set 1.',
        )}
      </p>
      {sets.map((set) => (
        <SetCard
          key={set.id}
          project={project}
          set={set}
          vars={vars}
          onChange={(patch) => updateSet(set.id, patch)}
          onRemove={() => removeSet(set.id)}
          onSave={() => void save(set)}
          busy={busy}
          saveError={
            failed === set.id
              ? t('The project could not be saved in this browser’s storage.')
              : null
          }
        />
      ))}
      <button type="button" className="btn outline" onClick={() => addSet()}>
        {t('Add set')}
      </button>
      {saved && (
        <SavedNote name={saved.name} project={saved.project} onClose={() => setSaved(null)} />
      )}
    </div>
  );
}

function SetCard({
  project,
  set,
  vars,
  onChange,
  onRemove,
  onSave,
  busy = false,
  saveError = null,
}: {
  project: Project;
  set: VariableSet;
  vars: Project['variables'] & object;
  onChange: (patch: Partial<Pick<VariableSet, 'name' | 'values' | 'origin'>>) => void;
  onRemove: () => void;
  onSave: () => void;
  /** A save is under way: the button is off (ADR-261). */
  busy?: boolean;
  /** Why the last save failed, said under the card (ADR-261). */
  saveError?: string | null;
}) {
  const progress = setProgress(project, set);
  const complete = setComplete(project, set);
  const ev = evaluateVariables(vars, set.values);
  const dups = project.items.filter((i) => i.set?.id === set.id);
  const count = dups.length;
  const selectItems = useDesign((s) => s.selectItems);
  const remove = async () => {
    if (
      await askConfirm(
        count
          ? t('Remove {set} and its {n|# piece|# pieces}?', { set: set.name, n: count })
          : t('Remove {set}?', { set: set.name }),
        { confirmLabel: t('Remove'), danger: true },
      )
    )
      onRemove();
  };
  return (
    <section className="set-card" aria-label={set.name}>
      <div className="set-head">
        <input
          aria-label={t('Name of {name}', { name: set.name })}
          defaultValue={set.name}
          key={`${set.id}-${set.name}`}
          onBlur={(e) => {
            const n = e.target.value.trim();
            if (n && n !== set.name) onChange({ name: n });
          }}
        />
        <span className="hint" role="status">
          {complete
            ? t('{n|# piece|# pieces}', { n: count })
            : t('{done} of {total} values set', { done: progress.done, total: progress.total })}
        </span>
      </div>
      <ul className="variable-list" role="list">
        {vars.map((v) => {
          const r = ev.get(v.id);
          const has = (set.values[v.id] ?? '').trim() !== '';
          return (
            <li key={v.id} className="variable-row">
              <span className="name">{v.name}</span>
              <input
                aria-label={t('{set}: value of {name}', { set: set.name, name: v.name })}
                aria-invalid={(has && r?.value === undefined) || undefined}
                aria-describedby={
                  has && r?.value === undefined ? `set-res-${set.id}-${v.id}` : undefined
                }
                defaultValue={set.values[v.id] ?? ''}
                key={`${set.id}-${v.id}-${set.values[v.id] ?? ''}`}
                placeholder={t('not set')}
                onBlur={(e) => {
                  const x = e.target.value.trim();
                  if (x !== (set.values[v.id] ?? ''))
                    onChange({ values: { ...set.values, [v.id]: x } });
                }}
              />
              <span
                id={`set-res-${set.id}-${v.id}`}
                className={`result ${has && r?.value === undefined ? 'error' : ''}`}
                role={has && r?.value === undefined ? 'alert' : undefined}
              >
                {has && r ? evaluatedText(r) : ''}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="dims2">
        <MmField
          label={t('Set origin from left')}
          value={set.origin.x}
          min={-50000}
          max={50000}
          step={100}
          onChange={(x) => onChange({ origin: { ...set.origin, x } })}
        />
        <MmField
          label={t('Set origin from back')}
          value={set.origin.z}
          min={-50000}
          max={50000}
          step={100}
          onChange={(z) => onChange({ origin: { ...set.origin, z } })}
        />
      </div>
      {count > 0 && (
        <p className="hint">
          {dups.map((i) => tr(i.design.name)).join(', ')}{' '}
          <button
            type="button"
            className="btn sm outline"
            onClick={() => selectItems(dups.map((i) => i.id))}
          >
            {t('Select them')}
          </button>
        </p>
      )}
      <div className="row">
        <button
          type="button"
          className="btn outline"
          onClick={onSave}
          disabled={!complete || busy}
          title={complete ? undefined : t('Set every value first')}
        >
          {t('Save as separate project')}
        </button>
        <button type="button" className="btn ghost" onClick={remove}>
          {t('Remove set')}
        </button>
      </div>
      {!complete && (
        <p className="hint">
          {t('The set draws its pieces and can be saved once every value is set.')}
        </p>
      )}
      {saveError && (
        <p className="alert error" role="alert">
          {saveError}
        </p>
      )}
    </section>
  );
}

/** "Saved as …" with Open (ADR-167): the user stays in the current project. */
function SavedNote({
  name,
  project,
  onClose,
}: {
  name: string;
  project: Project;
  onClose: () => void;
}) {
  const open = useDesign((s) => s.openProject);
  const closeSettings = useUi((s) => s.setSettingsOpen);
  return (
    <p className="alert info" role="status">
      {t('Saved as “{name}”.', { name })}{' '}
      <button
        type="button"
        className="btn sm outline"
        onClick={() => {
          open(project);
          closeSettings(false);
        }}
      >
        {t('Open')}
      </button>{' '}
      <button
        type="button"
        className="btn icon ghost sm"
        onClick={onClose}
        aria-label={t('Dismiss')}
      >
        <Icon name="x" />
      </button>
    </p>
  );
}

/**
 * The variables on the Compose side panel: name = value, editable in place, so the pieces move as you type. The
 * full panel, with the value sets, is in Settings.
 */
export function VariablesStrip() {
  const project = useDesign((s) => s.project)!;
  const update = useDesign((s) => s.updateVariable);
  const openSettings = useUi((s) => s.setSettingsOpen);
  const vars = project.variables ?? [];
  if (!vars.length) return null;
  const ev = evaluateVariables(vars);
  return (
    <section className="section variables-strip" aria-label={t('Variables')}>
      <Group title={t('Variables')} defaultOpen>
        <ul className="variable-list" role="list">
          {vars.map((v) => {
            const r = ev.get(v.id)!;
            return (
              <li key={v.id} className="variable-row strip">
                <span className="name">{v.name}</span>
                <input
                  aria-label={t('Value of {name}', { name: v.name })}
                  defaultValue={v.expr}
                  key={`${v.id}-${v.expr}`}
                  aria-invalid={r.value === undefined || undefined}
                  aria-describedby={r.value === undefined ? `strip-res-${v.id}` : undefined}
                  onBlur={(e) => {
                    const x = e.target.value.trim();
                    if (x !== v.expr) update(v.id, { expr: x });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                />
                <span
                  id={`strip-res-${v.id}`}
                  className={`result ${r.value === undefined ? 'error' : ''}`}
                  role={r.value === undefined ? 'alert' : undefined}
                >
                  {evaluatedText(r)}
                </span>
              </li>
            );
          })}
        </ul>
        <button type="button" className="btn sm ghost" onClick={() => openSettings(true)}>
          {t('All variables and value sets…')}
        </button>
      </Group>
    </section>
  );
}
