// More › Cut list optimizer (ADR-326): typed part sizes and one board, laid out without a design, as the web app's
// `src/ui/Optimizer.tsx`. The last list stays on this phone.
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  defaultOptimizerInput,
  emptyOptimizerPart,
  MAX_PART_QUANTITY,
  optimizerJob,
  parseOptimizerInput,
  type OptimizerInput,
  type OptimizerPart,
  type OptimizerProblem,
} from '@furniture-builder/core/optimizer';
import { Button } from './Button';
import { phone } from './device';
import { optimizerRows } from './optimizerData';
import { Board, useLayouts } from './Sheets';
import { themed } from './theme';

const problemText = (p: OptimizerProblem) =>
  ({
    required: t('Enter a value.'),
    whole: t('Enter whole millimetres.'),
    min: t('Too small.'),
    max: t('At most {max}.', { max: MAX_PART_QUANTITY }),
  })[p];

function Field(props: {
  label: string;
  value: string;
  problem?: OptimizerProblem;
  text?: boolean;
  onChange: (v: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <Text style={styles.note}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        value={props.value}
        keyboardType={props.text ? 'default' : 'number-pad'}
        onChangeText={props.onChange}
        style={[styles.input, props.problem && styles.invalid]}
      />
      {props.problem && (
        <Text accessibilityRole="alert" style={styles.error}>
          {problemText(props.problem)}
        </Text>
      )}
    </View>
  );
}

export default function OptimizerScreen() {
  const styles = useStyles();
  const [input, setInput] = useState<OptimizerInput>(
    () => parseOptimizerInput(phone.setting('optimizer') ?? null) ?? defaultOptimizerInput(),
  );
  const [kept, setKept] = useState(true);
  const change = (next: OptimizerInput) => {
    setInput(next);
    setKept(phone.saveSetting('optimizer', JSON.stringify(next)));
  };
  const set = (patch: Partial<OptimizerInput>) => change({ ...input, ...patch });
  const setPart = (id: string, patch: Partial<OptimizerPart>) =>
    set({ parts: input.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const check = optimizerJob(input);
  // By the job's text: the same values do not lay out again.
  const key = check.job ? JSON.stringify(check.job) : '';
  const wanted = useMemo(
    () =>
      key
        ? { jobs: [JSON.parse(key) as NonNullable<ReturnType<typeof optimizerJob>['job']>] }
        : undefined,
    [key],
  );
  // A longer wait than on a piece: the layout runs on the screen's own thread, so it must not start mid-typing.
  const layout = useLayouts(wanted, 700);
  const result = layout?.results?.[0];

  return (
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      {!kept && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('This list could not be saved on this phone.')}
        </Text>
      )}
      <Text accessibilityRole="header" style={styles.head}>
        {t('Board')}
      </Text>
      <View style={styles.row}>
        <Field
          label={t('Sheet length (mm)')}
          value={input.sheetLength}
          problem={check.problems.sheetLength}
          onChange={(v) => set({ sheetLength: v })}
        />
        <Field
          label={t('Sheet width (mm)')}
          value={input.sheetWidth}
          problem={check.problems.sheetWidth}
          onChange={(v) => set({ sheetWidth: v })}
        />
      </View>
      <View style={styles.row}>
        <Field
          label={t('Saw cut (mm)')}
          value={input.kerf}
          problem={check.problems.kerf}
          onChange={(v) => set({ kerf: v })}
        />
        <Field
          label={t('Trim per edge (mm)')}
          value={input.trim}
          problem={check.problems.trim}
          onChange={(v) => set({ trim: v })}
        />
      </View>
      <Button
        label={t('Grain locked: parts never turn (length along the sheet length)')}
        toggle
        on={input.grain}
        onPress={() => set({ grain: !input.grain })}
      />
      <Text accessibilityRole="header" style={styles.head}>
        {t('Parts')}
      </Text>
      {input.parts.map((p, i) => (
        <View key={p.id} style={styles.part}>
          <Text style={styles.name}>{t('Part {n}', { n: i + 1 })}</Text>
          <Field
            label={t('Name')}
            text
            value={p.label}
            onChange={(v) => setPart(p.id, { label: v })}
          />
          <View style={styles.row}>
            <Field
              label={t('Length (mm)')}
              value={p.length}
              problem={check.problems[`${p.id}.length`]}
              onChange={(v) => setPart(p.id, { length: v })}
            />
            <Field
              label={t('Width (mm)')}
              value={p.width}
              problem={check.problems[`${p.id}.width`]}
              onChange={(v) => setPart(p.id, { width: v })}
            />
            <Field
              label={t('Qty')}
              value={p.quantity}
              problem={check.problems[`${p.id}.quantity`]}
              onChange={(v) => setPart(p.id, { quantity: v })}
            />
          </View>
          <Button
            label={t('Remove part {n}', { n: i + 1 })}
            onPress={() => {
              const parts = input.parts.filter((x) => x.id !== p.id);
              set({ parts: parts.length ? parts : [emptyOptimizerPart()] });
            }}
          />
        </View>
      ))}
      <Button
        label={t('Add a part')}
        onPress={() => set({ parts: [...input.parts, emptyOptimizerPart()] })}
      />
      <Text accessibilityRole="header" style={styles.head}>
        {t('Result')}
      </Text>
      {check.filled === 0 ? (
        <Text style={styles.note}>{t('Add at least one part with its length and width.')}</Text>
      ) : !check.job ? (
        <Text style={styles.note}>{t('Fix the fields marked above to lay out the sheets.')}</Text>
      ) : !layout ? (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          {t('Laying out sheets…')}
        </Text>
      ) : !result ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(
            'The sheet layout failed. Check the sheet and part sizes, then change one to run it again.',
          )}
        </Text>
      ) : (
        wanted && (
          <Board job={wanted.jobs[0]!} result={result} rows={optimizerRows(input)} colour="#ddd" />
        )
      )}
    </ScrollView>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10 },
    row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    part: {
      gap: 6,
      paddingBottom: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    field: { flex: 1 },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 12, color: colours.muted },
    error: { fontSize: 13, color: colours.error },
    input: {
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
    invalid: { borderColor: colours.error },
  }),
);
