/**
 * New-piece wizard (ADR-044, ADR-045, ADR-046). Renders whatever the step library and the construction-type
 * registry declare: fields by kind, cards from the type's generators. No branch here knows a construction type.
 * With the device flag `fb:newWizard` on, the dialog hosts the one-form wizard instead (ADR-310, `WizardForm.tsx`).
 */
import { useEffect, useRef, useState } from 'react';
import type { Design } from '../core/types';
import {
  REVIEW,
  TYPE,
  check,
  editedSinceWizard,
  fieldOptions,
  nextOpenStep,
  resolve,
  stepsWriting,
  visibleFields,
  visibleSteps,
  withType,
} from '../core/wizard/engine';
import { generatorAt, type Suggestion } from '../core/wizard/suggest';
import type { Answers, AnswerValue } from '../core/wizard/types';
import { BASICS } from '../core/wizard/steps';
import { t, tr } from '@furniture-builder/i18n';
import { askConfirm } from './Confirm';
import { ErrorAlert, InfoTip, Steps } from './controls';
import { Dialog } from './Dialogs';
import { Icon } from './icons';
import { useUi, type WizardDraft } from '../store/uiStore';
import { useNewWizard } from '../store/useNewWizard';
import {
  AnswersList,
  FieldInput,
  PartsSummary,
  PreviewPicture,
  ProblemList,
  Suggestions,
  commitLabel,
  finishedDepthHint,
  useCommit,
  useWizardBoards,
} from './wizardParts';
import { WizardForm } from './WizardForm';

/**
 * `from`: a piece made in the wizard, reopened with its stored answers; "Update piece" replaces it in place (ADR-046).
 * `toProject`: started from a project's Add a piece; "Add to project" saves the piece and adds it to the open project,
 * which stays open (ADR-107).
 */
export function WizardDialog({
  open,
  onClose,
  onCreated,
  from,
  toProject,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  from?: Design | null;
  toProject?: boolean;
}) {
  // True while the answers differ from a fresh wizard's; × and Esc then ask first (ADR-191). Backdrop clicks never close.
  const dirtyRef = useRef(false);
  // A new piece's answers, step and finished steps, kept as the session's draft when it closes (ADR-211, G-356).
  const draftRef = useRef<WizardDraft | null>(null);
  // The one-form wizard while its device flag is on (ADR-310); the same close guard, draft, reopen and commit.
  const [newWizard] = useNewWizard();
  const Body = newWizard ? WizardForm : Wizard;
  const close = async () => {
    if (open && dirtyRef.current) {
      if (from) {
        // A reopened piece keeps its own answers: closing it still discards the changes (ADR-191).
        if (
          !(await askConfirm(t('Discard the answers?'), {
            confirmLabel: t('Discard'),
            danger: true,
          }))
        )
          return;
      } else {
        if (
          !(await askConfirm(
            t('Close the wizard? Your answers stay as a draft until you close the app.'),
            { confirmLabel: t('Close') },
          ))
        )
          return;
        if (draftRef.current) useUi.getState().setWizardDraft(draftRef.current);
      }
    }
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={() => void close()}
      title={from ? t('Wizard: {name}', { name: from.name }) : t('New piece')}
      wide
      backdropClose={false}
    >
      {open && (
        <Body
          key={from?.id ?? 'new'}
          onCreated={onCreated}
          from={from ?? null}
          toProject={!!toProject && !from}
          dirtyRef={dirtyRef}
          draftRef={draftRef}
        />
      )}
    </Dialog>
  );
}

function Wizard({
  onCreated,
  from,
  toProject,
  dirtyRef,
  draftRef,
}: {
  onCreated: () => void;
  from: Design | null;
  toProject: boolean;
  dirtyRef: { current: boolean };
  draftRef: { current: WizardDraft | null };
}) {
  // The board choices and a reopened piece's answers (ADR-164, ADR-194).
  const reopened = useWizardBoards(from);
  const [a, setA] = useState<Answers>(() => reopened ?? {});
  const [stepId, setStepId] = useState<string>(TYPE);
  const [done, setDone] = useState<Set<string>>(
    () => new Set(reopened ? visibleSteps(reopened).map((s) => s.id) : []),
  );
  // On every render, after the boards are set: the check behind it is memoised by boardsVersion() (ADR-194).
  const edited = !!from && editedSinceWizard(from, reopened);
  const heading = useRef<HTMLHeadingElement>(null);
  const [moved, setMoved] = useState(0);
  // A step change moves the focus to the new step's heading, which announces it (ADR-194).
  useEffect(() => {
    if (moved) heading.current?.focus({ preventScroll: true });
  }, [moved]);
  const r = resolve(a);
  const steps = visibleSteps(a);
  const i = Math.max(
    0,
    steps.findIndex((s) => s.id === stepId),
  );
  const step = steps[i];
  const fields = visibleFields(step, a);
  const c = check(a);
  const depthHint = finishedDepthHint(a, r, c, steps);
  const stepProblems = c.problems.filter((p) => p.step === step.id);
  // Problems not shown under a field of this step (never hidden, ADR-008).
  const otherProblems = stepProblems.filter(
    (p) => !p.field || !fields.some((f) => f.id === p.field),
  );
  const hasError = (id: string) => c.problems.some((p) => p.step === id && p.severity === 'error');
  // An untouched Type step only hints at the choice; it is an error once the user has left the step (ADR-191).
  const typeUntouched = step.id === TYPE && !done.has(TYPE);
  const root = useRef<HTMLDivElement>(null);
  const dirtyNow = JSON.stringify(resolve(a)) !== JSON.stringify(resolve({}));
  useEffect(() => {
    dirtyRef.current = dirtyNow;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirtyRef, dirtyNow]);
  // The session's draft of a new piece (ADR-211): offered on the Type step until continued or started over.
  const draft = useUi((s) => s.wizardDraft);
  const setDraft = useUi((s) => s.setWizardDraft);
  const [offerDraft, setOfferDraft] = useState(() => !from && !!draft);
  useEffect(() => {
    draftRef.current = from ? null : { answers: a, stepId, done: [...done] };
  }, [draftRef, from, a, stepId, done]);
  const continueDraft = () => {
    if (!draft) return;
    setA(draft.answers);
    setDone(new Set(draft.done));
    setOfferDraft(false);
    go(draft.stepId);
  };
  const startOver = () => {
    setDraft(null);
    setOfferDraft(false);
  };
  /** A new type keeps only the Size answers it can use (ADR-191); the steps start over. */
  const set = (id: string, v: AnswerValue) => {
    if (id === 'type') {
      setA((prev) => withType(prev, String(v)));
      setDone(new Set());
    } else setA((prev) => ({ ...prev, [id]: v }));
  };
  const go = (id: string) => {
    setStepId(id);
    setMoved((n) => n + 1);
    root.current?.closest('.dialog-body')?.scrollTo({ top: 0 });
  };
  const markDone = (ids: string[]) => setDone((prev) => new Set([...prev, ...ids]));
  /**
   * Next keeps the answers; Use defaults puts this step back to the type's defaults (the first type, on the type step,
   * where it shows only while no type is chosen, ADR-194).
   */
  const next = (keep: boolean) => {
    let b = a;
    if (!keep && step.id === TYPE) b = withType(a, fieldOptions(step.fields[0], a)[0]?.value ?? '');
    else if (!keep)
      b = Object.fromEntries(
        Object.entries(a).filter(([k]) => !step.fields.some((f) => f.id === k)),
      );
    setA(b);
    markDone([step.id]);
    const after = visibleSteps(b);
    go(after[Math.min(after.findIndex((s) => s.id === step.id) + 1, after.length - 1)].id);
  };
  const use = (s: Suggestion) => {
    const gen = generatorAt(a, step.id);
    const covered = stepsWriting(s.answers, gen ? gen.axes.flatMap((ax) => ax.writes) : []);
    const nowDone = new Set([...done, step.id, ...covered]);
    setA(s.answers);
    setDone(nowDone);
    go(nextOpenStep(s.answers, step.id, nowDone));
  };
  // One tap makes one piece (ADR-248).
  const { create, busy, saveError } = useCommit({ from, toProject, onCreated });
  const isReview = step.id === REVIEW;
  const hasCards = !!generatorAt(a, step.id);
  const firstType = fieldOptions(steps[0].fields[0], a)[0];
  return (
    <div className="wizard" ref={root}>
      <Steps
        label={t('Wizard steps')}
        current={step.id}
        onSelect={go}
        steps={steps.map((s) => ({
          id: s.id,
          label: tr(s.title),
          // A step with an error is not done, whatever was pressed (ADR-191).
          done: done.has(s.id) && !hasError(s.id),
          tone: hasError(s.id) && !(s.id === TYPE && !done.has(TYPE)) ? 'error' : undefined,
        }))}
      />
      <div className="wz-body">
        <div className="wz-main">
          {/* On the first step, wherever the wizard opens (Type since G-059), so a reopen always warns first. */}
          {from && step.id === steps[0]?.id && (
            <p className={`alert ${edited ? 'warning' : 'info'}`} role="status">
              <Icon name={edited ? 'alert-triangle' : 'info'} className="sm" />
              <span>
                {t(
                  'Reopened with the answers it was made from. “Update piece” replaces “{name}” in place.',
                  { name: from.name },
                )}
                {edited
                  ? t(' It was changed in the editor since; those changes will be replaced.')
                  : ''}
              </span>
            </p>
          )}
          {offerDraft && draft && step.id === TYPE && (
            <div className="alert info wz-draft" role="status">
              <Icon name="info" className="sm" />
              <span>{t('You have a draft of a new piece from earlier in this session.')}</span>
              <span className="wz-draft-actions">
                <button type="button" className="btn sm primary" onClick={continueDraft}>
                  {t('Continue where you left off')}
                </button>
                <button type="button" className="btn sm" onClick={startOver}>
                  {t('Start over')}
                </button>
              </span>
            </div>
          )}
          {step.help ? (
            <div className="info-row">
              <h3 ref={heading} tabIndex={-1}>
                {tr(step.title)}
              </h3>
              <InfoTip label={t('About this step')} align="start">
                {tr(step.help)}
              </InfoTip>
            </div>
          ) : (
            <h3 ref={heading} tabIndex={-1}>
              {tr(step.title)}
            </h3>
          )}
          {/* A field's problems sit under the field; the list keeps only the step's other problems (ADR-194). */}
          {fields.map((f) => (
            <FieldInput
              key={f.id}
              f={f}
              a={a}
              r={r}
              set={set}
              problems={stepProblems.filter((p) => p.field === f.id).map((p) => p.message)}
              quiet={typeUntouched}
              sizeHint={step.id === BASICS && f.id === 'depth' ? depthHint : undefined}
            />
          ))}
          {otherProblems.length > 0 && <ProblemList problems={otherProblems} />}
          {hasCards && (
            <Suggestions
              key={`${step.id}`}
              a={a}
              stepId={step.id}
              onUse={use}
              onBlank={() => next(true)}
            />
          )}
          {isReview && (
            <>
              <AnswersList a={a} r={r} steps={steps} onEdit={go} depthHint={depthHint} />
              <PartsSummary c={c} />
              <section aria-label={t('Problems')}>
                <div className="card-title">
                  <span>{t('Checks')}</span>
                </div>
                <ProblemList problems={c.problems} />
              </section>
              <ErrorAlert message={saveError} />
            </>
          )}
        </div>
        <aside className="wz-preview" aria-label={t('Preview')}>
          {c.model && c.design && c.model.panels.length > 0 ? (
            <PreviewPicture model={c.model} materials={c.design.materials} name={c.design.name} />
          ) : (
            <p className="hint">
              {a.type ? t('Fix the marked fields.') : t('Choose a type to see the piece.')}
            </p>
          )}
          {c.model && (
            <p className="num">
              {c.model.bounds.w} × {c.model.bounds.h} × {c.model.bounds.d} {t('mm')} ·{' '}
              {t('{n|# part|# parts}', { n: c.model.panels.length })}
            </p>
          )}
          {/* Problems of this step already sit under its fields; the panel shows the others (ADR-191). */}
          {!isReview && c.design && (
            <ProblemList problems={c.problems.filter((p) => p.step !== step.id)} limit={3} />
          )}
        </aside>
      </div>
      {isReview && c.errors > 0 && (
        <p className="hint warn wz-why">{t('Fix the problems listed under Checks first')}</p>
      )}
      <div className="wizard-footer wz-footer">
        <button
          type="button"
          className="btn"
          disabled={i === 0}
          onClick={() => go(steps[i - 1].id)}
        >
          {t('Back')}
        </button>
        {/* No Cancel (ADR-118): the dialog's × closes the wizard. */}
        <span className="wz-spacer" />
        {/* On the Type step only while no type is chosen: it would keep the chosen one (ADR-194). */}
        {!isReview && !(step.id === TYPE && a.type) && (
          <button type="button" className="btn outline wz-defaults" onClick={() => next(false)}>
            {step.id === TYPE
              ? t('Use {label}', { label: tr(firstType?.label ?? '') })
              : t('Use defaults')}
          </button>
        )}
        {!isReview && (
          <button
            type="button"
            className="btn primary"
            disabled={step.id === TYPE && !a.type}
            onClick={() => next(true)}
          >
            {t('Next')}
          </button>
        )}
        {isReview && (
          <button
            type="button"
            className="btn primary"
            disabled={!c.design || c.errors > 0 || busy}
            title={c.errors ? t('Fix the problems listed under Checks first') : undefined}
            onClick={() => void create(a)}
          >
            <Icon name="plus" className="sm" />
            {commitLabel(from, toProject)}
          </button>
        )}
      </div>
    </div>
  );
}
