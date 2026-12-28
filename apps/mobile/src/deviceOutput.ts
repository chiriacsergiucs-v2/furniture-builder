// ADR-326: the phone modules behind the outputs: printing, sharing a file and picking a price list.
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { printAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

/** A4 in points; the page's own `@page` rule sets the margins on Android. */
const A4 = { width: 595, height: 842 };
const MARGIN = 34;

/** Opens the system's print sheet, where the page can also be saved as PDF. A cancelled print is not an error. */
export async function printHtml(html: string): Promise<void> {
  try {
    await printAsync({
      html,
      ...A4,
      margins: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
    });
  } catch (e) {
    // iOS rejects when the person closes the print sheet.
    if (!(e instanceof Error && /did not complete|cancell?ed/i.test(e.message))) throw e;
  }
}

/** How the share sheet is told what the file is. */
const typeOf = (name: string) =>
  name.endsWith('.json')
    ? { mimeType: 'application/json', UTI: 'public.json' }
    : name.endsWith('.txt')
      ? { mimeType: 'text/plain', UTI: 'public.plain-text' }
      : { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' };

/**
 * Writes the content to a file in the cache and opens the system's share sheet. The file stays: the app it is shared to
 * may read it later, and the system clears the cache. False: this phone cannot share.
 */
export async function shareFile(
  name: string,
  content: string | Uint8Array,
  mimeType: string,
  UTI: string,
): Promise<boolean> {
  if (!(await isAvailableAsync())) return false;
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(content);
  await shareAsync(file.uri, { mimeType, UTI, dialogTitle: name });
  return true;
}

/** A text file through `shareFile`: a CSV, or by its ending JSON or plain text. */
export function shareText(name: string, text: string) {
  const { mimeType, UTI } = typeOf(name);
  return shareFile(name, text, mimeType, UTI);
}

/** The web app's limit for an imported file. */
const MAX_TEXT_BYTES = 20_000_000;

/** The text of a file the person chooses; null when they cancel. */
export async function pickText(): Promise<{ text: string } | { tooLarge: true } | null> {
  const picked = await getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0]!.uri);
  try {
    if (file.size > MAX_TEXT_BYTES) return { tooLarge: true };
    return { text: await file.text() };
  } finally {
    // The picker's copy in the cache is not kept.
    try {
      file.delete();
    } catch {
      // The system clears its cache itself.
    }
  }
}
