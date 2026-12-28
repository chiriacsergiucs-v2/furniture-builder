// One wizard field by its kind, and the suggestion cards (ADR-044, ADR-045). No branch here knows a construction type.
import { useDeferredValue, useMemo, useState } from 'react';
import { View } from 'react-native';
import { MAX_DRAWERS } from '@furniture-builder/core/counts';
import { snapshotSvg } from '@furniture-builder/core/snapshot';
import { fieldOptions, fieldRange, resolve } from '@furniture-builder/core/wizard/engine';
import { compartmentsOf, contentUses, listOf } from '@furniture-builder/core/wizard/steps';
import { CARDS_FIRST, suggestions, type Suggestion } from '@furniture-builder/core/wizard/suggest';
import type {
  Answers,
  AnswerValue,
  Compartment,
  FieldDef,
} from '@furniture-builder/core/wizard/types';
import { t, tr } from '@furniture-builder/i18n';
import { Button } from './Button';
import {
  Choices,
  Head,
  Note,
  NumberField,
  Picture,
  Stepper,
  TextField,
  useForm,
} from './wizardForm';
import { numberAnswer } from './wizardState';

export function WizardField({
  f,
  a,
  set,
  problems,
  hint,
}: {
  f: FieldDef;
  a: Answers;
  set: (id: string, v: AnswerValue) => void;
  /** This field's problems, shown under it. */
  problems: string[];
  hint?: string;
}) {
  const { styles } = useForm();
  const r = resolve(a);
  const v = r[f.id];
  const options = fieldOptions(f, a).map((o) => ({
    value: o.value,
    label: tr(o.label),
    help: o.help && tr(o.help),
  }));
  const label = tr(f.label);
  const { min, max } = fieldRange(f, a);
  const byValue = f.helpByValue?.[String(v)];
  const help = hint ?? (byValue ? tr(byValue) : f.help && tr(f.help));
  const invalid = problems.length > 0;
  const under = (
    <>
      {!!help && <Note>{help}</Note>}
      {problems.map((m) => (
        <Note key={m} tone="error">
          {m}
        </Note>
      ))}
    </>
  );
  const sameAsFirst = <T,>(list: T[]) =>
    list.length > 1 && (
      <View style={styles.row}>
        <Button
          label={t('Apply compartment 1 to all')}
          onPress={() =>
            set(f.id, list.map(() => structuredClone(list[0])) as unknown as AnswerValue)
          }
        />
      </View>
    );

  switch (f.kind) {
    case 'text':
      return (
        <View style={styles.field}>
          <TextField
            label={label}
            value={String(v ?? '')}
            invalid={invalid}
            onChange={(x) => set(f.id, x)}
          />
          {under}
        </View>
      );
    case 'int':
      return (
        <View style={styles.field}>
          {f.unit || max - min > 20 ? (
            <NumberField
              label={
                f.unit
                  ? t('{label} ({min}–{max} mm)', { label, min, max })
                  : t('{label} ({min}–{max})', { label, min, max })
              }
              value={String(v ?? '')}
              invalid={invalid}
              onChange={(x) => set(f.id, numberAnswer(x))}
            />
          ) : (
            <Stepper
              label={label}
              value={typeof v === 'number' ? v : min}
              min={min}
              max={max}
              onChange={(x) => set(f.id, x)}
            />
          )}
          {under}
        </View>
      );
    case 'choice':
      return (
        <View style={styles.field}>
          <Choices
            label={label}
            value={String(v ?? '')}
            options={options}
            onChange={(x) => set(f.id, x)}
          />
          {under}
        </View>
      );
    case 'compartments': {
      const list = compartmentsOf(r);
      const put = (i: number, c: Compartment) =>
        set(
          f.id,
          list.map((x, j) => (j === i ? c : x)),
        );
      return (
        <View style={styles.column}>
          {sameAsFirst(list)}
          {list.map((c, i) => (
            <View key={i} style={styles.column}>
              <Choices
                label={`${label} ${i + 1}`}
                value={c.kind}
                options={options}
                onChange={(kind) => put(i, { ...c, kind })}
              />
              {contentUses(c.kind).includes('shelves') && (
                <Stepper
                  label={t('Shelves')}
                  name={t('Shelves in compartment {n}', { n: i + 1 })}
                  value={c.shelves}
                  min={1}
                  max={max}
                  onChange={(shelves) => put(i, { ...c, shelves })}
                />
              )}
              {contentUses(c.kind).includes('drawers') && (
                <Stepper
                  label={t('Drawers')}
                  name={t('Drawers in compartment {n}', { n: i + 1 })}
                  value={c.drawers}
                  min={1}
                  max={MAX_DRAWERS}
                  onChange={(drawers) => put(i, { ...c, drawers })}
                />
              )}
            </View>
          ))}
          {under}
        </View>
      );
    }
    case 'perCompartment': {
      const list = listOf<string>(r, f.id, options[0]?.value ?? '');
      return (
        <View style={styles.column}>
          {sameAsFirst(list)}
          {list.map((x, i) => (
            <Choices
              key={i}
              label={`${label} ${i + 1}`}
              value={x}
              options={options}
              onChange={(y) =>
                set(
                  f.id,
                  list.map((z, j) => (j === i ? y : z)),
                )
              }
            />
          ))}
          {under}
        </View>
      );
    }
    case 'perCompartmentMm': {
      const list = listOf<number>(r, f.id, 0);
      return (
        <View style={styles.column}>
          <Note>{label}</Note>
          {list.map((x, i) => (
            <NumberField
              key={i}
              label={t('Compartment {n}', { n: i + 1 })}
              value={String(x)}
              invalid={invalid}
              onChange={(y) =>
                set(
                  f.id,
                  list.map((z, j) => (j === i ? (numberAnswer(y) as number) : z)),
                )
              }
            />
          ))}
          {under}
        </View>
      );
    }
  }
}

function Card({ s, onUse }: { s: Suggestion; onUse: () => void }) {
  const { styles } = useForm();
  const svg = useMemo(() => snapshotSvg(s.model, s.design.materials, 160, true), [s]);
  return (
    <View style={styles.card}>
      <Picture svg={svg} height={110} />
      <Note>{s.isDefault ? `${t('Default')}: ${s.label}` : s.label}</Note>
      {s.notes.map((m, i) => (
        <Note key={i} tone="warning">
          {m}
        </Note>
      ))}
      <Button
        label={t('Use this')}
        name={t('Use this: {label}', { label: s.label })}
        onPress={onUse}
      />
    </View>
  );
}

export function Suggestions({
  a,
  stepId,
  onUse,
}: {
  a: Answers;
  stepId: string;
  onUse: (s: Suggestion) => void;
}) {
  const { styles } = useForm();
  const [shown, setShown] = useState(CARDS_FIRST);
  const deferred = useDeferredValue(a);
  const list = useMemo(() => suggestions(deferred, stepId), [deferred, stepId]);
  return (
    <View style={styles.column}>
      <Head>{t('Suggested combinations')}</Head>
      {list.length === 0 && (
        <Note>{t('No combination fits these sizes without errors; set the answers by hand.')}</Note>
      )}
      {list.slice(0, shown).map((s) => (
        <Card key={s.key} s={s} onUse={() => onUse(s)} />
      ))}
      {list.length > shown && (
        <Button
          label={t('Show more ({n})', { n: list.length - shown })}
          onPress={() => setShown(shown + CARDS_FIRST)}
        />
      )}
    </View>
  );
}
