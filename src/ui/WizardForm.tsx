/**
 * The New-piece wizard as one live form (ADR-310), behind the device flag `fb:newWizard`: the type radios and the
 * type's cards first, then every visible step as a section, the Checks last, a jump index over them, a preview that
 * stays in view (a strip on a phone, a side column on a desktop) and the commit button in the footer from the start.
 * Fields, cards, problems and the commit are the step-by-step wizard's own (`wizardParts.tsx`); every option, range,
 * size and problem comes from the wizard engine (ADR-004), and every problem is listed under Checks (ADR-008).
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
import type { Answers, AnswerValue, StepDef } from '../core/wizard/types';
import { BASICS } from '../core/wizard/steps';
import { t, tr } from '@furniture-builder/i18n';
import { useUi, type WizardDraft } from '../store/uiStore';
import { ErrorAlert, InfoTip, Steps } from './controls';
import { Icon } from './icons';
import {
  AnswersList,
  FieldInput,
  PartsSummary,
  PreviewPicture,
  finishedDepthHint,
  ProblemList,
  Suggestions,
  commitLabel,
  useCommit,
  useWizardBoards,
} from './wizardParts';

export function WizardForm({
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
  // Sections the user answered, or a card covered: "done" in the jump index while they have no error.
  const [done, setDone] = useState<Set<string>>(
    () => new Set(reopened ? visibleSteps(reopened).map((s) => s.id) : []),
  );
  // Sections whose "Suggestions for this step" is open: their cards are computed only then.
  const [cardsOpen, setCardsOpen] = useState<Set<string>>(() => new Set());
  const edited = !!from && editedSinceWizard(from, reopened);
  const r = resolve(a);
  const steps = visibleSteps(a);
  const c = check(a);
  const depthHint = finishedDepthHint(a, r, c, steps);
  // Before a type is chosen only the type radios and the Checks show: the other sections belong to a type.
  const sections = steps.filter((s) => s.id !== REVIEW && (s.id === TYPE || !!a.type));
  const hasError = (id: string) => c.problems.some((p) => p.step === id && p.severity === 'error');
  const typeUntouched = !a.type;

  const dirtyNow = JSON.stringify(resolve(a)) !== JSON.stringify(resolve({}));
  useEffect(() => {
    dirtyRef.current = dirtyNow;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirtyRef, dirtyNow]);

  // The session's draft of a new piece (ADR-211), the same shape as the stepper's: its step is the first open section.
  const draft = useUi((s) => s.wizardDraft);
  const setDraft = useUi((s) => s.setWizardDraft);
  const [offerDraft, setOfferDraft] = useState(() => !from && !!draft);
  useEffect(() => {
    draftRef.current = from
      ? null
      : { answers: a, stepId: nextOpenStep(a, TYPE, done), done: [...done] };
  }, [draftRef, from, a, done]);

  // A jump scrolls to the section and moves the focus to its heading, which announces it (ADR-194), after the render
  // that shows it (a type pick adds the sections first).
  const root = useRef<HTMLDivElement>(null);
  const [jumped, setJumped] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => {
    if (!jumped) return;
    root.current?.querySelector(`#wzs-${jumped.id}`)?.scrollIntoView({ block: 'start' });
    root.current?.querySelector<HTMLElement>(`#wzf-${jumped.id}`)?.focus({ preventScroll: true });
  }, [jumped]);
  const jump = (id: string) => setJumped((j) => ({ id, n: (j?.n ?? 0) + 1 }));

  const markDone = (ids: string[]) => setDone((prev) => new Set([...prev, ...ids]));
  /** A new type keeps only the Size answers it can use (ADR-191); the sections start over. */
  const set = (id: string, v: AnswerValue) => {
    if (id === 'type') {
      setA((prev) => withType(prev, String(v)));
      setDone(new Set([TYPE]));
      setCardsOpen(new Set());
      return;
    }
    setA((prev) => ({ ...prev, [id]: v }));
    const owner = steps.find((s) => s.fields.some((f) => f.id === id));
    if (owner) markDone([owner.id]);
  };
  const continueDraft = () => {
    if (!draft) return;
    setA(draft.answers);
    setDone(new Set(draft.done));
    setOfferDraft(false);
    jump(draft.stepId);
  };
  const startOver = () => {
    setDraft(null);
    setOfferDraft(false);
  };
  /** The section after `id`, or the Checks. */
  const after = (b: Answers, id: string) => {
    const list = visibleSteps(b);
    return list[Math.min(list.findIndex((s) => s.id === id) + 1, list.length - 1)].id;
  };
  /** "Use {first type}" while no type is chosen (ADR-194): the first type with its defaults, then its first section. */
  const pickFirstType = (step: StepDef) => {
    const b = withType(a, fieldOptions(step.fields[0], a)[0]?.value ?? '');
    setA(b);
    setDone(new Set([TYPE]));
    jump(after(b, TYPE));
  };
  /** "Use defaults" puts one section back to the type's defaults, as the stepper's footer button does. */
  const resetSection = (step: StepDef) => {
    setA(
      Object.fromEntries(Object.entries(a).filter(([k]) => !step.fields.some((f) => f.id === k))),
    );
    markDone([step.id]);
  };
  const closeCards = (id: string) =>
    setCardsOpen((prev) => new Set([...prev].filter((x) => x !== id)));
  const toggleCards = (id: string) =>
    setCardsOpen((prev) =>
      prev.has(id) ? new Set([...prev].filter((x) => x !== id)) : new Set([...prev, id]),
    );
  /** A card stores only the keys its axes write; the steps it covers are done; the form moves to the next open one. */
  const use = (stepId: string, s: Suggestion) => {
    const gen = generatorAt(a, stepId);
    const covered = stepsWriting(s.answers, gen ? gen.axes.flatMap((ax) => ax.writes) : []);
    const nowDone = new Set([...done, stepId, ...covered]);
    setA(s.answers);
    setDone(nowDone);
    closeCards(stepId);
    jump(nextOpenStep(s.answers, stepId, nowDone));
  };
  /** "Continue by hand": the cards close, the section counts as seen, the form moves to the next section. */
  const byHand = (stepId: string) => {
    markDone([stepId]);
    closeCards(stepId);
    jump(after(a, stepId));
  };

  // One tap makes one piece (ADR-248).
  const { create, busy, saveError } = useCommit({ from, toProject, onCreated });
  const blocked = !c.design || c.errors > 0 || busy;
  const why = c.errors ? t('Fix the problems listed under Checks first') : undefined;

  const heading = (s: StepDef, title: string) => {
    const h = (
      <h3 id={`wzf-${s.id}`} tabIndex={-1}>
        {title}
      </h3>
    );
    return s.help ? (
      <div className="info-row">
        {h}
        <InfoTip label={t('About this step')} align="start">
          {tr(s.help)}
        </InfoTip>
      </div>
    ) : (
      h
    );
  };
  const review = steps.find((s) => s.id === REVIEW);
  // Before a type is chosen the missing type is a hint (ADR-191): listed under Checks, neither red nor counted (G-726).
  const quietErrors = typeUntouched;
  const sizeLine = c.model
    ? `${c.model.bounds.w} × ${c.model.bounds.h} × ${c.model.bounds.d} ${t('mm')} · ${t(
        '{n|# part|# parts}',
        {
          n: c.model.panels.length,
        },
      )}`
    : '';
  const spokenSize = useSettled(sizeLine, 700);

  return (
    <div className="wizard wz-form" ref={root}>
      <Steps
        label={t('Jump to section')}
        current={jumped?.id}
        onSelect={jump}
        steps={[...sections, ...(review ? [review] : [])].map((s) => ({
          id: s.id,
          label: s.id === REVIEW ? t('Checks') : tr(s.title),
          // A section with an error is not done, whatever was answered (ADR-191).
          done: s.id !== REVIEW && done.has(s.id) && !hasError(s.id),
          tone:
            s.id === REVIEW
              ? c.errors && !typeUntouched
                ? 'error'
                : undefined
              : hasError(s.id) && !(s.id === TYPE && typeUntouched)
                ? 'error'
                : undefined,
        }))}
      />
      <div className="wz-body">
        {/* First in the page so it can stay at the top on a phone (a strip); a side column on a desktop. */}
        <aside className="wz-preview wz-strip" aria-label={t('Preview')}>
          {c.model && c.design && c.model.panels.length > 0 ? (
            <PreviewPicture model={c.model} materials={c.design.materials} name={c.design.name} />
          ) : (
            <p className="hint">
              {a.type ? t('Fix the marked fields.') : t('Choose a type to see the piece.')}
            </p>
          )}
          <div className="wz-strip-text">
            <p className="num">{sizeLine}</p>
            {/* Read out politely once typing pauses, not on every keystroke. */}
            <p className="sr-only" role="status" aria-live="polite">
              {spokenSize}
            </p>
            {/* Every problem of every section is counted here once a type is chosen, and listed under Checks (ADR-008). */}
            <button
              type="button"
              className={`btn sm ${quietErrors ? '' : c.errors ? 'wz-count-error' : ''}`}
              onClick={() => jump(REVIEW)}
            >
              <Icon
                name={
                  quietErrors
                    ? 'info'
                    : c.errors
                      ? 'alert-circle'
                      : c.warnings
                        ? 'alert-triangle'
                        : 'check'
                }
                className="sm"
              />
              {typeUntouched
                ? t('Checks')
                : c.problems.length
                  ? t('Checks: {n|# problem|# problems}', { n: c.problems.length })
                  : t('No problems found.')}
            </button>
          </div>
        </aside>
        <div className="wz-main">
          {from && (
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
          {offerDraft && draft && (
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
          {sections.map((s) => {
            const fields = visibleFields(s, a);
            const problems = c.problems.filter((p) => p.step === s.id);
            // Problems not shown under a field of this section (never hidden, ADR-008).
            const others = problems.filter(
              (p) => !p.field || !fields.some((f) => f.id === p.field),
            );
            const isType = s.id === TYPE;
            const firstType = isType ? fieldOptions(s.fields[0], a)[0] : undefined;
            const hasCards = !!a.type && !!generatorAt(a, s.id);
            const title = tr(s.title);
            return (
              <section
                key={s.id}
                id={`wzs-${s.id}`}
                className="wz-section"
                aria-labelledby={`wzf-${s.id}`}
              >
                <div className="wz-section-head">
                  {heading(s, title)}
                  {!isType && (
                    <button
                      type="button"
                      className="btn sm outline"
                      aria-label={t('Use defaults: {step}', { step: title })}
                      onClick={() => resetSection(s)}
                    >
                      {t('Use defaults')}
                    </button>
                  )}
                </div>
                {isType && !a.type && firstType && (
                  <button
                    type="button"
                    className="btn outline wz-defaults"
                    onClick={() => pickFirstType(s)}
                  >
                    {t('Use {label}', { label: tr(firstType.label) })}
                  </button>
                )}
                {/* A field's problems sit under the field; the list keeps the section's other problems (ADR-194). */}
                {fields.map((f) => (
                  <FieldInput
                    key={f.id}
                    f={f}
                    a={a}
                    r={r}
                    set={set}
                    problems={problems.filter((p) => p.field === f.id).map((p) => p.message)}
                    quiet={isType && typeUntouched}
                    sizeHint={s.id === BASICS && f.id === 'depth' ? depthHint : undefined}
                  />
                ))}
                {others.length > 0 && <ProblemList problems={others} />}
                {/* The type's cards show under the type radios; a later section's open on request. */}
                {hasCards && isType && (
                  <Suggestions
                    key={`${s.id}-${String(a.type)}`}
                    a={a}
                    stepId={s.id}
                    onUse={(x) => use(s.id, x)}
                    onBlank={() => byHand(s.id)}
                  />
                )}
                {hasCards && !isType && (
                  <button
                    type="button"
                    className="btn sm outline wz-cards-toggle"
                    aria-expanded={cardsOpen.has(s.id)}
                    onClick={() => toggleCards(s.id)}
                  >
                    <Icon
                      name={cardsOpen.has(s.id) ? 'chevron-up' : 'chevron-down'}
                      className="sm"
                    />
                    {t('Suggestions for this step')}
                  </button>
                )}
                {hasCards && !isType && cardsOpen.has(s.id) && (
                  <Suggestions
                    key={s.id}
                    a={a}
                    stepId={s.id}
                    onUse={(x) => use(s.id, x)}
                    onBlank={() => byHand(s.id)}
                  />
                )}
              </section>
            );
          })}
          {review && (
            <section id={`wzs-${REVIEW}`} className="wz-section" aria-labelledby={`wzf-${REVIEW}`}>
              {heading({ ...review, help: undefined }, t('Checks'))}
              {/* The untouched type reads as a hint here too, as on its own step (layout review V12). */}
              {quietErrors ? (
                c.problems.map((p) => (
                  <p key={p.message} className="hint">
                    {p.message}
                  </p>
                ))
              ) : (
                <ProblemList problems={c.problems} />
              )}
              {a.type && (
                <>
                  <AnswersList a={a} r={r} steps={steps} onEdit={jump} depthHint={depthHint} />
                  <PartsSummary c={c} />
                </>
              )}
            </section>
          )}
        </div>
      </div>
      {a.type && why && <p className="hint warn wz-why">{why}</p>}
      <ErrorAlert message={saveError} />
      <div className="wizard-footer wz-form-footer">
        <button
          type="button"
          className="btn primary"
          disabled={blocked}
          title={why}
          onClick={() => void create(a)}
        >
          <Icon name="plus" className="sm" />
          {commitLabel(from, toProject)}
        </button>
      </div>
    </div>
  );
}

/** The value once it has stopped changing for `ms`; a screen reader hears one line per pause, not per keystroke. */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return settled;
}
