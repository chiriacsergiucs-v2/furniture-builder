/**
 * Fill a wall (ADR-103): width, depth and height of a wall, then suggested mixes of tall and base cabinets that fill
 * it exactly, each drawn like a catalog card. Refine narrows the mixes; "Use this mix" saves and opens a project.
 * The mixes are worked out in `packages/core/src/wallfill.ts`; this file only collects the answers and shows the result.
 */
import { useEffect, useMemo, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import {
  BASE_HEIGHT,
  TALL_HEIGHT,
  WALL_DEPTH,
  WALL_HEIGHT,
  MIXES_FIRST,
  WALL_DEFAULTS,
  checkWall,
  suggestMixes,
  type Mix,
  type WallIssue,
  type WallInput,
} from '@furniture-builder/core/wallfill';
import { saveProject } from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import { ErrorAlert, Steps } from './controls';
import { Dialog } from './Dialogs';
import {
  FillFooter,
  Field,
  MixCardFrame,
  mixPicture,
  RefineFields,
  RowAndTallChoices,
  Problems,
  ResultProblems,
  num,
  opt,
  useDiscardGuard,
  useFillSteps,
  WidthDepthFields,
  type RefineAnswers,
} from './fillParts';
import { confirmLeaveTemplate } from './leaveTemplate';

type StepId = 'wall' | 'mixes' | 'refine';
const STEPS: { id: StepId; label: string }[] = [
  { id: 'wall', label: t('Wall') },
  { id: 'mixes', label: t('Suggestions') },
  { id: 'refine', label: t('Refine') },
];

/** What the user typed, kept as text so a wrong entry shows as a problem instead of vanishing (ADR-008). */
interface Form extends RefineAnswers {
  width: string;
  depth: string;
  height: string;
  tallDepth: string;
  pieces: string;
  equalFronts: string;
}

const START: Form = {
  width: '3000',
  depth: '560',
  height: '2400',
  tallDepth: '',
  minWidth: String(WALL_DEFAULTS.minWidth),
  maxWidth: String(WALL_DEFAULTS.maxWidth),
  baseHeight: String(BASE_HEIGHT),
  pieces: '',
  tallCount: '',
  tallPosition: 'auto',
  shelves: '',
  drawers: '',
  door: '',
  equalFronts: '',
  wallRow: 'always',
  wallHeight: String(WALL_HEIGHT),
  tallHeight: String(TALL_HEIGHT),
  wallDepth: String(WALL_DEPTH),
};

/** The answers asked on the Wall step; the rest are on Refine. */
const WALL_STEP: WallIssue['field'][] = ['width', 'depth', 'height', 'tallDepth'];

/** Empty = any (absent); anything else goes to the core as a number, which reports what is wrong with it. */

function toInput(f: Form): WallInput {
  return {
    width: num(f.width),
    depth: num(f.depth),
    height: num(f.height),
    tallDepth: opt(f.tallDepth),
    minWidth: opt(f.minWidth),
    maxWidth: opt(f.maxWidth),
    baseHeight: opt(f.baseHeight),
    pieces: opt(f.pieces),
    tallCount: opt(f.tallCount),
    tallPosition: f.tallPosition === 'auto' ? undefined : f.tallPosition,
    atLeast: { shelves: opt(f.shelves), drawers: opt(f.drawers), door: opt(f.door) },
    equalFronts: opt(f.equalFronts),
    wallRow: f.wallRow,
    wallHeight: opt(f.wallHeight),
    tallHeight: opt(f.tallHeight),
    wallDepth: opt(f.wallDepth),
  };
}

function MixCard({ m, onUse }: { m: Mix; onUse: () => void }) {
  const src = useMemo(() => mixPicture(m), [m]);
  return (
    <MixCardFrame
      src={src}
      alt={
        m.wallWidths
          ? t('Mix: wall {wall} mm, {widths} mm', { wall: m.wallWidths, widths: m.widths })
          : t('Mix: {widths} mm', { widths: m.widths })
      }
      warnings={m.warnings}
      label={t('Use this mix')}
      onUse={onUse}
    >
      {m.wallWidths && (
        <span className="wz-card-label num wf-wall">{t('Wall: {w} mm', { w: m.wallWidths })}</span>
      )}
      <span className="wz-card-label num">
        <strong>{m.widths}</strong> {t('mm')}
      </span>
      <span className="wz-card-label">{m.summary}</span>
    </MixCardFrame>
  );
}

export function WallFillDialog({
  open,
  onClose,
  onOpened,
}: {
  open: boolean;
  onClose: () => void;
  onOpened: () => void;
}) {
  const guard = useDiscardGuard(onClose);
  return (
    <Dialog
      open={open}
      onClose={guard.close}
      title={t('Fill a wall')}
      wide
      backdropClose={!guard.dirty}
    >
      {open && (
        <WallFill
          onClose={onClose}
          onCancel={guard.close}
          onDirty={guard.setDirty}
          onOpened={onOpened}
        />
      )}
    </Dialog>
  );
}

function WallFill({
  onClose,
  onCancel,
  onDirty,
  onOpened,
}: {
  onClose: () => void;
  onCancel: () => void;
  onDirty: (dirty: boolean) => void;
  onOpened: () => void;
}) {
  const openProject = useDesign((s) => s.openProject);
  const [form, setForm] = useState<Form>(START);
  // The answers the cards were made from: set by "Show suggestions" and "Suggest again"; none until then (ADR-193).
  const [applied, setApplied] = useState<Form | null>(null);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(START);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const result = useMemo(() => (applied ? suggestMixes(toInput(applied)) : null), [applied]);
  const { step, problems, saveError, problemId, problem, go, suggest, submit, footer, openMix } =
    useFillSteps<'wall', WallIssue>({
      start: 'wall',
      fieldOf: (d) => d.field,
      stepOf: (d) => (WALL_STEP.includes(d.field) ? 'wall' : 'refine'),
      check: () => checkWall(toInput(form)),
      apply: () => setApplied(form),
      applied: applied !== null,
      onClose,
      onOpened,
    });
  const pickMix = (m: Mix) =>
    openMix(async () => {
      if (!(await confirmLeaveTemplate())) return false;
      await saveProject(m.project);
      openProject(m.project);
    });
  return (
    <form className="wizard wall-fill" onSubmit={submit} noValidate>
      <Steps
        label={t('Fill a wall steps')}
        current={step}
        onSelect={(id) => (id === 'mixes' ? suggest() : go(id as StepId))}
        steps={STEPS.map((s) => ({ ...s, done: s.id === 'wall' && applied !== null }))}
      />
      {step === 'wall' && (
        <section aria-label={t('Wall')}>
          <h3>{t('Wall')}</h3>
          <p className="hint">
            {t(
              'The space to fill, in mm. Pieces taller than the height are still suggested, with a warning.',
            )}
          </p>
          <div className="wf-grid">
            <WidthDepthFields form={form} set={set} problem={problem} />
            <Field
              label={t('Height')}
              value={form.height}
              onChange={set('height')}
              problem={problem('height')}
            />
            <Field
              label={t('Tall cabinet depth')}
              value={form.tallDepth}
              onChange={set('tallDepth')}
              placeholder={t('same as depth')}
              problem={problem('tallDepth')}
            />
          </div>
          <Problems list={problems} idOf={problemId} />
        </section>
      )}
      {step === 'refine' && (
        <section aria-label={t('Refine')}>
          <h3>{t('Refine')}</h3>
          <p className="hint">
            {t(
              'Leave a field empty for any. The width range is your choice; shelves wider than the shelf-span guidance get a centre divider.',
            )}
          </p>
          <RefineFields
            form={form}
            set={set}
            problem={problem}
            afterBase={
              <Field
                label={t('Number of pieces')}
                value={form.pieces}
                onChange={set('pieces')}
                problem={problem('pieces')}
                unit=""
                placeholder={t('any')}
              />
            }
            beforeWall={
              <Field
                label={t('Equal fronts')}
                value={form.equalFronts}
                onChange={set('equalFronts')}
                problem={problem('equalFronts')}
                unit=""
                placeholder={t('off')}
                hint={t('Every door the same width; insides left empty to configure later.')}
              />
            }
          />
          <RowAndTallChoices form={form} onChange={(p) => setForm((f) => ({ ...f, ...p }))} />
          <Problems list={problems} idOf={problemId} />
        </section>
      )}
      {step === 'mixes' && applied && result && (
        <section className="wz-suggest" aria-label={t('Suggested mixes')}>
          <div className="card-title">
            <span>{t('Suggested mixes')}</span>
            <span className="hint">
              {t('{width} mm wall · best {n}, each checked for problems', {
                width: toInput(applied).width,
                n: MIXES_FIRST,
              })}
            </span>
          </div>
          <ResultProblems problems={result.problems} />
          {result.mixes.length > 0 && (
            <ul className="wz-cards wf-cards">
              {result.mixes.map((m) => (
                <MixCard key={m.key} m={m} onUse={() => void pickMix(m)} />
              ))}
            </ul>
          )}
          <ErrorAlert message={saveError} />
        </section>
      )}
      <FillFooter
        backDisabled={step === 'wall'}
        onClose={onCancel}
        {...footer('wall', t('Show suggestions'))}
      />
    </form>
  );
}
