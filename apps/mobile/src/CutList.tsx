// The parts, hardware, sheets and assembly steps of a piece or project, with the check counts and the running estimate.
// Where the caller can save (`apply`), parts are marked as owned (ADR-271), hardware lines take a product and the steps
// are edited.
import { formatNumber, t, tr } from '@furniture-builder/i18n';
import { useMemo, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import {
  boardBandText,
  boughtMark,
  boughtRows,
  drillingOnScreen,
  hasPinNote,
  lengthsList,
  pinWarning,
  type CutRow,
} from '@furniture-builder/core/cutlist';
import type { FixingPart } from '@furniture-builder/core/fasteners';
import { ownedSize } from '@furniture-builder/core/owned';
import {
  CURRENCY_ID,
  DEFAULT_CURRENCY,
  formatMoney,
  type Estimate,
} from '@furniture-builder/core/prices';
import { withoutRunParts } from '@furniture-builder/core/shopping';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { Design } from '@furniture-builder/core/types';
import { AssemblyList } from './AssemblyList';
import { BoughtList } from './BoughtList';
import { Button } from './Button';
import { phone } from './device';
import { Diagnostics } from './Diagnostics';
import { HardwareList } from './HardwareList';
import { outputData, type OutputData, type Subject } from './outputData';
import { assemblyEdit, hardwareEdit, ownedEdit } from './partsEdit';
import type { SellerEdit } from './sellerShopping';
import { Sheets } from './Sheets';
import { readPriceRows } from './storedPrices';
import { themed } from './theme';
import { useBought } from './useBought';
import { useEstimate } from './useEstimate';
import { ErrorText } from './ErrorText';

/** One row as one sentence, with units, for a screen reader. */
function spoken(row: CutRow): string {
  return [
    row.labels.map((x) => tr(x)).join(', '),
    t('{name}, {thickness} mm', { name: tr(row.materialName), thickness: row.thickness }),
    t('length {l} mm, width {w} mm, quantity {n}', {
      l: row.length,
      w: row.width,
      n: row.quantity,
    }),
    t('Banded: {l} along length, {w} along width', { l: row.edgesL, w: row.edgesW }),
    boardBandText([row]),
    row.grain ? t('grain along length') : null,
    row.drilling ? t('Drill: {what}', { what: drillingOnScreen(row.drilling) }) : null,
  ]
    .filter(Boolean)
    .join('. ');
}

type Apply = (edit: SellerEdit) => void;

export function CutList({ design, apply }: { design: Design; apply?: Apply }) {
  const subject = useMemo<Subject>(() => ({ kind: 'piece', design }), [design]);
  return <PartsLists subject={subject} apply={apply} />;
}

/** A project's combined lists, as the web app's: parts already owned are not cut. */
export function ProjectCutList({ project, apply }: { project: Project; apply?: Apply }) {
  const subject = useMemo<Subject>(() => ({ kind: 'project', project }), [project]);
  return <PartsLists subject={subject} apply={apply} />;
}

export function PartsLists({
  subject,
  apply,
  header,
}: {
  subject: Subject;
  apply?: Apply;
  header?: ReactElement;
}) {
  const styles = useStyles();
  const [{ prices, fasteners }] = useState(() => readPriceRows(phone.priceRows()));
  const data = useMemo(() => outputData(subject, fasteners), [subject, fasteners]);
  // Here, not in the header, so switching lists does not count it again. The layout waits for a pause, as the web
  // app's header chip does.
  const { est, waiting } = useEstimate(data, prices, 1500);
  const [list, setList] = useState<'parts' | 'hardware' | 'sheets' | 'assembly'>('parts');
  // Bought run parts are marked in the cut list and take no sheet or length (G-759).
  const { bought, ready, failed } = useBought(data);
  const layout = useMemo(
    () =>
      data.blocked || !ready
        ? undefined
        : { jobs: data.jobs(bought), rows: withoutRunParts(data.cutRows, bought) },
    [data, bought, ready],
  );
  const top = (
    <View>
      {header}
      <View style={styles.notes}>
        <View style={styles.switch}>
          <Button label={t('Cut list')} on={list === 'parts'} onPress={() => setList('parts')} />
          <Button
            label={t('Hardware')}
            on={list === 'hardware'}
            onPress={() => setList('hardware')}
          />
          <Button label={t('Sheets')} on={list === 'sheets'} onPress={() => setList('sheets')} />
          <Button
            label={t('Assembly')}
            on={list === 'assembly'}
            onPress={() => setList('assembly')}
          />
        </View>
        {data.blocked && (
          <ErrorText style={styles.blocked}>
            {data.project
              ? t('This project has errors. Fix them before cutting.')
              : t('Fix these errors on Drawing before cutting.')}
          </ErrorText>
        )}
        <Summary
          data={data}
          est={waiting ? undefined : est}
          currency={prices.find((p) => p.id === CURRENCY_ID)?.text ?? DEFAULT_CURRENCY}
        />
        <Diagnostics model={data.model} />
        {!ready && <Text style={styles.note}>{t('Loading seller products…')}</Text>}
        {failed && <Text style={styles.note}>{t('Seller products could not be loaded.')}</Text>}
        {!apply && (
          <Text style={styles.note}>
            {t('To mark owned parts or change the steps, open More, then Parts and assembly.')}
          </Text>
        )}
      </View>
    </View>
  );
  if (list === 'sheets')
    return (
      <Sheets
        input={layout}
        materials={data.materials}
        header={top}
        notCut={boughtRows(data.cutRows, bought)}
      />
    );
  if (list === 'hardware')
    return (
      <HardwareList
        data={data}
        header={top}
        choose={apply && ((key, hp, itemId) => apply(hardwareEdit(subject, key, hp, itemId)))}
      />
    );
  if (list === 'assembly')
    return (
      <AssemblyList
        data={data}
        header={top}
        change={
          apply &&
          ((itemId, edit) => {
            const next = assemblyEdit(subject, itemId, edit);
            if (next) apply(next);
          })
        }
      />
    );
  return (
    <Parts
      data={data}
      bought={bought}
      header={top}
      setOwned={apply && ((key, n) => apply(ownedEdit(subject, key, n, data.owned.marks)))}
    />
  );
}

/** The check counts and the running estimate (ADR-172); `est` is absent while it is being counted. */
function Summary({ data, est, currency }: { data: OutputData; est?: Estimate; currency: string }) {
  const styles = useStyles();
  const errors = data.model.diagnostics.filter((d) => d.severity === 'error').length;
  const warnings = data.model.diagnostics.length - errors;
  const amount = est && t('{amount} {currency}', { amount: formatMoney(est.total), currency });
  return (
    <>
      <Text style={styles.summary}>
        {errors
          ? t('Checks: {n|# problem|# problems}', { n: errors })
          : warnings
            ? t('Checks: {n} to check', { n: warnings })
            : t('No problems found.')}
      </Text>
      <Text style={styles.summary}>
        {!est
          ? t('Counting the estimate…')
          : !est.priced && (!est.missing.length || est.total === 0)
            ? t('No prices yet')
            : est.missing.length
              ? t('Estimate: {amount} · {n} missing', { amount: amount!, n: est.missing.length })
              : t('Estimate: {amount}', { amount: amount! })}
      </Text>
    </>
  );
}

function Parts({
  data,
  header,
  setOwned,
  bought,
}: {
  data: OutputData;
  bought: ReadonlySet<string>;
  header: ReactElement;
  setOwned?: (key: string, count: number) => void;
}) {
  const styles = useStyles();
  const rows = data.cutRows;
  const total = rows.reduce((n, r) => n + r.quantity, 0);
  const ownedCount = data.owned.owned.reduce((n, e) => n + e.owned, 0);
  const [owning, setOwning] = useState(false);
  // The key whose count is being typed.
  const [asking, setAsking] = useState<string>();
  /** One part is marked at once; several ask how many (0 clears the mark). */
  const ask = (key: string) => {
    const all = data.owned.totals[key] ?? 0;
    if (all <= 1) setOwned!(key, data.owned.marks[key] ? 0 : 1);
    else setAsking(key);
  };
  const count = (key: string) => (
    <OwnedCount
      key={key}
      total={data.owned.totals[key] ?? 0}
      have={data.owned.marks[key] ?? 0}
      onSave={(n) => {
        setAsking(undefined);
        setOwned!(key, n);
      }}
      onCancel={() => setAsking(undefined)}
    />
  );
  return (
    <FlatList
      data={rows}
      keyboardShouldPersistTaps="handled"
      keyExtractor={(r, i) => `${r.panelIds[0]}-${i}`}
      ListHeaderComponent={
        <View>
          {header}
          <View style={styles.notes}>
            <Text style={styles.note}>
              {t('{n|# part|# parts} in the cut list', { n: total })}
              {ownedCount > 0 && ` ${t('{n} owned, not cut.', { n: ownedCount })}`}
            </Text>
            {rows.some((r) => hasPinNote(r.drilling)) && (
              <Text style={styles.warn}>{pinWarning()}</Text>
            )}
            {!!data.fixings.tooShort && (
              <Text style={styles.warn}>
                {t(
                  '{n|# joint is|# joints are} shorter than twice your distance from each end: no drilling positions there.',
                  { n: data.fixings.tooShort },
                )}
              </Text>
            )}
            {!!data.fixings.backsNotDrawn && (
              <Text style={styles.warn}>
                {t(
                  '{n|# back is|# backs are} too small for your distance from the edges, or not a rectangle: no drilling positions there.',
                  { n: data.fixings.backsNotDrawn },
                )}
              </Text>
            )}
            {setOwned && rows.length > 0 && (
              <View style={styles.switch}>
                <Button
                  label={owning ? t('Done marking owned parts') : t('I own some of these…')}
                  on={owning}
                  onPress={() => setOwning(!owning)}
                />
              </View>
            )}
          </View>
          <View style={styles.row}>
            <View style={styles.main} />
            <Text style={styles.note}>{t('Length × width, mm')}</Text>
            <Text style={[styles.note, styles.count]}>{t('Qty')}</Text>
          </View>
        </View>
      }
      ListFooterComponent={
        <View>
          {(data.owned.owned.length > 0 || data.owned.unmatched.length > 0) && (
            <View style={styles.notes}>
              <Text accessibilityRole="header" style={styles.head}>
                {t('Already owned')}
              </Text>
              {data.owned.owned.map((e, i) => (
                <View key={`${e.key}:${i}`} style={styles.owned}>
                  <Text style={styles.name}>
                    {t('{n} × {parts}, {size}, {board}', {
                      n: e.owned,
                      parts: e.row.labels.map((l) => tr(l)).join(', '),
                      size: ownedSize(e.key),
                      board: tr(e.row.materialName),
                    })}
                  </Text>
                  {setOwned && (
                    <View style={styles.switch}>
                      <Button label={t('Change owned…')} onPress={() => ask(e.key)} />
                      <Button label={t('Not owned')} onPress={() => setOwned(e.key, 0)} />
                    </View>
                  )}
                  {asking === e.key && count(e.key)}
                </View>
              ))}
              {data.owned.unmatched.map((u) => (
                <View key={u.key} style={styles.owned}>
                  <Text style={styles.warn}>
                    {t(
                      '{n|# part marked as owned matches|# parts marked as owned match} nothing now: {size}',
                      { n: u.count, size: ownedSize(u.key) },
                    )}
                  </Text>
                  {setOwned && (
                    <View style={styles.switch}>
                      <Button label={t('Clear')} onPress={() => setOwned(u.key, 0)} />
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
          <Lengths data={data} bought={bought} />
        </View>
      }
      renderItem={({ item, index }) => {
        const band = boardBandText([item]);
        const key = data.owned.cutKeys[index];
        const fixing = item.panelIds
          .map((id) => data.fixings.parts.get(id))
          .find((x) => x !== undefined);
        const marked = key !== undefined && !!data.owned.marks[key];
        const notCut = boughtMark(item, bought);
        return (
          <View style={styles.item}>
            <View
              accessible
              accessibilityLabel={notCut ? `${spoken(item)}, ${notCut}` : spoken(item)}
              style={styles.line}
            >
              <View style={styles.main}>
                <Text style={styles.name}>{item.labels.map((x) => tr(x)).join(', ')}</Text>
                {!!notCut && <Text style={styles.warn}>{notCut}</Text>}
                <Text style={styles.note}>
                  {t('{name}, {thickness} mm', {
                    name: tr(item.materialName),
                    thickness: item.thickness,
                  })}
                </Text>
                <Text style={styles.note}>
                  {t('L{l} W{w}', { l: item.edgesL, w: item.edgesW })}
                  {item.grain ? t(', grain along length') : ''}
                </Text>
                {band && <Text style={styles.note}>{band}</Text>}
                {!!item.drilling && (
                  <Text style={styles.note}>
                    {t('Drill: {what}', { what: drillingOnScreen(item.drilling) })}
                  </Text>
                )}
              </View>
              <Text style={styles.size}>{`${item.length} × ${item.width}`}</Text>
              <Text style={[styles.size, styles.count, styles.bold]}>{item.quantity}</Text>
            </View>
            {fixing && <FixingSketch part={fixing} />}
            {setOwned && key !== undefined && (owning || marked) && (
              <View style={styles.switch}>
                <Button
                  label={marked ? t('Change owned…') : t('I own this…')}
                  name={`${marked ? t('Change owned…') : t('I own this…')}: ${item.labels
                    .map((x) => tr(x))
                    .join(', ')}`}
                  onPress={() => ask(key)}
                />
              </View>
            )}
            {setOwned && asking !== undefined && asking === key && count(key)}
          </View>
        );
      }}
    />
  );
}

/** "How many of these do you own?": a whole number from 0 to the total; anything else is said, not clamped. */
function OwnedCount(props: {
  total: number;
  have: number;
  onSave: (n: number) => void;
  onCancel: () => void;
}) {
  const styles = useStyles();
  const [text, setText] = useState(String(Math.min(props.have, props.total) || props.total));
  const [bad, setBad] = useState(false);
  return (
    <View style={styles.owned}>
      <Text style={styles.note}>
        {t('How many of these {n} parts do you own? 0 clears it.', { n: props.total })}
      </Text>
      <View style={styles.switch}>
        <TextInput
          accessibilityLabel={t('How many of these {n} parts do you own? 0 clears it.', {
            n: props.total,
          })}
          keyboardType="number-pad"
          autoFocus
          selectTextOnFocus
          value={text}
          onChangeText={(v) => {
            setText(v);
            setBad(false);
          }}
          style={styles.input}
        />
        <Button
          label={t('Mark as owned')}
          onPress={() => {
            const n = /^\d+$/.test(text.trim()) ? Number(text.trim()) : -1;
            if (n < 0 || n > props.total) setBad(true);
            else props.onSave(n);
          }}
        />
        <Button label={t('Cancel')} onPress={props.onCancel} />
      </View>
      {bad && (
        <ErrorText style={styles.blocked}>
          {t('Enter a whole number from 0 to {n}.', { n: props.total })}
        </ErrorText>
      )}
    </View>
  );
}

/** Solid timber bought in lengths (ADR-038): first-fit packing per section, a heuristic. */
function Lengths({ data, bought }: { data: OutputData; bought: ReadonlySet<string> }) {
  const styles = useStyles();
  const groups = useMemo(() => {
    const mats = new Map(data.materials.map((m) => [m.id, m]));
    // Bought run parts take no length; they are named under the list (G-759).
    return lengthsList(
      withoutRunParts(data.cutRows, bought),
      (id) => mats.get(id)?.lengths ?? [2400, 3000],
      data.kerf,
    );
  }, [data, bought]);
  const left = boughtRows(data.cutRows, bought).filter((r) => r.solid);
  if (!groups.length) return <BoughtList rows={left} />;
  return (
    <View style={styles.notes}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Solid timber to buy')}
      </Text>
      <Text style={styles.note}>
        {t(
          'Parts packed into the lengths you can buy, longest first, with a {kerf} mm saw cut between parts. A quick heuristic, not an optimum.',
          { kerf: data.kerf },
        )}
      </Text>
      {groups.map((g) => (
        <View key={`${g.materialId}|${g.section}`} style={styles.owned}>
          <Text style={styles.name}>
            {`${tr(g.materialName)}: ${t('section {section} mm, {n|# length|# lengths}', {
              section: g.section,
              n: g.bars.length,
            })}`}
          </Text>
          {g.bars.map((b, i) => (
            <View key={i} accessible>
              <Text
                style={styles.size}
              >{`${t('Length')}: ${t('{n} mm', { n: formatNumber(b.stock, 0) })}`}</Text>
              <Text style={styles.note}>
                {`${t('Cut into')}: ${b.parts
                  .map((p) => `${p.length} (${p.labels.map((l) => tr(l)).join(' / ')})`)
                  .join(' + ')}`}
              </Text>
              <Text style={styles.note}>{`${t('Left over')}: ${t('{n} mm', { n: b.waste })}`}</Text>
            </View>
          ))}
          {g.tooLong.map((p, i) => (
            <Text key={`long-${i}`} style={styles.warn}>
              {t('{length} ({part}) is longer than any length you buy', {
                length: p.length,
                part: p.labels.map((l) => tr(l)).join(' / '),
              })}
            </Text>
          ))}
        </View>
      ))}
      <BoughtList rows={left} />
    </View>
  );
}

/**
 * Drilling positions on a part's outline (ADR-209): dots where the user's fixings go, labelled guidance. The longer
 * side is drawn across. No diameter, depth or screw (ADR-010).
 */
function FixingSketch({ part }: { part: FixingPart }) {
  const styles = useStyles();
  const colours = useColours();
  if (!part.at.length) return null;
  const wide = part.u >= part.v;
  const w = wide ? part.u : part.v;
  const h = wide ? part.v : part.u;
  const r = Math.max(w, h) / 60;
  return (
    <View style={styles.sketch}>
      <Svg
        width={160}
        height={(160 * (h + r * 4)) / (w + r * 4)}
        viewBox={`${-r * 2} ${-r * 2} ${w + r * 4} ${h + r * 4}`}
      >
        <Rect
          width={w}
          height={h}
          fill="none"
          stroke={colours.ink}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        {part.at.map(([u, v], i) => (
          <Circle key={i} cx={wide ? u : v} cy={h - (wide ? v : u)} r={r} fill={colours.accent} />
        ))}
      </Svg>
      <Text style={styles.note}>{t('Guidance: drilling positions from your values')}</Text>
    </View>
  );
}

const useColours = themed((colours) => colours);

const useStyles = themed((colours) =>
  StyleSheet.create({
    notes: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
    switch: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    blocked: { fontSize: 15, fontWeight: '700', color: colours.error },
    summary: { fontSize: 14, color: colours.ink },
    warn: { fontSize: 14, color: colours.warn },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    item: {
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    owned: { gap: 4, paddingVertical: 4 },
    sketch: { gap: 2 },
    main: { flex: 1 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 13, color: colours.muted },
    size: { fontSize: 15, fontVariant: ['tabular-nums'], color: colours.ink },
    count: { minWidth: 36, textAlign: 'right' },
    bold: { fontWeight: '700' },
    input: {
      minHeight: 48,
      minWidth: 80,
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
