// ADR-326: the state of the native New-piece wizard. Every option, range, problem and size comes from the shared
// wizard engine (ADR-004). No screen code, so the root tests can cover it.
import { boardChoices } from '@furniture-builder/core/boards';
import type { Decor } from '@furniture-builder/core/materials';
import type { Design } from '@furniture-builder/core/types';
import {
  REVIEW,
  TYPE,
  fieldOptions,
  nextOpenStep,
  reopenAnswers,
  resolve,
  stepsWriting,
  visibleFields,
  visibleSteps,
  withType,
  type Check,
} from '@furniture-builder/core/wizard/engine';
import {
  BASICS,
  compartmentsOf,
  contentText,
  listOf,
  setWizardBoards,
} from '@furniture-builder/core/wizard/steps';
import { generatorAt, type Suggestion } from '@furniture-builder/core/wizard/suggest';
import type { Answers, AnswerValue, FieldDef, StepDef } from '@furniture-builder/core/wizard/types';
import { t, tr } from '@furniture-builder/i18n';

export interface WizardState {
  answers: Answers;
  /** Sections the person answered or a card covered. */
  done: string[];
}

/**
 * Sets the offered boards (ADR-164) and gives the state the wizard starts from: empty for a new piece, the stored
 * answers for a reopened one. The boards are set first: a stored decor board is answered by the piece's own (ADR-194).
 */
export function openWizard(decors: readonly Decor[], from: Design | null): WizardState {
  setWizardBoards(decors.length ? boardChoices(null, null, decors) : null, undefined, from);
  const answers = (from && reopenAnswers(from)) ?? {};
  return { answers, done: from ? visibleSteps(answers).map((s) => s.id) : [] };
}

/** The draft of a new piece, kept while the app runs (ADR-211). */
let draft: WizardState | undefined;
export const readDraft = () => draft;
export const keepDraft = (s: WizardState | undefined) => {
  draft = s;
};

const withDone = (done: string[], ids: string[]) => [...new Set([...done, ...ids])];

/** A new type keeps only the Size answers it can use (ADR-191); the sections start over. */
export function setAnswer(s: WizardState, id: string, v: AnswerValue): WizardState {
  if (id === 'type') return { answers: withType(s.answers, String(v)), done: [TYPE] };
  const owner = visibleSteps(s.answers).find((x) => x.fields.some((f) => f.id === id));
  return {
    answers: { ...s.answers, [id]: v },
    done: owner ? withDone(s.done, [owner.id]) : s.done,
  };
}

/** One section back to the type's defaults. */
export function sectionDefaults(s: WizardState, step: StepDef): WizardState {
  return {
    answers: Object.fromEntries(
      Object.entries(s.answers).filter(([k]) => !step.fields.some((f) => f.id === k)),
    ),
    done: withDone(s.done, [step.id]),
  };
}

/** A card stores only the keys its axes write; the steps it covers are done; `jump`: the next open section. */
export function takeCard(
  s: WizardState,
  stepId: string,
  card: Suggestion,
): { state: WizardState; jump: string } {
  const gen = generatorAt(s.answers, stepId);
  const covered = stepsWriting(card.answers, gen ? gen.axes.flatMap((x) => x.writes) : []);
  const done = withDone(s.done, [stepId, ...covered]);
  return {
    state: { answers: card.answers, done },
    jump: nextOpenStep(card.answers, stepId, new Set(done)),
  };
}

/** The section after `id`, or the Checks. */
export function sectionAfter(a: Answers, id: string): string {
  const list = visibleSteps(a);
  return list[Math.min(list.findIndex((s) => s.id === id) + 1, list.length - 1)]!.id;
}

/** Before a type is chosen only the type shows: the other sections belong to a type. */
export const sectionsOf = (a: Answers): StepDef[] =>
  visibleSteps(a).filter((s) => s.id !== REVIEW && (s.id === TYPE || !!a.type));

/** What a typed number field answers: the number, else the text, which then shows as a problem (ADR-008). */
export const numberAnswer = (text: string): AnswerValue => {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) ? n : text;
};

/** One field's answer as text, for the answers list. */
export function answerText(f: FieldDef, a: Answers): string {
  const r = resolve(a);
  const v = r[f.id];
  const opts = fieldOptions(f, a);
  const label = (x: unknown) => tr(opts.find((o) => o.value === x)?.label ?? String(x ?? ''));
  switch (f.kind) {
    case 'text':
      return String(v ?? '');
    case 'int':
      return f.unit ? `${String(v ?? '')} ${t('mm')}` : String(v ?? '');
    case 'choice':
      return label(v);
    case 'compartments':
      return compartmentsOf(r).map(contentText).join(' | ');
    case 'perCompartment':
      return listOf<string>(r, f.id, opts[0]?.value ?? '')
        .map(label)
        .join(' | ');
    case 'perCompartmentMm':
      return listOf<number>(r, f.id, 0)
        .map((n) => `${n} ${t('mm')}`)
        .join(' | ');
  }
}

/** The built depth against the entered one; nothing without a Depth field or a model. */
export function depthHint(a: Answers, c: Check): string | undefined {
  const entered = resolve(a).depth;
  const depth = c.model?.bounds.d;
  const asked = visibleSteps(a).some(
    (s) => s.id === BASICS && visibleFields(s, a).some((f) => f.id === 'depth'),
  );
  if (typeof entered !== 'number' || depth === undefined || !asked) return undefined;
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
