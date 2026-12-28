import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { hasErrors } from '@furniture-builder/core/build';
import type { CutRow } from '@furniture-builder/core/cutlist';
import {
  nest,
  type NestJob,
  type NestResult,
  type SheetLayout,
} from '@furniture-builder/core/nesting';
import type { Design, FurnitureModel } from '@furniture-builder/core/types';
import { clipLabel, fitText, sheetInput, textOnColor, unplacedOf } from './sheetLayouts';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

type Input = ReturnType<typeof sheetInput>;
/** `results` absent: the layout failed. */
type Done = { input: Input; results?: NestResult[] };

/**
 * Lays out one board at a time after the screen has drawn, as there is no worker here. `nest` keeps its own attempt
 * bound, so the layout is the web app's. Undefined until the layout of this input is ready.
 */
function useLayouts(input: Input | undefined): Done | undefined {
  const [done, setDone] = useState<Done>();
  useEffect(() => {
    if (!input) return;
    const results: NestResult[] = [];
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const job = input.jobs[results.length];
      if (!job) return setDone({ input, results });
      try {
        results.push(nest(job));
      } catch {
        return setDone({ input });
      }
      timer = setTimeout(step, 0);
    };
    // A short wait, so the working state is on the screen first.
    timer = setTimeout(step, 50);
    return () => clearTimeout(timer);
  }, [input]);
  return done && done.input === input ? done : undefined;
}

const reasonText = (reason: string) =>
  reason === 'too-large'
    ? t('larger than the usable sheet')
    : reason === 'no-sheet-left'
      ? t('no sheets left in stock')
      : t('sheet settings are invalid; check the sheet size, trim and saw cut');

const labelsOf = (rows: CutRow[], key: string) =>
  rows
    .find((r) => r.panelIds[0] === key)
    ?.labels.map((x) => tr(x))
    .join(', ');

/** The sheet layouts of the piece. A design with errors is not laid out (ADR-008). */
export function Sheets(props: { design: Design; model: FurnitureModel; header: ReactElement }) {
  const { design, model } = props;
  const { colours, styles } = useTheme();
  const blocked = hasErrors(model);
  const input = useMemo(
    () => (blocked ? undefined : sheetInput(design, model)),
    [design, model, blocked],
  );
  const done = useLayouts(input);
  const failed =
    done && !done.results
      ? t(
          'The sheet layout failed. Check the sheet and part sizes, then change one to run it again.',
        )
      : '';
  useAnnounce(failed);
  return (
    <ScrollView>
      {props.header}
      {input && !done && (
        <View style={styles.section}>
          <ActivityIndicator color={colours.accent} />
          <Text accessibilityLiveRegion="polite" style={styles.note}>
            {t('Laying out sheets…')}
          </Text>
        </View>
      )}
      {!!failed && (
        <Text accessibilityRole="alert" style={[styles.error, styles.section]}>
          {failed}
        </Text>
      )}
      {input && done?.results && (
        <>
          <View style={styles.section}>
            <Text style={styles.note}>
              {t('Saw cut {kerf} mm; trim per material below.', {
                kerf: input.jobs[0]?.kerf ?? 0,
              })}
            </Text>
            <Text style={styles.note}>
              {t(
                'Heuristic layout for a panel saw (edge-to-edge cuts): usually close to the fewest sheets, not guaranteed.',
              )}
            </Text>
          </View>
          <BuyList jobs={input.jobs} results={done.results} />
          {done.results.map((r, i) => (
            <Board
              key={r.materialId}
              job={input.jobs[i]!}
              result={r}
              rows={input.rows}
              colour={design.materials.find((m) => m.id === r.materialId)?.color ?? '#ddd'}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function BuyList({ jobs, results }: { jobs: NestJob[]; results: NestResult[] }) {
  const styles = useTheme().styles;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Sheets to buy')}
      </Text>
      {results.map((r, i) => {
        const job = jobs[i]!;
        const buy = r.stats.sheetsUsed - r.stats.leftoversUsed;
        const qty = !r.valid ? '—' : r.unplaced.length ? t('{n} (incomplete)', { n: buy }) : buy;
        return (
          <View key={r.materialId} accessible style={styles.buy}>
            <View style={styles.grow}>
              <Text style={styles.name}>{tr(job.materialName)}</Text>
              <Text style={styles.note}>
                {`${t('Sheet')}: ${job.sheet.length} × ${job.sheet.width}. ${t('Used')}: ${
                  r.valid ? `${Math.round(r.stats.utilisation * 100)}%` : t('invalid')
                }`}
              </Text>
            </View>
            <Text style={styles.name}>{`${t('Qty')} ${qty}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Board(props: { job: NestJob; result: NestResult; rows: CutRow[]; colour: string }) {
  const { job, result, rows, colour } = props;
  const styles = useTheme().styles;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.head}>
        {tr(job.materialName)}
      </Text>
      {!result.valid ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>
            {t(
              'This layout failed its own check and is not shown. Check the sheet size, trim, saw cut and part sizes of this board.',
            )}
          </Text>
          <Text style={styles.note}>
            {`${t('Technical details')}: ${result.errors.slice(0, 3).join('; ')}`}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.note}>
            {t('{n|# sheet|# sheets}, {used}% used, trim {trim} mm', {
              n: result.stats.sheetsUsed,
              used: Math.round(result.stats.utilisation * 100),
              trim: job.trim,
            })}
            {result.unplaced.length ? t(', incomplete') : ''}
            {job.grain ? t(', grain along the length') : ''}
          </Text>
          {unplacedOf(result).map((u) => (
            <Text key={`${u.key}|${u.reason}`} accessibilityRole="alert" style={styles.error}>
              {t('{q} × {parts} not placed: {reason}.', {
                q: u.n,
                parts: labelsOf(rows, u.key) ?? u.key,
                reason: reasonText(u.reason),
              })}
            </Text>
          ))}
          {result.sheets.map((s) => (
            <Sheet key={s.index} sheet={s} rows={rows} colour={colour} />
          ))}
        </>
      )}
    </View>
  );
}

/** One sheet, drawn along its length. A tap names a part; the list under it names every part in words. */
function Sheet({ sheet, rows, colour }: { sheet: SheetLayout; rows: CutRow[]; colour: string }) {
  const { colours, styles } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string>();
  const parts = sheet.placements.map((p) => {
    const row = rows.find((r) => r.panelIds[0] === p.key);
    return {
      ...p,
      id: `${p.key}-${p.instance}`,
      label: row?.labels.map((x) => tr(x)).join(', ') ?? '',
      first: row?.labels[0] ? tr(row.labels[0]) : '',
      dims: `${p.rotated ? p.width : p.length}×${p.rotated ? p.length : p.width}`,
    };
  });
  const what = (p: (typeof parts)[number]) =>
    t('{part}, {size} mm', { part: p.label || t('Part'), size: p.dims.replace('×', ' × ') });
  const words = new Map<string, number>();
  for (const p of parts) words.set(what(p), (words.get(what(p)) ?? 0) + 1);
  const chosen = parts.find((p) => p.id === picked);
  useAnnounce(chosen ? what(chosen) : '', picked);
  const fs = Math.max(sheet.length, sheet.width) / 26;
  // Board colours do not change with the theme, so neither does the text on them.
  const ink = textOnColor(colour) === 'light' ? '#ffffff' : '#22272a';
  return (
    <View style={styles.sheet} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text style={styles.name}>
        {sheet.leftover !== undefined
          ? t('Sheet {n} · leftover {l} × {w} mm', {
              n: sheet.index + 1,
              l: sheet.length,
              w: sheet.width,
            })
          : t('Sheet {n}', { n: sheet.index + 1 })}
      </Text>
      <Text accessibilityLiveRegion="polite" style={styles.note}>
        {chosen ? what(chosen) : t('Tap a part to see what it is.')}
      </Text>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg
          width={width}
          height={(width * sheet.width) / sheet.length}
          viewBox={`0 0 ${sheet.length} ${sheet.width}`}
        >
          <Rect
            width={sheet.length}
            height={sheet.width}
            fill={colours.card}
            stroke={colours.ink}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            onPress={() => setPicked(undefined)}
          />
          {parts.map((p) => {
            const big = p.length > fs * 4.2 && p.width > fs * 1.6;
            const fit = fitText(p.dims, p.length, p.width, fs);
            const size = big ? fs : fit.size;
            const cx = p.x + p.length / 2;
            const cy = p.y + p.width / 2;
            return (
              <G key={p.id} onPress={() => setPicked(picked === p.id ? undefined : p.id)}>
                <Rect
                  x={p.x}
                  y={p.y}
                  width={p.length}
                  height={p.width}
                  fill={colour}
                  stroke={picked === p.id ? colours.accent : colours.ink}
                  strokeWidth={picked === p.id ? 4 : 1}
                  vectorEffect="non-scaling-stroke"
                />
                <SvgText
                  x={cx}
                  y={big ? cy - fs * 0.3 : cy + size * 0.35}
                  fontSize={size}
                  textAnchor="middle"
                  transform={!big && fit.turn ? `rotate(-90 ${cx} ${cy})` : undefined}
                  fill={ink}
                >
                  {p.dims}
                </SvgText>
                {big && p.width > fs * 3 && (
                  <SvgText x={cx} y={cy + fs} fontSize={fs * 0.8} textAnchor="middle" fill={ink}>
                    {clipLabel(p.first, p.length, fs * 0.8)}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      </View>
      {[...words].map(([text, n]) => (
        <Text key={text} style={styles.note}>{`${n} × ${text}`}</Text>
      ))}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    section: { paddingHorizontal: 16, paddingBottom: 12, gap: 6 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    buy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    grow: { flex: 1 },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 12, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    sheet: { gap: 4, paddingBottom: 8 },
  }),
}));
