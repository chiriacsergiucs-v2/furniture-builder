// More › Shopping list (ADR-064) with the estimate from the user's own prices (ADR-062), for the open piece or a saved
// project.
import { t, tr, formatNumber } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  CURRENCY_ID,
  DEFAULT_CURRENCY,
  estimate,
  formatMoney,
  linePrice,
  parseMoney,
  parsePricesCsv,
  pricesCsv,
  unitsFor,
  type PriceEntry,
} from '@furniture-builder/core/prices';
import type { ShopLine, ShopSection, ShopUnit } from '@furniture-builder/core/shopping';
import { Button } from './Button';
import { phone } from './device';
import { pickText, printHtml, shareText } from './deviceOutput';
import { outputData } from './outputData';
import type { PlaceProps } from './places';
import { PrintLanguage, usePrintLang } from './PrintLanguage';
import { useLayouts } from './Sheets';
import { SHOP_SECTIONS, shoppingCsv, shoppingHtml, shoppingLines } from './shoppingOutput';
import { readPriceRows } from './storedPrices';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

const sectionTitle = (s: ShopSection) =>
  ({
    boards: t('Boards'),
    banding: t('Edge banding'),
    hardware: t('Hardware'),
    run: t('Run parts'),
    choose: t('To choose before buying'),
  })[s];

const perText = (unit: ShopUnit, worktop?: boolean) =>
  unit === 'piece' && worktop
    ? t('per worktop board')
    : { sheet: t('per sheet'), m2: t('per m²'), m: t('per m'), piece: t('per piece') }[unit];

const amountText = (l: ShopLine) =>
  l.unit === 'sheet'
    ? `${l.quantity} ${t('{n|sheet|sheets}', { n: l.quantity })}`
    : l.unit === 'piece'
      ? `${l.quantity} ${t('pcs')}`
      : `${formatNumber(l.quantity, 2)} ${l.unit === 'm2' ? t('m²') : t('m')}`;

export default function ShoppingScreen({ design }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  const print = usePrintLang();
  const [stored, setStored] = useState(() => readPriceRows(phone.priceRows()));
  const { prices, fasteners } = stored;
  const data = useMemo(() => outputData(picker.subject, fasteners), [picker.subject, fasteners]);
  // Designs with errors are not laid out (ADR-018): boards show in m².
  const input = useMemo(() => (data.blocked ? undefined : { jobs: data.jobs() }), [data]);
  const layout = useLayouts(input);
  const lines = useMemo(() => shoppingLines(data, layout?.results), [data, layout]);
  const est = useMemo(() => estimate(lines, prices), [lines, prices]);
  const map = useMemo(() => new Map(prices.map((p) => [p.id, p])), [prices]);
  const currency = map.get(CURRENCY_ID)?.text ?? DEFAULT_CURRENCY;
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  useAnnounce(message);
  // Nothing is exported while the sheets are still being counted.
  const disabled = !print.ready || data.blocked || (!!input && !layout);

  const reread = () => setStored(readPriceRows(phone.priceRows()));
  const save = (entries: PriceEntry[]) => {
    const ok = phone.savePrices(entries);
    setMessage(ok ? '' : t('The price could not be saved on this device.'));
    reread();
    return ok;
  };
  const remove = (id: string) => {
    setMessage(phone.removePrice(id) ? '' : t('The price could not be saved on this device.'));
    reread();
  };
  const run = async (action: () => Promise<string>, failed: string) => {
    setMessage('');
    try {
      setMessage(await action());
    } catch {
      setMessage(failed);
    }
  };
  const share = async (file: { name: string; text: string } | null) =>
    !file || (await shareText(file.name, file.text)) ? '' : t('This phone cannot share files.');
  const printList = () =>
    run(async () => {
      const html = shoppingHtml(data, lines, prices, currency, est);
      if (html) await printHtml(html);
      return '';
    }, t('The shopping list could not be printed.'));
  const importPrices = () =>
    run(async () => {
      const picked = await pickText();
      if (!picked) return '';
      if ('tooLarge' in picked) return t('That file is too large to import (over 20 MB).');
      const found = parsePricesCsv(picked.text);
      const problems = found.problems
        .slice(0, 3)
        .map((p) => tr(p))
        .join(' ');
      if (!found.prices.length) return `${t('No prices imported.')} ${problems}`;
      if (!phone.savePrices(found.prices))
        return t('The prices could not be saved on this device.');
      reread();
      return `${t('{n|# price|# prices} imported', { n: found.prices.length })}${
        found.problems.length
          ? t(', {n|# row|# rows} skipped: {list}', {
              n: found.problems.length,
              list: problems,
            })
          : ''
      }.`;
    }, t('The prices could not be saved on this device.'));

  return (
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      <SubjectPicker picker={picker} />
      <PrintLanguage print={print} />
      {data.blocked && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('Fix the errors before printing or exporting.')}
        </Text>
      )}
      {!!input && !layout && <Text style={styles.note}>{t('Laying out sheets…')}</Text>}
      {!!layout && !layout.results && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(
            'The sheet layout failed. Check the sheet and part sizes, then change one to run it again.',
          )}
        </Text>
      )}
      <Text accessibilityLiveRegion="polite" style={styles.total}>
        {t('Estimate: {amount} {currency}', { amount: formatMoney(est.total), currency })}
        {est.missing.length
          ? ` ${t('— {n|# price|# prices} missing (incomplete)', { n: est.missing.length })}`
          : ''}
      </Text>
      <Text style={styles.note}>
        {t('Your own prices only; seller prices are shown in the web app.')}
      </Text>
      <Text style={styles.note}>
        {t(
          'Screws, dowels and cams are counted only as joints, as guidance; the fastener is yours. Glue is not counted.',
        )}
      </Text>
      <View style={styles.row}>
        <Button
          label={editing ? t('Done with prices') : t('Prices')}
          on={editing}
          onPress={() => setEditing(!editing)}
        />
        <Button
          label={t('Share shopping list CSV')}
          disabled={disabled}
          onPress={() =>
            void run(
              () => share(shoppingCsv(data, lines, prices, currency)),
              t('The shopping list could not be shared.'),
            )
          }
        />
        <Button
          label={t('Print shopping list')}
          disabled={disabled}
          onPress={() => void printList()}
        />
      </View>
      {editing && (
        <View style={styles.row}>
          <View style={styles.field}>
            <Text style={styles.note}>{t('Currency')}</Text>
            <TextInput
              key={currency}
              accessibilityLabel={t('Currency')}
              defaultValue={currency}
              onEndEditing={(e) => {
                const text = e.nativeEvent.text.trim();
                if (text && text !== currency)
                  save([{ id: CURRENCY_ID, unit: 'piece', amount: 0, text }]);
              }}
              style={styles.input}
            />
          </View>
          <Button
            label={t('Export prices')}
            disabled={!prices.length}
            onPress={() =>
              void run(
                () => share({ name: 'my-prices.csv', text: pricesCsv(prices) }),
                t('The prices could not be shared.'),
              )
            }
          />
          <Button label={t('Import prices')} onPress={() => void importPrices()} />
        </View>
      )}
      <View accessibilityLiveRegion="polite">
        {!!message && <Text style={styles.error}>{message}</Text>}
      </View>
      {SHOP_SECTIONS.map((section) => {
        const list = lines.filter((l) => l.section === section);
        if (!list.length) return null;
        return (
          <View key={section} style={styles.section}>
            <Text accessibilityRole="header" style={styles.head}>
              {sectionTitle(section)}
            </Text>
            {list.map((l, i) => (
              <Line
                key={`${l.label}-${i}`}
                line={l}
                entry={l.priceKey ? map.get(l.priceKey) : undefined}
                price={linePrice(l, map)}
                currency={currency}
                editing={editing}
                onPrice={(e) => save([e])}
                onRemove={remove}
              />
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

function Line(props: {
  line: ShopLine;
  entry: PriceEntry | undefined;
  price: number | null;
  currency: string;
  editing: boolean;
  onPrice: (e: PriceEntry) => void;
  onRemove: (id: string) => void;
}) {
  const styles = useStyles();
  const { line: l, entry: e } = props;
  const units = unitsFor(l);
  const storedUnit = e && units.includes(e.unit) ? e.unit : undefined;
  const [picked, setPicked] = useState<ShopUnit>();
  const unit = picked ?? storedUnit ?? units[0]!;
  const [bad, setBad] = useState(false);
  const item = tr(l.label);
  const shown = e && e.unit === unit ? (e.amount / 100).toFixed(2) : '';
  return (
    <View style={styles.line}>
      <Text style={styles.name}>{`${amountText(l)} · ${item}`}</Text>
      {!!l.detail && <Text style={styles.note}>{tr(l.detail)}</Text>}
      {l.section !== 'choose' && (
        <Text style={styles.name}>
          {props.price === null
            ? l.section === 'run'
              ? t('with its board')
              : '—'
            : `${formatMoney(props.price)} ${props.currency}`}
        </Text>
      )}
      {props.editing && l.priceKey && l.section !== 'choose' && (
        <View style={styles.row}>
          <TextInput
            // Remounts on a new unit or stored price, so leaving the field never saves the old amount.
            key={`${unit}|${shown}`}
            accessibilityLabel={t('Price of {item}', { item })}
            keyboardType="decimal-pad"
            defaultValue={shown}
            onEndEditing={(ev) => {
              const text = ev.nativeEvent.text.trim();
              const amount = parseMoney(text);
              setBad(!!text && amount === null);
              if (text === shown) return;
              if (amount !== null) props.onPrice({ id: l.priceKey!, unit, amount });
              else if (!text && e?.unit === unit) props.onRemove(l.priceKey!);
            }}
            style={[styles.input, styles.field, bad && styles.invalid]}
          />
          {units.length > 1 ? (
            units.map((u) => (
              <Button
                key={u}
                label={perText(u, l.worktop)}
                on={u === unit}
                onPress={() => {
                  setPicked(u);
                  setBad(false);
                }}
              />
            ))
          ) : (
            <Text style={styles.note}>{perText(unit, l.worktop)}</Text>
          )}
          {bad && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('An amount, for example 12.50')}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10 },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    section: { gap: 6 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink },
    line: {
      gap: 4,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    total: { fontSize: 17, fontWeight: '700', color: colours.ink },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 12, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    field: { flexGrow: 1, minWidth: 120 },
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
