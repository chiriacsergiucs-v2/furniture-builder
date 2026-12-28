// Fill a wall (ADR-103) and Fill the room (ADR-173) on the phone: the typed answers, then the shared fills' mixes. The
// mixes are worked out in core (`wallfill`, `roomfill`); this file only collects the answers and shows them.
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import {
  CURRENCY_ID,
  DEFAULT_CURRENCY,
  formatMoney,
  parseMoney,
} from '@furniture-builder/core/prices';
import type { Project } from '@furniture-builder/core/projectDoc';
import { wallLength } from '@furniture-builder/core/room';
import { suggestRoomMixes, type CornerKind } from '@furniture-builder/core/roomfill';
import type { RoomUse } from '@furniture-builder/core/roomFamilies';
import { snapshotSvg } from '@furniture-builder/core/snapshot';
import { builtInStyles, yourStyles } from '@furniture-builder/core/styles';
import type { Diagnostic, FurnitureModel, Material } from '@furniture-builder/core/types';
import { suggestMixes, type TallPosition, type WallRow } from '@furniture-builder/core/wallfill';
import { Button } from './Button';
import { phone } from './device';
import { roomInput, START, wallInput, withUse, type Answers } from './projectFill';
import { Choice, Field, useProjectTheme } from './projectFields';
import { readPriceRows } from './storedPrices';
import { useAnnounce } from './useAnnounce';

interface Card {
  key: string;
  lines: string[];
  project: Project;
  model: { model: FurnitureModel; materials: Material[] };
  warnings: Diagnostic[];
}

interface Result {
  cards: Card[];
  problems: Diagnostic[];
  /** What the budget ceiling hid. */
  budget?: string;
}

/** Shows that the work runs before it starts: a long wall takes a moment. */
function useSuggest(work: () => Result) {
  const [result, setResult] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const suggest = () => {
    setBusy(true);
    setResult(undefined);
    setTimeout(() => {
      setResult(work());
      setBusy(false);
    }, 50);
  };
  return { result, busy, suggest };
}

function Results(props: {
  result: Result | undefined;
  busy: boolean;
  onSuggest: () => void;
  useLabel: string;
  onUse: (project: Project) => void;
}) {
  const { styles } = useProjectTheme();
  const { result } = props;
  useAnnounce(
    result
      ? result.problems.map((p) => p.message).join(' ') ||
          t('{n|# suggestion|# suggestions}', { n: result.cards.length })
      : '',
    result,
  );
  return (
    <>
      <Button
        label={props.busy ? t('Working…') : t('Show suggestions')}
        disabled={props.busy}
        onPress={props.onSuggest}
      />
      {!!result?.budget && <Text style={styles.warning}>{result.budget}</Text>}
      {result?.problems.map((p, i) => (
        <Text key={i} style={p.severity === 'error' ? styles.error : styles.warning}>
          {p.message}
        </Text>
      ))}
      {result?.cards.map((m, n) => (
        <View key={m.key} style={styles.card}>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('Room mix: {summary}', { summary: m.lines.join('. ') })}
          >
            <SvgXml
              xml={snapshotSvg(m.model.model, m.model.materials, 300, true)}
              width="100%"
              height={180}
            />
          </View>
          {m.lines.map((line) => (
            <Text key={line} style={styles.note}>
              {line}
            </Text>
          ))}
          {m.warnings.slice(0, 3).map((w, i) => (
            <Text key={i} style={styles.warning}>
              {w.message}
            </Text>
          ))}
          {m.warnings.length > 3 && (
            <Text style={styles.note}>
              {t('…and {n} more in the project.', { n: m.warnings.length - 3 })}
            </Text>
          )}
          <Button
            label={props.useLabel}
            name={`${props.useLabel} ${n + 1}`}
            onPress={() => props.onUse(m.project)}
          />
        </View>
      ))}
    </>
  );
}

type TextKey = {
  [K in keyof Answers]: string extends Answers[K] ? K : never;
}[keyof Answers];

type Patch = (patch: Partial<Answers>) => void;

function Fields(props: { answers: Answers; set: Patch; fields: [TextKey, string][] }) {
  const { styles } = useProjectTheme();
  return (
    <View style={styles.wrap}>
      {props.fields.map(([k, label]) => (
        <Field
          key={k}
          label={label}
          value={props.answers[k]}
          onChange={(v) => props.set({ [k]: v })}
          numeric
        />
      ))}
    </View>
  );
}

/** The kitchen answers both fills refine by. */
function Refine({ answers, set }: { answers: Answers; set: Patch }) {
  return (
    <>
      <Fields
        answers={answers}
        set={set}
        fields={[
          ['tallDepth', t('Tall cabinet depth')],
          ['baseHeight', t('Base height')],
          ['tallCount', t('Tall cabinets')],
          ['shelves', t('At least, open shelf bases')],
          ['drawers', t('At least, drawer bases')],
          ['door', t('At least, door bases')],
          ['wallHeight', t('Wall cabinet height')],
          ['wallDepth', t('Wall cabinet depth')],
        ]}
      />
      <Choice<WallRow>
        label={t('Wall cabinets')}
        value={answers.wallRow}
        onChange={(wallRow) => set({ wallRow })}
        options={[
          { value: 'any', label: t('Any') },
          { value: 'always', label: t('Always') },
          { value: 'never', label: t('Never') },
        ]}
      />
      <Choice<TallPosition | 'auto'>
        label={t('Tall cabinets stand')}
        value={answers.tallPosition}
        onChange={(tallPosition) => set({ tallPosition })}
        options={[
          { value: 'auto', label: t('Auto') },
          { value: 'left', label: t('Left') },
          { value: 'right', label: t('Right') },
          { value: 'ends', label: t('Both ends') },
          { value: 'centre', label: t('Centre') },
        ]}
      />
    </>
  );
}

function useAnswers(initial: Answers) {
  const [answers, setAnswers] = useState(initial);
  const set: Patch = (patch) => setAnswers((a) => ({ ...a, ...patch }));
  return { answers, set, setAnswers };
}

export function WallFill({ onUse }: { onUse: (project: Project) => void }) {
  const { styles } = useProjectTheme();
  const { answers, set } = useAnswers(START);
  const { result, busy, suggest } = useSuggest(() => {
    const res = suggestMixes(wallInput(answers));
    return {
      problems: res.problems,
      cards: res.mixes.map((m) => ({
        key: m.key,
        lines: [
          ...(m.wallWidths ? [t('Wall: {w} mm', { w: m.wallWidths })] : []),
          `${m.widths} ${t('mm')}`,
          m.summary,
        ],
        project: m.project,
        model: m.model,
        warnings: m.warnings,
      })),
    };
  });
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.name}>
        {t('Fill a wall')}
      </Text>
      <Fields
        answers={answers}
        set={set}
        fields={[
          ['width', t('Width')],
          ['height', t('Height')],
          ['depth', t('Depth')],
          ['minWidth', t('Min piece width')],
          ['maxWidth', t('Max piece width')],
          ['tallHeight', t('Tall cabinet height')],
          ['pieces', t('Number of pieces')],
          ['equalFronts', t('Equal fronts')],
        ]}
      />
      <Refine answers={answers} set={set} />
      <Results
        result={result}
        busy={busy}
        onSuggest={suggest}
        useLabel={t('Use this mix')}
        onUse={onUse}
      />
    </ScrollView>
  );
}

export function RoomFill(props: { project: Project; onUse: (mix: Project) => void }) {
  const { styles } = useProjectTheme();
  const { project } = props;
  const room = project.room;
  const { answers, set, setAnswers } = useAnswers({ ...START, height: '' });
  const [off, setOff] = useState<number[]>([]);
  // The user's own prices, as stored when the screen opened (ADR-172); the phone loads no seller catalog.
  const [prices] = useState(() => readPriceRows(phone.priceRows()).prices);
  const currency = prices.find((p) => p.id === CURRENCY_ID)?.text ?? DEFAULT_CURRENCY;
  const badCeiling = answers.ceiling.trim() !== '' && parseMoney(answers.ceiling) === null;
  const money = (v: number) => `${formatMoney(v)} ${currency}`;
  const looks = useMemo(
    () => [
      ...builtInStyles(),
      ...yourStyles(phone.load().projects.flatMap((x) => x.project ?? [])),
    ],
    [],
  );
  const { result, busy, suggest } = useSuggest(() => {
    const walls = room!.outline.map((_, i) => i).filter((i) => !off.includes(i));
    const res = suggestRoomMixes({
      ...roomInput(answers, room!, walls, looks, prices),
      into: project,
    });
    return {
      problems: res.problems,
      budget: !res.overBudget
        ? undefined
        : res.mixes.length
          ? t('{n|# mix|# mixes} over the budget hidden', { n: res.overBudget })
          : t('No mix fits the budget; the cheapest is {total}.', {
              total: money(res.cheapest ?? 0),
            }),
      cards: res.mixes.map((m) => ({
        key: m.key,
        lines: [
          [
            t('Estimate {total} {currency}', {
              total: formatMoney(m.estimate.total),
              currency,
            }),
            ...(m.estimate.missing.length
              ? [t('{n|# line|# lines} without a price', { n: m.estimate.missing.length })]
              : []),
          ].join(' · '),
          ...m.walls.map((w) => t('Wall {n}: {w} mm', { n: w.wall + 1, w: w.widths })),
          m.summary,
          ...(m.island ? [t('Island: {summary}', { summary: m.island })] : []),
          ...(m.peninsula ? [t('Peninsula: {summary}', { summary: m.peninsula })] : []),
        ],
        project: m.project,
        model: m.model,
        warnings: m.warnings,
      })),
    };
  });
  if (!room)
    return (
      <Text style={[styles.note, styles.content]}>{t('Make the room first, under Room.')}</Text>
    );
  const kitchen = answers.use === 'kitchen';
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Choice<RoomUse>
        label={t('Room type')}
        value={answers.use}
        onChange={(use) => setAnswers((a) => withUse(a, use))}
        options={[
          { value: 'kitchen', label: tr('Kitchen') },
          { value: 'bedroom', label: tr('Bedroom') },
          { value: 'office', label: tr('Home office') },
        ]}
      />
      <Text accessibilityRole="header" style={styles.head}>
        {t('Walls to fill')}
      </Text>
      <View style={styles.wrap}>
        {room.outline.map((_, i) => (
          <Button
            key={i}
            label={t('Wall {n}, {len} mm', { n: i + 1, len: wallLength(room, i) })}
            toggle
            on={!off.includes(i)}
            onPress={() => setOff(off.includes(i) ? off.filter((w) => w !== i) : [...off, i])}
          />
        ))}
      </View>
      <Fields
        answers={answers}
        set={set}
        fields={[
          ['depth', t('Depth')],
          ['minWidth', t('Min piece width')],
          ['maxWidth', t('Max piece width')],
          ['tallHeight', t('Tall cabinet height')],
        ]}
      />
      {kitchen && (
        <>
          <Refine answers={answers} set={set} />
          <Choice<CornerKind>
            label={t('Corner cabinet')}
            value={answers.corner}
            onChange={(corner) => set({ corner })}
            options={[
              { value: 'blind', label: t('Blind corner') },
              { value: 'l-shape', label: t('L corner') },
              { value: 'none', label: t('None') },
            ]}
          />
          <View style={styles.wrap}>
            {/* One or the other: turning one on turns the other off (G-445). */}
            <Button
              label={t('Add an island')}
              toggle
              on={answers.island}
              onPress={() => set({ island: !answers.island, peninsula: false })}
            />
            <Button
              label={t('Add a peninsula')}
              toggle
              on={answers.peninsula}
              onPress={() => set({ peninsula: !answers.peninsula, island: false })}
            />
          </View>
          {(answers.island || answers.peninsula) && (
            <Fields answers={answers} set={set} fields={[['walkway', t('Walkway width')]]} />
          )}
        </>
      )}
      <Field
        label={t('Budget ceiling, {currency}', { currency })}
        value={answers.ceiling}
        onChange={(ceiling) => set({ ceiling })}
        placeholder={t('none')}
        numeric
      />
      <Text style={styles.note}>{t('Mixes whose estimate is above it are hidden.')}</Text>
      {badCeiling && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('The budget ceiling is not an amount; it is not applied.')}
        </Text>
      )}
      <Choice
        label={t('Style')}
        value={answers.style}
        onChange={(style) => set({ style })}
        options={[
          { value: '', label: t('Any') },
          ...looks.map((x) => ({ value: x.id, label: tr(x.name) })),
        ]}
      />
      <Results
        result={result}
        busy={busy}
        onSuggest={suggest}
        useLabel={t('Add this mix')}
        onUse={props.onUse}
      />
    </ScrollView>
  );
}
