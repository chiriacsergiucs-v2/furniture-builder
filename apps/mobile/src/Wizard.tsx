// The New-piece wizard as one form (ADR-310): the type and its cards, every section, the Checks, then the commit.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { cutlist } from '@furniture-builder/core/cutlist';
import { snapshotSvg } from '@furniture-builder/core/snapshot';
import {
  REVIEW,
  TYPE,
  check,
  createPiece,
  editedSinceWizard,
  fieldOptions,
  resolve,
  typeOf,
  visibleFields,
  visibleSteps,
} from '@furniture-builder/core/wizard/engine';
import { BASICS } from '@furniture-builder/core/wizard/steps';
import { generatorAt, type Suggestion } from '@furniture-builder/core/wizard/suggest';
import { t, tr } from '@furniture-builder/i18n';
import { Button } from './Button';
import { leave, useUnsaved } from './leaveGuard';
import { phone } from './device';
import { Head, Note, Picture, useForm } from './wizardForm';
import type { PlaceProps } from './places';
import { useAnnounce } from './useAnnounce';
import { Suggestions, WizardField } from './WizardFields';
import {
  answerText,
  depthHint,
  keepDraft,
  openWizard,
  readDraft,
  sectionAfter,
  sectionsOf,
  setAnswer,
  takeCard,
  sectionDefaults,
  type WizardState,
} from './wizardState';

export default function Wizard({
  design,
  update,
  addPiece,
  reopen = false,
}: Pick<PlaceProps, 'design' | 'update' | 'addPiece'> & {
  /** Opens with the piece's own answers, as a project piece's "Change in the wizard" does. */
  reopen?: boolean;
}) {
  const { styles } = useForm();
  const [decors] = useState(() => phone.decors());
  /** The reopened piece, or null for a new one (ADR-046). */
  const [from, setFrom] = useState<typeof design | null>(reopen ? design : null);
  const [state, setState] = useState<WizardState>(() => openWizard(decors, reopen ? design : null));
  const [offerDraft, setOfferDraft] = useState(() => !reopen && !!readDraft());
  const [cardsOpen, setCardsOpen] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  useAnnounce(message);
  // A new piece's answers are kept as a draft; a reopened piece's are not, so leaving asks.
  const changed =
    !!from && JSON.stringify(state.answers) !== JSON.stringify(openWizard(decors, from).answers);
  useUnsaved(changed ? t('Discard the answers?') : undefined);
  const saving = useRef(false);
  /** The reopened piece was changed in the editor since the wizard made it. */
  const [edited, setEdited] = useState(
    () => reopen && editedSinceWizard(design, openWizard(decors, design).answers),
  );
  const a = state.answers;
  const c = check(a);
  const sections = sectionsOf(a);
  const review = visibleSteps(a).find((s) => s.id === REVIEW);
  const hint = depthHint(a, c);
  const rows = c.model && c.design ? cutlist(c.model, c.design.materials) : [];
  const svg =
    c.model && c.design && c.model.panels.length
      ? snapshotSvg(c.model, c.design.materials, 260, true)
      : '';
  const sizeLine = c.model
    ? `${c.model.bounds.w} × ${c.model.bounds.h} × ${c.model.bounds.d} ${t('mm')} · ${t(
        '{n|# part|# parts}',
        { n: c.model.panels.length },
      )}`
    : '';

  useEffect(() => {
    // An untouched new piece is not a draft, and never replaces one that is still offered.
    if (!from && Object.keys(state.answers).length) keepDraft(state);
  }, [from, state]);

  // A jump scrolls to the section and says its name.
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<Record<string, number>>({});
  const [jumped, setJumped] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (!jumped) return;
    const timer = setTimeout(() => {
      scroll.current?.scrollTo({ y: tops.current[jumped.id] ?? 0 });
      const step = visibleSteps(a).find((s) => s.id === jumped.id);
      if (step)
        AccessibilityInfo.announceForAccessibility(
          step.id === REVIEW ? t('Checks') : tr(step.title),
        );
    }, 100);
    return () => clearTimeout(timer);
    // Only a new jump scrolls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumped]);
  const jump = (id: string) => setJumped({ id });

  const start = (piece: typeof design | null, next?: WizardState) => {
    setFrom(piece);
    const opened = openWizard(decors, piece);
    setEdited(!!piece && editedSinceWizard(piece, opened.answers));
    setState(next ?? opened);
    setCardsOpen([]);
    setMessage('');
    setOfferDraft(false);
  };
  const use = (stepId: string, card: Suggestion) => {
    const next = takeCard(state, stepId, card);
    setState(next.state);
    setCardsOpen((open) => open.filter((x) => x !== stepId));
    jump(next.jump);
  };
  const create = () => {
    if (saving.current) return;
    const res = createPiece(a, new Date().toISOString(), from ?? undefined);
    if (!res.ok) return;
    saving.current = true;
    if (from) {
      update(res.design);
      setFrom(res.design);
      setEdited(false);
      setMessage(t('Piece updated.'));
      saving.current = false;
    } else if (addPiece(res.design)) {
      keepDraft(undefined);
    } else {
      setMessage(t('The piece could not be saved on this phone.'));
      saving.current = false;
    }
  };

  return (
    <View style={styles.fill}>
      <ScrollView
        ref={scroll}
        style={styles.fill}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {from ? (
          <>
            <Note>
              {t(
                'Reopened with the answers it was made from. “Update piece” replaces “{name}” in place.',
                { name: from.name },
              )}
              {edited
                ? t(' It was changed in the editor since; those changes will be replaced.')
                : ''}
            </Note>
            <Button label={t('Start a new piece')} onPress={() => leave(() => start(null))} />
          </>
        ) : (
          design.wizard && (
            <Button
              label={t('Change “{name}” in the wizard', { name: tr(design.name) })}
              onPress={() => start(design)}
            />
          )
        )}
        {offerDraft && !from && (
          <View style={styles.card}>
            <Note>{t('You have a draft of a new piece from earlier in this session.')}</Note>
            <Button
              label={t('Continue where you left off')}
              onPress={() => start(null, readDraft())}
            />
            <Button
              label={t('Start over')}
              onPress={() => {
                keepDraft(undefined);
                start(null);
              }}
            />
          </View>
        )}
        <View style={styles.preview}>
          {svg ? (
            <Picture
              svg={svg}
              height={180}
              label={t('Preview of {name}', { name: c.design!.name })}
            />
          ) : (
            <Note>
              {a.type ? t('Fix the marked fields.') : t('Choose a type to see the piece.')}
            </Note>
          )}
          {!!sizeLine && <Note>{sizeLine}</Note>}
          {!!a.type && (
            <Button
              label={
                c.problems.length
                  ? t('Checks: {n|# problem|# problems}', { n: c.problems.length })
                  : t('No problems found.')
              }
              onPress={() => jump(REVIEW)}
            />
          )}
        </View>
        {sections.map((s) => {
          const fields = visibleFields(s, a);
          const problems = c.problems.filter((p) => p.step === s.id);
          // Problems not shown under a field of this section are listed here (ADR-008).
          const others = problems.filter((p) => !p.field || !fields.some((f) => f.id === p.field));
          const isType = s.id === TYPE;
          const first = isType ? fieldOptions(s.fields[0]!, a)[0] : undefined;
          const hasCards = !!a.type && !!generatorAt(a, s.id);
          const open = isType || cardsOpen.includes(s.id);
          return (
            <View
              key={s.id}
              style={styles.column}
              onLayout={(e) => {
                tops.current[s.id] = e.nativeEvent.layout.y;
              }}
            >
              <Head>{tr(s.title)}</Head>
              {!!s.help && <Note>{tr(s.help)}</Note>}
              {!isType && (
                <Button
                  label={t('Use defaults')}
                  name={t('Use defaults: {step}', { step: tr(s.title) })}
                  onPress={() => setState(sectionDefaults(state, s))}
                />
              )}
              {fields.map((f) => (
                <WizardField
                  key={`${from?.id}-${f.id}`}
                  f={f}
                  a={a}
                  set={(id, v) => setState((x) => setAnswer(x, id, v))}
                  // Before a type is chosen the missing type is a hint, listed under Checks (ADR-191).
                  problems={
                    isType && !a.type
                      ? []
                      : problems.filter((p) => p.field === f.id).map((p) => p.message)
                  }
                  hint={s.id === BASICS && f.id === 'depth' ? hint : undefined}
                />
              ))}
              {isType && !a.type && first && (
                <Button
                  label={t('Use {label}', { label: tr(first.label) })}
                  onPress={() => {
                    const next = setAnswer(state, 'type', first.value);
                    setState(next);
                    jump(sectionAfter(next.answers, TYPE));
                  }}
                />
              )}
              {others.map((p, i) => (
                <Note key={i} tone={p.severity === 'error' ? 'error' : 'warning'}>
                  {p.message}
                </Note>
              ))}
              {hasCards && !isType && (
                <Button
                  label={t('Suggestions for this step')}
                  on={open}
                  onPress={() =>
                    setCardsOpen((x) =>
                      x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id],
                    )
                  }
                />
              )}
              {hasCards && open && (
                <Suggestions
                  key={`${s.id}-${String(a.type)}`}
                  a={a}
                  stepId={s.id}
                  onUse={(x) => use(s.id, x)}
                />
              )}
            </View>
          );
        })}
        {review && (
          <View
            style={styles.column}
            onLayout={(e) => {
              tops.current[REVIEW] = e.nativeEvent.layout.y;
            }}
          >
            <Head>{t('Checks')}</Head>
            {c.problems.length === 0 && <Note>{t('No problems found.')}</Note>}
            {c.problems.map((p, i) => (
              <Note
                key={i}
                tone={!a.type ? undefined : p.severity === 'error' ? 'error' : 'warning'}
              >
                {p.message}
              </Note>
            ))}
            {!!a.type && (
              <>
                <Head>{t('Answers')}</Head>
                {visibleSteps(a)
                  .filter((s) => s.id !== REVIEW)
                  .map((s) => (
                    <View key={s.id} style={styles.card}>
                      <Note>
                        {`${tr(s.title)}: ${
                          s.id === TYPE
                            ? tr(typeOf(resolve(a))?.label ?? '')
                            : visibleFields(s, a)
                                .map((f) => `${tr(f.reviewLabel ?? f.label)}: ${answerText(f, a)}`)
                                .join(' · ')
                        }`}
                      </Note>
                      <Button
                        label={t('Edit')}
                        name={t('Edit {step}', { step: tr(s.title) })}
                        onPress={() => jump(s.id)}
                      />
                    </View>
                  ))}
                {!!hint && <Note>{hint}</Note>}
                <Head>{t('Parts')}</Head>
                <Note>
                  {t('{parts} parts · {sizes} different cut sizes · {pieces} pieces to cut', {
                    parts: c.model?.panels.length ?? 0,
                    sizes: rows.length,
                    pieces: rows.reduce((n, x) => n + x.quantity, 0),
                  })}
                </Note>
                {rows.slice(0, 12).map((x, i) => (
                  <Note key={i}>
                    {`${x.quantity} × ${tr(x.labels[0]!)} — ${x.length} × ${x.width} × ${x.thickness} ${t(
                      'mm',
                    )} ${tr(x.materialName)}`}
                  </Note>
                ))}
                {rows.length > 12 && (
                  <Note>
                    {t('…and {n} more in the parts list after creating.', { n: rows.length - 12 })}
                  </Note>
                )}
              </>
            )}
          </View>
        )}
      </ScrollView>
      <View style={styles.list}>
        {!!a.type && c.errors > 0 && (
          <Note tone="warning">{t('Fix the problems listed under Checks first')}</Note>
        )}
        <View accessibilityLiveRegion="polite">{!!message && <Note>{message}</Note>}</View>
        <Button
          label={from ? t('Update piece') : t('Create piece')}
          disabled={!c.design || c.errors > 0}
          onPress={create}
        />
      </View>
    </View>
  );
}
