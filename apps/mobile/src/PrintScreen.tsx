// More › Print and parts CSV (ADR-326): the cutting sheet and the parts CSV of the open piece or a saved project.
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { phone } from './device';
import { printHtml, shareText } from './deviceOutput';
import { Diagnostics } from './Diagnostics';
import { nestAll } from './nestAll';
import { outputData } from './outputData';
import { partsCsv } from './partsCsv';
import type { PlaceProps } from './places';
import { PrintLanguage, usePrintLang } from './PrintLanguage';
import { printSheetHtml } from './printSheet';
import { readPriceRows } from './storedPrices';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export default function PrintScreen({ design }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  const print = usePrintLang();
  const [fasteners] = useState(() => readPriceRows(phone.priceRows()).fasteners);
  const data = useMemo(() => outputData(picker.subject, fasteners), [picker.subject, fasteners]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useAnnounce(message);
  const disabled = busy || !print.ready || data.blocked;

  const run = async (action: () => Promise<string>, failed: string) => {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await action());
    } catch {
      setMessage(failed);
    } finally {
      setBusy(false);
    }
  };
  const printSheet = () =>
    run(async () => {
      const jobs = data.jobs();
      const html = printSheetHtml(data, jobs, await nestAll(jobs));
      if (html) await printHtml(html);
      return '';
    }, t('The cutting sheet could not be printed.'));
  const shareCsv = () =>
    run(async () => {
      const csv = partsCsv(data);
      if (!csv || (await shareText(csv.name, csv.text))) return '';
      return t('This phone cannot share files.');
    }, t('The parts CSV could not be shared.'));

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <SubjectPicker picker={picker} />
      <PrintLanguage print={print} />
      {data.blocked && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('Fix the errors before printing or exporting.')}
        </Text>
      )}
      <Diagnostics model={data.model} />
      <Button
        label={busy ? t('Working…') : t('Print cutting sheet')}
        disabled={disabled}
        onPress={() => void printSheet()}
      />
      <Button label={t('Share parts CSV')} disabled={disabled} onPress={() => void shareCsv()} />
      <View accessibilityLiveRegion="polite">
        {!!message && <Text style={styles.error}>{message}</Text>}
      </View>
    </ScrollView>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10 },
    error: { fontSize: 14, color: colours.error },
  }),
);
