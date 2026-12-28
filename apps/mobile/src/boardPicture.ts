// ADR-048, ADR-326: a board's picture from a file on this phone. Only pixels are stored (G-542): the file is decoded
// and written again as JPEG, at most the texture size, in the web app's `images` row, so a backup carries it.
import {
  bytesToBase64,
  base64ToBytes,
  defaultTile,
  fitWithin,
  imageFileProblem,
  MAX_IMAGE_PIXELS,
  pictureHeaderSize,
  sniffPictureType,
} from '@furniture-builder/core/surface';
import { newId } from '@furniture-builder/core/design';
import type { MaterialImage } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { phone } from './device';
import { averageColour } from './pngColour';

type Result = { ok: true; image: MaterialImage; color: string } | { ok: false; problem: string };

/** Null: the person cancelled. Never throws. */
export async function pickBoardPicture(): Promise<Result | null> {
  let name = '';
  let file: File | undefined;
  try {
    const picked = await getDocumentAsync({
      copyToCacheDirectory: true,
      type: ['image/png', 'image/jpeg', 'image/webp'],
    });
    if (picked.canceled) return null;
    const asset = picked.assets[0]!;
    name = asset.name;
    file = new File(asset.uri);
    const problem = imageFileProblem({
      name,
      type: asset.mimeType ?? '',
      size: file.size,
    });
    if (problem) return { ok: false, problem };
    const raw = (await file.bytes()).slice().buffer as ArrayBuffer;
    // Refused from the header: decoding a huge picture can use up the device's memory.
    const size = pictureHeaderSize(raw);
    if (!sniffPictureType(raw) || !size)
      return { ok: false, problem: t('{name} could not be read as a picture.', { name }) };
    if (size.w * size.h > MAX_IMAGE_PIXELS)
      return {
        ok: false,
        problem: t('{name} has too many pixels; the limit is {n} million.', {
          name,
          n: MAX_IMAGE_PIXELS / 1_000_000,
        }),
      };
    const fit = fitWithin(size.w, size.h);
    const drawn = await ImageManipulator.manipulate(asset.uri)
      .resize({ width: fit.w, height: fit.h })
      .renderAsync();
    const jpeg = await drawn.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
    const one = await (
      await ImageManipulator.manipulate(jpeg.uri).resize({ width: 1, height: 1 }).renderAsync()
    ).saveAsync({ format: SaveFormat.PNG, base64: true });
    const id = `img-${newId()}${newId()}`;
    const saved = phone.saveImageRow({
      id,
      name,
      type: 'image/jpeg',
      width: jpeg.width,
      height: jpeg.height,
      bytes: base64ToBytes(jpeg.base64!),
      createdAt: new Date().toISOString(),
    });
    if (!saved)
      return { ok: false, problem: t('{name} could not be saved on this device.', { name }) };
    return {
      ok: true,
      image: { id, name, ...defaultTile(jpeg.width, jpeg.height) },
      color: averageColour(new Uint8Array(base64ToBytes(one.base64!))) ?? '#cccccc',
    };
  } catch {
    return { ok: false, problem: t('{name} could not be prepared.', { name }) };
  } finally {
    // The picker's copy in the cache is not kept.
    try {
      file?.delete();
    } catch {
      // The system clears its cache itself.
    }
  }
}

/** The stored picture as a data address; undefined when it is not on this phone. */
export function pictureUri(id: string): string | undefined {
  const row = phone.imageRow(id);
  return row && `data:${row.type};base64,${bytesToBase64(row.bytes)}`;
}
