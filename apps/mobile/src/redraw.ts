// Pictures that came in a file or a backup are drawn again before they are stored, as the web importer does (G-542):
// only pixels reach storage, whatever else the file carried. One that cannot be drawn is skipped and named.
import { decodeRow, encodeRow } from '@furniture-builder/core/backup';
import { isObj } from '@furniture-builder/core/guards';
import { fitWithin, MAX_IMAGE_PIXELS, pictureHeaderSize } from '@furniture-builder/core/surface';
import { t } from '@furniture-builder/i18n';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImportedDoc } from './importDoc';
import type { BackupItem } from './library';
import { cacheFile } from './pictures';

const drop = (uri: string) => {
  try {
    new File(uri).delete();
  } catch {
    // The system clears its cache itself.
  }
};

/** The row drawn again as a JPEG of at most the texture size. Throws when it cannot be. */
async function drawn(row: Record<string, unknown>, at: number): Promise<string> {
  const { bytes } = row;
  if (!(bytes instanceof ArrayBuffer)) throw new Error('not a picture row');
  // The real size is in the header: the row's own numbers may lie, and a huge picture would exhaust memory.
  const size = pictureHeaderSize(bytes);
  if (!size || size.w * size.h > MAX_IMAGE_PIXELS) throw new Error('not a picture to decode');
  const source = cacheFile(`fb-redraw-${at}`, new Uint8Array(bytes));
  try {
    const context = ImageManipulator.manipulate(source);
    const fit = fitWithin(size.w, size.h);
    if (fit.w !== size.w || fit.h !== size.h) context.resize({ width: fit.w, height: fit.h });
    const saved = await (
      await context.renderAsync()
    ).saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
    const out = await new File(saved.uri).bytes();
    drop(saved.uri);
    return encodeRow({
      ...row,
      type: 'image/jpeg',
      width: saved.width,
      height: saved.height,
      bytes: out.slice().buffer as ArrayBuffer,
    });
  } finally {
    drop(source);
  }
}

/** `items` with every picture drawn again, and what was skipped. Never throws. */
export async function redrawPictures(
  items: BackupItem[],
): Promise<{ items: BackupItem[]; problems: string[] }> {
  const out: BackupItem[] = [];
  const problems: string[] = [];
  for (const [at, item] of items.entries()) {
    if (item.table !== 'images') {
      out.push(item);
      continue;
    }
    let name = item.key;
    try {
      const row = decodeRow(item.text);
      if (!isObj(row)) throw new Error('not a row');
      if (typeof row.name === 'string') name = row.name;
      out.push({ ...item, text: await drawn(row, at) });
    } catch {
      problems.push(t('{name} could not be read as a picture.', { name }));
    }
  }
  return { items: out, problems };
}

/** What a file, a code or a link held, its pictures drawn again. */
export async function redrawn(read: ImportedDoc): Promise<ImportedDoc> {
  const { items, problems } = await redrawPictures(read.items);
  return { ...read, items, problems: [...read.problems, ...problems] };
}
