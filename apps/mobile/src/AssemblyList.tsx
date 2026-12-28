// The assembly steps on screen (ADR-174), following `src/ui/Assembly.tsx`: the project's order of pieces (ADR-178),
// then each piece's steps, with a picture of the shown step, and the user's own order, names and merges (ADR-207,
// ADR-300). Steps and pictures come from the core.
import {
  ASSEMBLY_GUIDANCE,
  assemblySteps,
  boxTitle,
  fastenerLines,
  hardwareLine,
  mergeStep,
  moveStep,
  partName,
  prepLines,
  renameStep,
  stepInstruction,
  stepLitIds,
  stepTitle,
  type AssemblyStep,
  type OrderEntry,
  type StepPart,
} from '@furniture-builder/core/assembly';
import type { FastenerChoice } from '@furniture-builder/core/fasteners';
import { stepPictureSvg } from '@furniture-builder/core/snapshot';
import type { AssemblyEdit } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { piecesOf, type Piece } from './assemblySheet';
import { Button } from './Button';
import type { OutputData } from './outputData';
import { confirm } from './projectFields';
import { themed } from './theme';

type Change = (itemId: string | null, edit: AssemblyEdit | undefined) => void;

function entryText(e: OrderEntry): string {
  const name =
    e.kind === 'sink'
      ? t('Sink cut-out {w} × {d} mm', { w: e.size![0], d: e.size![1] })
      : tr(e.name);
  return e.times > 1 ? `${name} × ${e.times}` : name;
}

const partText = (p: StepPart) =>
  `${p.quantity} × ${partName(p.label, 'app')} ${p.size[0]} × ${p.size[1]} × ${p.size[2]} ${t('mm')}`;

/** `change` absent: the steps are only shown. */
export function AssemblyList(props: { data: OutputData; header: ReactElement; change?: Change }) {
  const styles = useStyles();
  const { data, change } = props;
  const { pieces, stages } = useMemo(() => piecesOf(data), [data]);
  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      {props.header}
      <View style={styles.section}>
        {stages.length > 0 && (
          <View style={styles.piece}>
            <Text accessibilityRole="header" style={styles.head}>
              {t('Project order')}
            </Text>
            {stages.map((s) => (
              <View key={s.id}>
                <Text style={styles.name}>{`${s.n}. ${s.title}`}</Text>
                {s.entries.map((e) => (
                  <Text key={e.ids[0]} style={styles.note}>
                    {entryText(e)}
                    {e.wall !== undefined ? ` · ${t('Wall {n}', { n: e.wall + 1 })}` : ''}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}
        <Text style={styles.note}>
          {t(
            'The order comes from where the parts sit: what the others stand on first, then what they carry. No screw, dowel or drilling is named; your own fastener list is quoted per joint type when you set one.',
          )}{' '}
          {tr(ASSEMBLY_GUIDANCE)}
        </Text>
        {pieces.map((p) => (
          <PieceSteps
            key={p.itemId ?? p.design.id}
            piece={p}
            choices={data.fasteners.choices}
            change={change}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function PieceSteps({
  piece,
  choices,
  change,
}: {
  piece: Piece;
  choices: FastenerChoice[];
  change?: Change;
}) {
  const styles = useStyles();
  const { design, model, materials, itemId } = piece;
  const steps = useMemo(() => assemblySteps(model, design.assembly), [model, design.assembly]);
  // The shown step by its id, so it stays the same step when the steps move (ADR-207).
  const [current, setCurrent] = useState<AssemblyStep['id']>();
  const [naming, setNaming] = useState<{ id: AssemblyStep['id']; text: string }>();
  const [width, setWidth] = useState(0);
  const shown = steps.find((s) => s.id === current);
  const picture = useMemo(
    () => shown && stepPictureSvg(model, materials, new Set(stepLitIds(shown)), 480),
    [model, materials, shown],
  );
  const name = tr(design.name);
  const move = (s: AssemblyStep, dir: -1 | 1) => {
    const edit = moveStep(steps, s.id, dir, design.assembly);
    if (edit) change!(itemId, edit);
  };
  return (
    <View style={styles.piece} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text accessibilityRole="header" style={styles.head}>
        {piece.times > 1 ? `${name} × ${piece.times}` : name}
      </Text>
      {change && design.assembly && (
        <Button
          label={t('Reset the steps')}
          name={`${t('Reset the steps')}: ${name}`}
          onPress={() =>
            confirm(
              t('Reset the steps of {name} to the generated order and titles?', { name }),
              t('Reset the steps'),
              () => change(itemId, undefined),
            )
          }
        />
      )}
      {steps.map((s, i) => {
        const title = stepTitle(s, 'app');
        const at = `${s.n}. ${title}`;
        const on = s.id === current;
        const fixings = [
          ...fastenerLines(s, choices, 'app'),
          ...s.hardware.map((h) => hardwareLine(h, 'app')),
        ];
        return (
          <View key={s.id} style={styles.step}>
            <Text accessibilityRole="header" style={styles.name}>
              {at}
            </Text>
            <Text style={styles.note}>{stepInstruction(s, 'app')}</Text>
            {[...prepLines(s, 'app'), ...s.parts.map(partText)].map((line, k) => (
              <Text key={k} style={styles.line}>
                {line}
              </Text>
            ))}
            {s.boxes.map((b, k) => (
              <View key={`b${k}`}>
                <Text style={styles.line}>{boxTitle(b, 'app')}</Text>
                {b.parts.map((part, n) => (
                  <Text key={n} style={[styles.line, styles.inner]}>
                    {partText(part)}
                  </Text>
                ))}
              </View>
            ))}
            {s.again.map((part, k) => (
              <Text key={`a${k}`} style={styles.line}>
                {partText(part)}
              </Text>
            ))}
            {fixings.map((line, k) => (
              <Text key={`f${k}`} style={styles.note}>
                {line}
              </Text>
            ))}
            <View style={styles.row}>
              {stepLitIds(s).length > 0 && (
                <Button
                  label={t('Show step')}
                  name={`${t('Show step')}: ${at}`}
                  on={on}
                  onPress={() => setCurrent(on ? undefined : s.id)}
                />
              )}
              {change && (
                <>
                  <Button
                    label="↑"
                    name={`${t('Move step up')}: ${at}`}
                    disabled={i === 0}
                    onPress={() => move(s, -1)}
                  />
                  <Button
                    label="↓"
                    name={`${t('Move step down')}: ${at}`}
                    disabled={i === steps.length - 1}
                    onPress={() => move(s, 1)}
                  />
                  <Button
                    label={t('Rename step')}
                    name={`${t('Rename step')}: ${at}`}
                    onPress={() => setNaming({ id: s.id, text: title })}
                  />
                  <Button
                    label={t('Merge with the next step')}
                    name={`${t('Merge with the next step')}: ${at}`}
                    disabled={i === steps.length - 1}
                    onPress={() => {
                      const edit = mergeStep(steps, s.id, design.assembly);
                      if (edit) change(itemId, edit);
                    }}
                  />
                </>
              )}
            </View>
            {change && naming?.id === s.id && (
              <View style={styles.row}>
                <TextInput
                  accessibilityLabel={t('Name of the step (empty: the generated title “{title}”)', {
                    title,
                  })}
                  autoFocus
                  selectTextOnFocus
                  maxLength={120}
                  value={naming.text}
                  onChangeText={(text) => setNaming({ id: s.id, text })}
                  style={styles.input}
                />
                <Button
                  label={t('Save')}
                  onPress={() => {
                    setNaming(undefined);
                    change(itemId, renameStep(steps, s.id, naming.text, design.assembly));
                  }}
                />
                <Button label={t('Cancel')} onPress={() => setNaming(undefined)} />
              </View>
            )}
            {on && picture && width > 0 && (
              <View accessible accessibilityRole="image" accessibilityLabel={at}>
                <SvgXml xml={picture} width={width} height={width * 0.75} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    section: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
    piece: { gap: 8 },
    step: {
      gap: 4,
      paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    name: { fontSize: 15, fontWeight: '600', color: colours.ink },
    line: { fontSize: 14, color: colours.ink },
    inner: { paddingLeft: 12 },
    note: { fontSize: 12, color: colours.muted },
    input: {
      minHeight: 48,
      minWidth: 160,
      flexGrow: 1,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
  }),
);
