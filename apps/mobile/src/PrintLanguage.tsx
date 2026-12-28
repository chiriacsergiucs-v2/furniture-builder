// The print language switch (ADR-157), shared by the screens that print or export.
import { t } from '@furniture-builder/i18n';
import { getPrintLang, PRINT_LANG_NAME, PRINT_LANGS } from '@furniture-builder/i18n/print';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { phone } from './device';
import { applyPrintLang } from './printLang';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** The stored print language, applied. `ready` is false until then: nothing is printed or exported before it. */
export function usePrintLang() {
  const [state, setState] = useState({ lang: getPrintLang(), ready: false, failed: '' });
  useEffect(() => {
    void applyPrintLang(phone.setting('printLang')).then((lang) =>
      setState({
        lang: getPrintLang(),
        ready: true,
        failed: lang ? '' : t('The print language could not be loaded; try again.'),
      }),
    );
  }, []);
  const choose = async (next: string) => {
    const lang = await applyPrintLang(next);
    const saved = lang ? phone.saveSetting('printLang', lang) : false;
    setState({
      lang: getPrintLang(),
      ready: true,
      failed: !lang
        ? t('The print language could not be loaded; try again.')
        : saved
          ? ''
          : t('The language could not be saved on this phone.'),
    });
  };
  return { ...state, choose };
}

export function PrintLanguage({ print }: { print: ReturnType<typeof usePrintLang> }) {
  const styles = useStyles();
  useAnnounce(print.failed);
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Print language')}
      </Text>
      <View style={styles.row}>
        {PRINT_LANGS.map((x) => (
          <Button
            key={x}
            label={PRINT_LANG_NAME[x]}
            on={x === print.lang}
            onPress={() => void print.choose(x)}
          />
        ))}
      </View>
      {!!print.failed && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {print.failed}
        </Text>
      )}
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    head: { fontSize: 15, color: colours.muted },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    error: { fontSize: 14, color: colours.error },
  }),
);
