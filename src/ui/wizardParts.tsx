/**
 * The pieces of the New-piece wizard (ADR-044, ADR-191, ADR-194, ADR-310): fields by kind, the preview picture, the
 * problem list, the suggestion cards, the answers and parts summaries, the board choices and the commit, rendered by
 * `WizardForm.tsx`. No branch here knows a construction type.
 */
import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { boardChoices } from '@furniture-builder/core/boards';
import { roleBoard } from '@furniture-builder/core/finish';
import type { Decor } from '@furniture-builder/core/materials';
import { cutlist } from '@furniture-builder/core/cutlist';
import { MAX_DRAWERS } from '@furniture-builder/core/counts';
import { snapshotSvg, svgDataUrl } from '@furniture-builder/core/snapshot';
import type { Design, FurnitureModel, Material } from '@furniture-builder/core/types';
import {
  REVIEW,
  TYPE,
  createPiece,
  fieldOptions,
  fieldRange,
  reopenAnswers,
  typeOf,
  visibleFields,
  type Check,
  type Problem,
} from '@furniture-builder/core/wizard/engine';
import {
  BASICS,
  boardsVersion,
  compartmentsOf,
  contentText,
  contentUses,
  listOf,
  setWizardBoards,
} from '@furniture-builder/core/wizard/steps';
import { CARDS_FIRST, suggestions, type Suggestion } from '@furniture-builder/core/wizard/suggest';
import type {
  Answers,
  AnswerValue,
  Compartment,
  FieldDef,
  StepDef,
} from '@furniture-builder/core/wizard/types';
import { t, tr } from '@furniture-builder/i18n';
import { listDecors, saveDesign } from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import { useUi } from '../store/uiStore';
import { Counter, InfoTip, Segmented, Select } from './controls';
import { Icon, type IconName } from './icons';
import { confirmLeaveTemplate } from './leaveTemplate';

const picture = (model: FurnitureModel, materials: Material[], size: number) =>
  svgDataUrl(snapshotSvg(model, materials, size, true));

/**
 * Whole-number input that hands every entry to the wizard, so out-of-range values show as problems instead of
 * vanishing. `error`: the step's problem for this field, shown under the box (ADR-194); `errorId`: the field is invalid
 * and its problem is shown elsewhere under that id (one message for a list of boxes).
 */
function IntInput({
  label,
  value,
  unit,
  onChange,
  hint,
  error,
  errorId,
}: {
  label: string;
  value: AnswerValue | undefined;
  unit?: string;
  onChange: (v: AnswerValue) => void;
  hint?: string;
  error?: string;
  errorId?: string;
}) {
  const [text, setText] = useState(String(value ?? ''));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value ?? ''));
  }
  const commit = () => {
    const n = Number(text);
    onChange(text.trim() !== '' && Number.isFinite(n) ? n : text);
  };
  const id = useId();
  const invalid = error ? `${id}-err` : errorId;
  const hintId = hint ? `${id}-hint` : undefined;
  const described = [invalid, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={`mm wz-int ${invalid ? 'invalid' : ''}`}>
        <input
          id={id}
          inputMode="numeric"
          value={text}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={described}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
        <span className="unit">{unit ?? ''}</span>
      </div>
      {error && (
        <p className="field-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
      {hint && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** A field's problems under it (ADR-194); `quiet`: the untouched Type step only hints (ADR-191). */
function FieldProblems({
  ids,
  messages,
  quiet,
}: {
  ids: string[];
  messages: string[];
  quiet?: boolean;
}) {
  return (
    <>
      {messages.map((m, k) => (
        <p
          key={k}
          className={quiet ? 'hint' : 'field-error'}
          id={ids[k]}
          role={quiet ? undefined : 'alert'}
        >
          {m}
        </p>
      ))}
    </>
  );
}

/** A picture per construction type, so the types tell apart at a glance. */
const TYPE_ICON: Partial<Record<string, IconName>> = {
  cabinet: 'base-door',
  shelving: 'bookcase',
  wardrobe: 'wardrobe',
  bed: 'bed',
  table: 'table',
  bench: 'bench',
  desk: 'desk-pedestal',
};

/** One choice of several as radios (ADR-191), with a roving tabindex: one tab stop, arrow keys move between them (ADR-194). */
function RadioOptions({
  label,
  value,
  options,
  onChange,
  errorId,
}: {
  label: string;
  value: AnswerValue | undefined;
  options: { value: string; label: string; help?: string; icon?: IconName }[];
  onChange: (v: string) => void;
  errorId?: string;
}) {
  const checked = options.findIndex((o) => o.value === value);
  // The tab stop: the radio the arrow keys moved to, else the chosen one (else the first).
  const [moved, setMoved] = useState<number | null>(null);
  const active = moved !== null && moved < options.length ? moved : Math.max(0, checked);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Arrow keys move the focus only; Space or Enter chooses (choosing a type resets later answers, ADR-191).
  const move = (e: KeyboardEvent, k: number) => {
    const n = options.length;
    const to =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? (k + 1) % n
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
          ? (k - 1 + n) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : -1;
    if (to < 0) return;
    e.preventDefault();
    setMoved(to);
    refs.current[to]?.focus();
  };
  return (
    <fieldset
      className="field wz-options"
      role="radiogroup"
      aria-label={label}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
    >
      <legend>{label}</legend>
      {options.map((o, k) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[k] = el;
          }}
          type="button"
          role="radio"
          className={`row-btn ${value === o.value ? 'on' : ''}`}
          aria-checked={value === o.value}
          tabIndex={k === active ? 0 : -1}
          onFocus={() => setMoved(k)}
          onKeyDown={(e) => move(e, k)}
          onClick={() => {
            setMoved(null);
            onChange(o.value);
          }}
        >
          <span className="glyph">
            {o.icon ? (
              <Icon name={o.icon} />
            ) : value === o.value ? (
              <Icon name="check" />
            ) : (
              <Icon name="box" />
            )}
          </span>
          <span>
            <strong>{o.label}</strong>
            <span className="sub">{o.help}</span>
          </span>
          <span />
        </button>
      ))}
    </fieldset>
  );
}

/**
 * One field by kind. `problems`: the step's problems whose `field` is this field, shown under it once (ADR-194);
 * `quiet`: they only hint (the untouched Type step, ADR-191).
 */
export function FieldInput({
  f,
  a,
  r,
  set,
  problems,
  quiet,
  sizeHint,
}: {
  f: FieldDef;
  a: Answers;
  r: Answers;
  set: (id: string, v: AnswerValue) => void;
  problems: string[];
  quiet?: boolean;
  /** Replaces the field's own hint: the finished depth under Depth. */
  sizeHint?: string;
}) {
  const errIds = problems.map((_, k) => `wz-${f.id}-err${k ? `-${k}` : ''}`);
  const invalid = problems.length > 0 && !quiet ? errIds.join(' ') : undefined;
  const under = <FieldProblems ids={errIds} messages={problems} quiet={quiet} />;
  const v = r[f.id];
  const opts = fieldOptions(f, a).map((o) => ({
    ...o,
    label: tr(o.label),
    help: o.help && tr(o.help),
  }));
  const label = tr(f.label);
  const choiceHelp =
    f.helpByValue && opts.some((o) => o.value === v) ? f.helpByValue[String(v)] : undefined;
  const helpText = choiceHelp ?? f.help;
  const help = helpText && tr(helpText);
  const { min, max } = fieldRange(f, a);
  switch (f.kind) {
    case 'text':
      return (
        <div className="field">
          <label htmlFor={`wz-${f.id}`}>{label}</label>
          <input
            id={`wz-${f.id}`}
            value={String(v ?? '')}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid}
            onChange={(e) => set(f.id, e.target.value)}
          />
          {under}
        </div>
      );
    case 'int':
      return f.unit || max - min > 20 ? (
        <IntInput
          label={
            f.unit
              ? t('{label} ({min}–{max} mm)', { label, min, max })
              : t('{label} ({min}–{max})', { label, min, max })
          }
          value={v}
          unit={f.unit && t('mm')}
          hint={sizeHint ?? help}
          error={problems.length ? problems.join(' ') : undefined}
          onChange={(x) => set(f.id, x)}
        />
      ) : (
        <>
          <Counter
            label={label}
            value={typeof v === 'number' ? v : min}
            min={min}
            max={max}
            onChange={(x) => set(f.id, x)}
          />
          {under}
        </>
      );
    case 'choice':
      if (opts.some((o) => o.help))
        return (
          <>
            <RadioOptions
              label={label}
              value={v}
              options={
                f.id === 'type' ? opts.map((o) => ({ ...o, icon: TYPE_ICON[o.value] })) : opts
              }
              errorId={invalid}
              onChange={(x) => set(f.id, x)}
            />
            {under}
          </>
        );
      // Up to five options are a segmented control; five wrap to a second row on a phone (ADR-202).
      return opts.length <= 5 ? (
        <>
          <Segmented
            label={label}
            value={String(v ?? '')}
            options={opts}
            onChange={(x) => set(f.id, x)}
            wrap={opts.length === 5}
          />
          {help && (
            <p className="hint" aria-live={f.helpByValue ? 'polite' : undefined}>
              {help}
            </p>
          )}
          {under}
        </>
      ) : (
        <>
          <Select
            label={label}
            value={String(v ?? '')}
            options={opts}
            onChange={(x) => set(f.id, x)}
          />
          {under}
        </>
      );
    case 'compartments': {
      const cs = compartmentsOf(r);
      const put = (i: number, c: Compartment) =>
        set(
          f.id,
          cs.map((x, j) => (j === i ? c : x)),
        );
      return (
        <div className="wz-list">
          {cs.length > 1 && (
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                set(
                  f.id,
                  cs.map(() => ({ ...cs[0] })),
                )
              }
            >
              <Icon name="copy" className="sm" />
              {t('Apply compartment 1 to all')}
            </button>
          )}
          {cs.map((c, i) => (
            <div className="wz-row" key={i}>
              <Select
                label={`${label} ${i + 1}`}
                value={c.kind}
                options={opts}
                onChange={(k) => put(i, { ...c, kind: k })}
              />
              {contentUses(c.kind).includes('shelves') && (
                <Counter
                  label={t('Shelves')}
                  name={t('Shelves in compartment {n}', { n: i + 1 })}
                  value={c.shelves}
                  min={1}
                  max={max}
                  onChange={(n) => put(i, { ...c, shelves: n })}
                />
              )}
              {contentUses(c.kind).includes('drawers') && (
                <Counter
                  label={t('Drawers')}
                  name={t('Drawers in compartment {n}', { n: i + 1 })}
                  value={c.drawers}
                  min={1}
                  max={MAX_DRAWERS}
                  onChange={(n) => put(i, { ...c, drawers: n })}
                />
              )}
            </div>
          ))}
          {under}
        </div>
      );
    }
    case 'perCompartment': {
      const list = listOf<string>(r, f.id, opts[0]?.value ?? '');
      return (
        <div className="wz-list">
          {list.length > 1 && (
            <button
              type="button"
              className="btn sm"
              onClick={() =>
                set(
                  f.id,
                  list.map(() => list[0]),
                )
              }
            >
              <Icon name="copy" className="sm" />
              {t('Apply compartment 1 to all')}
            </button>
          )}
          {list.map((x, i) => (
            <Segmented
              key={i}
              label={`${label} ${i + 1}`}
              value={x}
              options={opts}
              onChange={(y) =>
                set(
                  f.id,
                  list.map((z, j) => (j === i ? y : z)),
                )
              }
            />
          ))}
          {under}
        </div>
      );
    }
    case 'perCompartmentMm': {
      const list = listOf<number>(r, f.id, 0);
      return (
        <div className="wz-list">
          <p className="hint">{label}</p>
          <div className="wz-row">
            {list.map((x, i) => (
              <IntInput
                key={i}
                label={t('Compartment {n}', { n: i + 1 })}
                value={x}
                unit={t('mm')}
                errorId={invalid}
                onChange={(y) =>
                  set(
                    f.id,
                    list.map((z, j) => (j === i ? (y as number) : z)),
                  )
                }
              />
            ))}
          </div>
          {under}
        </div>
      );
    }
  }
}

/** The side picture, drawn once per built model, not once per keystroke (ADR-191). */
export function PreviewPicture({
  model,
  materials,
  name,
}: {
  model: FurnitureModel;
  materials: Material[];
  name: string;
}) {
  const src = useMemo(() => picture(model, materials, 260), [model, materials]);
  return <img src={src} alt={t('Preview of {name}', { name })} />;
}

export function ProblemList({ problems, limit }: { problems: Problem[]; limit?: number }) {
  const list = [...problems]
    .sort((x, y) => (x.severity === y.severity ? 0 : x.severity === 'error' ? -1 : 1))
    .slice(0, limit);
  if (!list.length)
    return (
      <p className="alert ok">
        <Icon name="check" className="sm" />
        <span>{t('No problems found.')}</span>
      </p>
    );
  return (
    <ul className="wz-problems">
      {list.map((p, i) => (
        <li key={i} className={`alert ${p.severity}`}>
          <Icon name={p.severity === 'error' ? 'alert-circle' : 'alert-triangle'} className="sm" />
          <span>{p.message}</span>
        </li>
      ))}
      {limit !== undefined && problems.length > limit && (
        <li className="hint">{t('…and {n} more on Review.', { n: problems.length - limit })}</li>
      )}
    </ul>
  );
}

function Card({ s, onUse }: { s: Suggestion; onUse: () => void }) {
  const src = useMemo(() => picture(s.model, s.design.materials, 120), [s]);
  return (
    <li className="wz-card wz-pick">
      <img src={src} alt="" width={120} height={90} />
      <span className="wz-card-label">
        {s.isDefault && <span className="badge neutral">{t('Default')}</span>} {s.label}
      </span>
      {/* The warnings listed as on wall-fill cards (ADR-103, ADR-194); the button stays at the card's foot. */}
      {s.warnings > 0 && (
        <>
          <span className="badge warning">{t('{n|# warning|# warnings}', { n: s.warnings })}</span>
          <ul className="wf-warnings">
            {s.notes.slice(0, 3).map((m, i) => (
              <li key={i} className="alert warning">
                <Icon name="alert-triangle" className="sm" />
                <span>{m}</span>
              </li>
            ))}
            {s.notes.length > 3 && (
              <li className="hint">{t('…and {n} more on Review.', { n: s.notes.length - 3 })}</li>
            )}
          </ul>
        </>
      )}
      <button
        type="button"
        className="btn sm primary"
        aria-label={t('Use this: {label}', { label: s.label })}
        onClick={onUse}
      >
        {t('Use this')}
      </button>
    </li>
  );
}

export function Suggestions({
  a,
  stepId,
  onUse,
  onBlank,
}: {
  a: Answers;
  stepId: string;
  onUse: (s: Suggestion) => void;
  onBlank: () => void;
}) {
  const [shown, setShown] = useState(CARDS_FIRST);
  const deferred = useDeferredValue(a);
  const list = useMemo(() => suggestions(deferred, stepId), [deferred, stepId]);
  return (
    <section className="wz-suggest" aria-label={t('Suggested combinations')}>
      <div className="card-title">
        <span className="info-row">
          <span>{t('Suggested combinations')}</span>
          <InfoTip label={t('About suggested combinations')} align="start">
            {t('Fit the sizes entered so far, checked by the model.')}
          </InfoTip>
        </span>
      </div>
      {list.length ? (
        <ul className="wz-cards">
          {list.slice(0, shown).map((s) => (
            <Card key={s.key} s={s} onUse={() => onUse(s)} />
          ))}
        </ul>
      ) : (
        <p className="hint">
          {t('No combination fits these sizes without errors; set the answers by hand.')}
        </p>
      )}
      <div className="split-actions">
        {list.length > shown && (
          <button type="button" className="btn sm" onClick={() => setShown(shown + CARDS_FIRST)}>
            {t('Show more ({n})', { n: list.length - shown })}
          </button>
        )}
        <button type="button" className="btn sm outline" onClick={onBlank}>
          {t('Continue by hand')}
        </button>
      </div>
    </section>
  );
}

/** One field's answer as text, for the Review list (ADR-191). */
function valueText(f: FieldDef, a: Answers, r: Answers): string {
  const v = r[f.id];
  const opts = fieldOptions(f, a);
  const optLabel = (x: unknown) => tr(opts.find((o) => o.value === x)?.label ?? String(x ?? ''));
  switch (f.kind) {
    case 'text':
      return String(v ?? '');
    case 'int':
      return f.unit ? `${String(v ?? '')} ${t('mm')}` : String(v ?? '');
    case 'choice':
      return optLabel(v);
    case 'compartments':
      return compartmentsOf(r).map(contentText).join(' | ');
    case 'perCompartment':
      return listOf<string>(r, f.id, opts[0]?.value ?? '')
        .map(optLabel)
        .join(' | ');
    case 'perCompartmentMm':
      return listOf<number>(r, f.id, 0)
        .map((n) => `${n} ${t('mm')}`)
        .join(' | ');
  }
}

/** The built depth against the entered one (door fronts add to it); nothing without a Depth field or a model. */
export function finishedDepthHint(
  a: Answers,
  r: Answers,
  c: Check,
  steps: StepDef[],
): string | undefined {
  const entered = r.depth;
  const depth = c.model?.bounds.d;
  if (
    typeof entered !== 'number' ||
    depth === undefined ||
    !steps.some((s) => s.id === BASICS && visibleFields(s, a).some((f) => f.id === 'depth'))
  )
    return undefined;
  const difference = depth - entered;
  if (difference > 0)
    return t('Finished depth: {depth} mm ({difference} mm more than entered).', {
      depth,
      difference,
    });
  if (difference < 0)
    return t('Finished depth: {depth} mm ({difference} mm less than entered).', {
      depth,
      difference: -difference,
    });
  return t('Finished depth: {depth} mm.', { depth });
}

/** Review › Answers (ADR-191): one row per step, "Label: value", and Edit to open (or jump to) the step. */
export function AnswersList({
  a,
  r,
  steps,
  onEdit,
  depthHint,
}: {
  a: Answers;
  r: Answers;
  steps: StepDef[];
  onEdit: (id: string) => void;
  depthHint?: string;
}) {
  return (
    <section aria-label={t('Answers')}>
      <div className="card-title">
        <span>{t('Answers')}</span>
      </div>
      <ul className="wz-answers">
        {steps
          .filter((s) => s.id !== REVIEW)
          .map((s) => (
            <li key={s.id}>
              <strong>{tr(s.title)}</strong>
              <span>
                {s.id === TYPE
                  ? tr(typeOf(a)?.label ?? '')
                  : visibleFields(s, a)
                      .map((f) => `${tr(f.reviewLabel ?? f.label)}: ${valueText(f, a, r)}`)
                      .join(' · ')}
                {s.id === BASICS && depthHint && (
                  <>
                    <br />
                    {depthHint}
                  </>
                )}
              </span>
              <button
                type="button"
                className="btn sm"
                aria-label={t('Edit {step}', { step: tr(s.title) })}
                onClick={() => onEdit(s.id)}
              >
                {t('Edit')}
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}

/** Review › Parts (ADR-191): counts from the cut list of the built model, and its first 12 rows. */
export function PartsSummary({ c }: { c: Check }) {
  const rows = useMemo(
    () => (c.model && c.design ? cutlist(c.model, c.design.materials) : []),
    [c.model, c.design],
  );
  return (
    <section aria-label={t('Parts')}>
      <div className="card-title">
        <span>{t('Parts')}</span>
        <span className="hint">{t('from the built model')}</span>
      </div>
      <p className="num">
        {t('{parts} parts · {sizes} different cut sizes · {pieces} pieces to cut', {
          parts: c.model?.panels.length ?? 0,
          sizes: rows.length,
          pieces: rows.reduce((n, x) => n + x.quantity, 0),
        })}
      </p>
      <ul className="wz-parts">
        {rows.slice(0, 12).map((x, k) => (
          <li key={k} className="num">
            {x.quantity} × {tr(x.labels[0])} — {x.length} × {x.width} × {x.thickness} {t('mm')}{' '}
            {tr(x.materialName)}
          </li>
        ))}
      </ul>
      {rows.length > 12 && (
        <p className="hint">
          {t('…and {n} more in the parts list after creating.', { n: rows.length - 12 })}
        </p>
      )}
    </section>
  );
}

/**
 * The Board choice offers the project's boards, then the decor list; it starts on the project's carcass board
 * (ADR-164). A reopened piece also offers its own board, so its board never waits for the decor list (ADR-194).
 * Returns the answers a reopened piece starts from, read after the boards are set (null for a new piece).
 */
export function useWizardBoards(from: Design | null): Answers | null {
  const project = useDesign((s) => s.project);
  const [decors, setDecors] = useState<Decor[]>([]);
  useEffect(() => {
    listDecors()
      .then(setDecors)
      .catch(() => setDecors([]));
  }, []);
  useMemo(() => {
    const first = project?.items[0]?.design;
    const carcass = first?.materials.find((m) => m.id === roleBoard(first, 'body'));
    setWizardBoards(
      project || decors.length ? boardChoices(project, null, decors) : null,
      project?.settings?.body ?? carcass,
      from,
    );
    return boardsVersion();
  }, [project, from, decors]);
  // After the boards are set: a stored decor board is answered by the piece's own board (ADR-194).
  const [reopened] = useState<Answers | null>(() => from && reopenAnswers(from));
  return reopened;
}

/**
 * "Create piece", "Add to project" or "Update piece" (ADR-046, ADR-107, ADR-203): one tap makes one piece (ADR-248).
 * `create` saves the piece, then loads it or adds it to the open project, and clears the session's draft (ADR-211);
 * a project piece reopened from its Settings is replaced in the project's own copy, where a lock refuses it.
 */
export function useCommit({
  from,
  toProject,
  onCreated,
}: {
  from: Design | null;
  toProject: boolean;
  onCreated: () => void;
}) {
  const load = useDesign((s) => s.load);
  const addPiece = useDesign((s) => s.addPiece);
  const setDraft = useUi((s) => s.setWizardDraft);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const create = async (a: Answers) => {
    if (saving.current) return;
    const res = createPiece(a, new Date().toISOString(), from ?? undefined);
    if (!res.ok) return;
    const st = useDesign.getState();
    if (from && st.project && st.editingItemId) {
      const refused = st.replaceDesign(res.design);
      if (refused) setSaveError(refused);
      else onCreated();
      return;
    }
    if (!(await confirmLeaveTemplate()) || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveDesign(res.design);
      if (toProject) addPiece(res.design, res.design.id);
      else load(res.design);
      // The piece is made: the session's draft is done with (ADR-211).
      if (!from) setDraft(null);
      onCreated();
    } catch {
      setSaveError(t('The piece could not be saved in this browser’s storage.'));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  return { create, busy, saveError };
}

/** The commit button's text: "Update piece" for a reopened piece, "Add to project" from a project, else "Create piece". */
export const commitLabel = (from: Design | null, toProject: boolean) =>
  from ? t('Update piece') : toProject ? t('Add to project') : t('Create piece');
