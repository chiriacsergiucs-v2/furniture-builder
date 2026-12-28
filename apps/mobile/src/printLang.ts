// ADR-326: the print language (ADR-157): chosen apart from the app's language, stored on this phone, Romanian until
// then. No screen code.
import {
  loadPrintTables,
  parsePrintLang,
  setPrintLang,
  type PrintLang,
} from '@furniture-builder/i18n/print';

/**
 * Makes `value` (a stored or chosen language) the language of `pt`, its tables loaded first. Null when they could not
 * be loaded: the language stays as it was.
 */
export async function applyPrintLang(value: string | null | undefined): Promise<PrintLang | null> {
  const lang = parsePrintLang(value);
  if (lang !== 'ro') {
    try {
      await loadPrintTables();
    } catch {
      return null;
    }
  }
  setPrintLang(lang);
  return lang;
}
