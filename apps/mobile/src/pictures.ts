// ADR-326: pictures on this phone: chosen from a file, prepared as the web app prepares them (drawn again as a JPEG of
// at most the texture size, with its average colour, G-542) and kept as `images` rows. Nothing leaves the phone.
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';
import { newId } from '@furniture-builder/core/design';
import type { WallImage } from '@furniture-builder/core/room';
import {
  fitWithin,
  imageFileProblem,
  MAX_IMAGE_PIXELS,
  pictureHeaderSize,
  sniffPictureType,
} from '@furniture-builder/core/surface';
import { t } from '@furniture-builder/i18n';
import { phone } from './device';
import { readImage, rowText, type StoredImage } from './media';
import { averageOfPng } from './png';

export type Picture =
  | { ok: true; image: { id: string; name: string }; width: number; color: string }
  | { ok: false; problem: string };

const drop = (file: File) => {
  try {
    file.delete();
  } catch {
    // The system clears its cache itself.
  }
};

async function sized(uri: string, size: { width: number; height: number } | undefined) {
  const context = ImageManipulator.manipulate(uri);
  if (size) context.resize(size);
  return context.renderAsync();
}

/** A picture file prepared and stored. Never throws. */
export async function storePicture(uri: string, name: string): Promise<Picture> {
  try {
    let image = await sized(uri, undefined);
    const fit = fitWithin(image.width, image.height);
    if (fit.w !== image.width) image = await sized(uri, { width: fit.w, height: fit.h });
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
    const file = new File(saved.uri);
    const bytes = await file.bytes();
    const small = await (
      await sized(saved.uri, { width: 16, height: 16 })
    ).saveAsync({ format: SaveFormat.PNG });
    const smallFile = new File(small.uri);
    const color = averageOfPng(await smallFile.bytes()) ?? '#cccccc';
    drop(smallFile);
    drop(file);
    const row: StoredImage = {
      id: `img-${newId()}${newId()}`,
      name: name.slice(0, 500),
      type: 'image/jpeg',
      width: saved.width,
      height: saved.height,
      bytes: bytes.slice().buffer as ArrayBuffer,
      createdAt: new Date().toISOString(),
    };
    if (!phone.addMedia('images', row.id, rowText(row)))
      return { ok: false, problem: t('{name} could not be saved on this device.', { name }) };
    return { ok: true, image: { id: row.id, name: row.name }, width: row.width, color };
  } catch {
    return { ok: false, problem: t('{name} could not be read as a picture.', { name }) };
  }
}

/** A picture the person chooses, checked from its header before it is decoded. Null when they cancel. */
export async function pickPicture(): Promise<Picture | null> {
  try {
    const picked = await getDocumentAsync({
      type: ['image/png', 'image/jpeg', 'image/webp'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return null;
    const asset = picked.assets[0]!;
    const file = new File(asset.uri);
    try {
      const { name } = asset;
      const tooLarge = imageFileProblem({ name, type: 'image/jpeg', size: file.size });
      if (tooLarge) return { ok: false, problem: tooLarge };
      const bytes = (await file.bytes()).slice().buffer as ArrayBuffer;
      if (!sniffPictureType(bytes))
        return { ok: false, problem: t('{name} is not a PNG, JPEG or WebP picture.', { name }) };
      const size = pictureHeaderSize(bytes);
      if (!size) return { ok: false, problem: t('The file could not be opened.') };
      if (size.w * size.h > MAX_IMAGE_PIXELS)
        return {
          ok: false,
          problem: t('{name} has too many pixels; the limit is {n} million.', {
            name,
            n: MAX_IMAGE_PIXELS / 1_000_000,
          }),
        };
      return await storePicture(file.uri, name);
    } finally {
      drop(file);
    }
  } catch {
    return { ok: false, problem: t('The file could not be opened.') };
  }
}

/** Bytes written to a file of the cache, which the system clears itself. */
export function cacheFile(name: string, bytes: Uint8Array): string {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.writeSync(bytes);
  return file.uri;
}

const files = new Map<string, string>();

/** The stored picture as a file the views can show; undefined when it is not on this phone. */
export function pictureUri(id: string): string | undefined {
  const known = files.get(id);
  if (known) return known;
  const row = readImage(phone.media('images', id));
  if (!row) return undefined;
  try {
    const ext = row.type === 'image/png' ? 'png' : row.type === 'image/webp' ? 'webp' : 'jpg';
    const uri = cacheFile(
      `fb-picture-${id.replace(/[^A-Za-z0-9_-]/g, '_')}.${ext}`,
      new Uint8Array(row.bytes),
    );
    files.set(id, uri);
    return uri;
  } catch {
    return undefined;
  }
}

/** A stored picture's pixel size. */
export function pictureSize(id: string): { width: number; height: number } | undefined {
  // Read once: the plan asks on every frame of a drag, and a stored picture never changes its size.
  const had = sizes.get(id);
  if (had) return had;
  const row = readImage(phone.media('images', id));
  if (row) sizes.set(id, { width: row.width, height: row.height });
  return sizes.get(id);
}
const sizes = new Map<string, { width: number; height: number }>();

/** One key per picture as drawn: a straightened one is another picture than its photo (ADR-146). */
export const pictureKey = (img: Pick<WallImage, 'id' | 'straighten'>) =>
  img.straighten ? `${img.id}|${img.straighten.flat().join(',')}` : img.id;

const straight = new Map<string, Promise<string>>();

function straightened(img: WallImage, src: string): Promise<string> {
  const key = pictureKey(img);
  let wait = straight.get(key);
  if (!wait) {
    // Loaded only when a straightened picture is shown: it brings the 3D library (ADR-014).
    wait = import('./glRender').then((g) =>
      g.straightenPicture(src, pictureSize(img.id)!, img.straighten!),
    );
    straight.set(key, wait);
    wait.catch(() => straight.delete(key));
  }
  return wait;
}

export type Uris = Map<string, string | 'missing'>;

/** Each picture as a file to show, by `pictureKey`: 'missing' when it cannot be shown. */
export function usePictureUris(images: readonly (WallImage | undefined)[]): Uris {
  const list = images.filter((x): x is WallImage => !!x);
  const want = [...new Set(list.map(pictureKey))].sort().join(';');
  const [done, setDone] = useState<{ want: string; uris: Uris }>({ want: '', uris: new Map() });
  useEffect(() => {
    let live = true;
    void Promise.all(
      list.map(async (img): Promise<[string, string]> => {
        const src = pictureUri(img.id);
        if (!src) return [pictureKey(img), 'missing'];
        try {
          return [pictureKey(img), img.straighten ? await straightened(img, src) : src];
        } catch {
          return [pictureKey(img), 'missing'];
        }
      }),
    ).then((pairs) => {
      if (live) setDone({ want, uris: new Map(pairs) });
    });
    return () => {
      live = false;
    };
    // `want` names every picture and its straightening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);
  return done.uris;
}
