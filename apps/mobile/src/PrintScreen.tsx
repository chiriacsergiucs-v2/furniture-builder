// More › Print and parts CSV (ADR-326): the cutting sheet, the client and assembly sheets, the parts CSV, the Regency
// order and the review pack of the open piece or a saved project.
import {
  CURRENCY_ID,
  DEFAULT_CURRENCY,
  estimate,
  runPricedKeys,
} from '@furniture-builder/core/prices';
import { productIndex, sellerPriceLookup } from '@furniture-builder/core/sellers';
import { boughtRunPanels, pricedRunPanels } from '@furniture-builder/core/shopping';
import {
  regencyBought,
  regencyOrderXlsx,
  regencySolidLeftOut,
  regencyUncarried,
  regencyUnmapped,
} from '@furniture-builder/core/regencyOrder';
import { exportFusionPython } from '@furniture-builder/core/fusion';
import { imageIdsOf } from '@furniture-builder/core/surface';
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { assemblySheetHtml } from './assemblySheet';
import { Button } from './Button';
import { clientSheetHtml } from './clientSheet';
import { phone } from './device';
import { printHtml, shareFile, shareText } from './deviceOutput';
import { Diagnostics } from './Diagnostics';
import { nestAll } from './nestAll';
import { fileName, outputData, pieceNamesOf } from './outputData';
import { partsCsv } from './partsCsv';
import { frontViewFile } from './printPage';
import type { PlaceProps } from './places';
import { PrintLanguage, usePrintLang } from './PrintLanguage';
import { printSheetHtml } from './printSheet';
import { needsCatalogs } from './sellerShopping';
import { designJson, pictureUrls, projectJson, projectPack } from './reviewPackData';
import { shoppingLines } from './shoppingOutput';
import { readPriceRows } from './storedPrices';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';
import { useSellerCatalogs } from './useSellerCatalogs';
import { ErrorText } from './ErrorText';

export default function PrintScreen({ design }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  const print = usePrintLang();
  const [fasteners] = useState(() => readPriceRows(phone.priceRows()).fasteners);
  const data = useMemo(() => outputData(picker.subject, fasteners), [picker.subject, fasteners]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useAnnounce(message);
  const needsCats = needsCatalogs(data);
  const { cats, retry } = useSellerCatalogs(needsCats);
  const seller = useMemo(
    () => (cats && cats !== 'error' ? sellerPriceLookup(productIndex(cats)) : undefined),
    [cats],
  );
  // Run parts bought as their product are marked in every cut output, not cut (G-759).
  const bought = useMemo(
    () => boughtRunPanels(data.runParts, data.runProducts, seller),
    [data, seller],
  );
  const disabled = busy || !print.ready || data.blocked || (!!data.runProducts && cats === null);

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
      const jobs = data.jobs(bought);
      const results = await nestAll(jobs);
      const failed = !!data.runProducts && cats === 'error';
      const html = printSheetHtml(data, jobs, results, new Date(), bought, failed);
      if (html) await printHtml(html);
      return '';
    }, t('The cutting sheet could not be printed.'));
  const shareCsv = () =>
    run(async () => {
      const csv = partsCsv(data, bought);
      if (!csv || (await shareText(csv.name, csv.text))) return '';
      return t('This phone cannot share files.');
    }, t('The parts CSV could not be shared.'));

  const printClient = () =>
    run(async () => {
      // Run parts priced by their product leave their board's line, as in the shopping list (ADR-206).
      const priced = runPricedKeys(data.runProducts, seller);
      const jobs = data.jobs(pricedRunPanels(data.runParts, data.runProducts, priced));
      const lines = shoppingLines(data, await nestAll(jobs), priced);
      const { prices } = readPriceRows(phone.priceRows());
      const currency = prices.find((x) => x.id === CURRENCY_ID)?.text ?? DEFAULT_CURRENCY;
      const html = clientSheetHtml(data, estimate(lines, prices, seller), currency);
      if (html) await printHtml(html);
      return '';
    }, t('The client sheet could not be printed.'));
  const printAssembly = () =>
    run(async () => {
      const html = assemblySheetHtml(data);
      if (html) await printHtml(html);
      return '';
    }, t('The assembly steps could not be printed.'));
  const shareRegency = () =>
    run(async () => {
      if (data.blocked) return '';
      const sent = await shareFile(
        `${fileName(data.title)}-regency.xlsx`,
        regencyOrderXlsx(data.cutRows, data.project ? pieceNamesOf(data) : undefined, bought),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'org.openxmlformats.spreadsheetml.sheet',
      );
      return sent ? '' : t('This phone cannot share files.');
    }, t('The Regency order could not be shared.'));
  const sharePack = () =>
    run(async () => {
      const pack = projectPack(data, phone.exportRows().items, new Date(), bought);
      if (!pack) return '';
      const sent = await shareFile(pack.name, pack.bytes, 'application/zip', 'public.zip-archive');
      return sent ? '' : t('This phone cannot share files.');
    }, t('The review pack could not be shared.'));
  const shareFileOf = (file: () => [string, string, string, string]) =>
    run(async () => {
      const [name, text, mime, uti] = file();
      return (await shareFile(name, text, mime, uti)) ? '' : t('This phone cannot share files.');
    }, t('The file could not be made.'));
  const shareDocument = () =>
    shareFileOf(() => {
      const items = phone.exportRows().items;
      return data.project
        ? [
            `${fileName(data.title)}-project.json`,
            projectJson(data.project, items),
            'application/json',
            'public.json',
          ]
        : [
            `${fileName(data.title)}.json`,
            designJson(data.design!, items),
            'application/json',
            'public.json',
          ];
    });
  const shareDrawing = () =>
    shareFileOf(() => [
      `${fileName(data.title)}-front.svg`,
      frontViewFile(
        data.model,
        data.materials,
        pictureUrls(phone.exportRows().items, imageIdsOf([data.design!])),
      ),
      'image/svg+xml',
      'public.svg-image',
    ]);
  const shareFusion = () =>
    shareFileOf(() => [
      `${fileName(data.title)}-fusion.py`,
      exportFusionPython(data.design!, data.model),
      'text/x-python',
      'public.python-script',
    ]);
  const boughtInOrder = regencyBought(data.cutRows, bought);
  const noRegencyCode = regencyUnmapped(data.cutRows);
  const notCarried = regencyUncarried(data.cutRows);
  const solidLeftOut = regencySolidLeftOut(data.cutRows);

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <SubjectPicker picker={picker} />
      <PrintLanguage print={print} />
      {data.blocked && <ErrorText>{t('Fix the errors before printing or exporting.')}</ErrorText>}
      <Diagnostics model={data.model} />
      <Button
        label={busy ? t('Working…') : t('Print cutting sheet')}
        disabled={disabled}
        onPress={() => void printSheet()}
      />
      <Button label={t('Share parts CSV')} disabled={disabled} onPress={() => void shareCsv()} />
      <Button
        label={t('Client sheet')}
        disabled={disabled || (needsCats && cats === null)}
        onPress={() => void printClient()}
      />
      {(needsCats || !!data.runProducts) && cats === null && (
        <Text style={styles.note}>{t('Loading seller products…')}</Text>
      )}
      {cats === 'error' && (
        <>
          <ErrorText>{t('Seller products could not be loaded.')}</ErrorText>
          <Button label={t('Retry')} onPress={retry} />
        </>
      )}
      <Button
        label={t('Print assembly steps')}
        disabled={disabled}
        onPress={() => void printAssembly()}
      />
      <Button label={t('Regency order')} disabled={disabled} onPress={() => void shareRegency()} />
      {!data.blocked && boughtInOrder > 0 && (
        <Text style={styles.note}>
          {t(
            'Regency order: {n|# part is|# parts are} bought, not cut; marked in the name column.',
            {
              n: boughtInOrder,
            },
          )}
        </Text>
      )}
      {!data.blocked && noRegencyCode > 0 && (
        <Text style={styles.note}>
          {t(
            'Regency order: {n|# row has|# rows have} banded edges without a Regency code; those edge cells stay empty.',
            { n: noRegencyCode },
          )}
        </Text>
      )}
      {!data.blocked && notCarried > 0 && (
        <Text style={styles.note}>
          {t(
            'Regency order: {n|# row has|# rows have} holes, cut-outs, joints or a shaped outline that the file does not carry.',
            { n: notCarried },
          )}
        </Text>
      )}
      {!data.blocked && solidLeftOut > 0 && (
        <Text style={styles.note}>
          {t('Regency order: {n|# solid-timber part is|# solid-timber parts are} left out.', {
            n: solidLeftOut,
          })}
        </Text>
      )}
      <Button
        label={t('Hand to a professional')}
        disabled={disabled || !data.project}
        onPress={() => void sharePack()}
      />
      {!data.project && (
        <Text style={styles.note}>{t('Pick a saved project above to make the review pack.')}</Text>
      )}
      <Text accessibilityRole="header" style={styles.head}>
        {t('Files')}
      </Text>
      {/* The design and project files move the work to another device; errors do not hold them back, as on the web. */}
      <Button
        label={data.project ? t('Project file') : t('Design file')}
        disabled={busy}
        onPress={() => void shareDocument()}
      />
      {data.design && (
        <>
          <Button
            label={t('Front view drawing')}
            disabled={busy || data.blocked}
            onPress={() => void shareDrawing()}
          />
          <Button
            label={t('Fusion 360 script')}
            disabled={busy || data.blocked}
            onPress={() => void shareFusion()}
          />
          <Text style={styles.note}>{t('not yet tested in Fusion')}</Text>
        </>
      )}
      <View accessibilityLiveRegion="polite">
        {!!message && <Text style={styles.error}>{message}</Text>}
      </View>
    </ScrollView>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10 },
    head: { fontSize: 15, color: colours.muted },
    note: { fontSize: 13, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
  }),
);
