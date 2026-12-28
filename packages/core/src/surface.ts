import { t } from '@furniture-builder/i18n';
import { isInt } from './guards';
import { inPlaneAxes, sizeOn } from './geometry';
import type { Axis, BoardFinish, Face, MaterialImage, Mm, Panel } from './types';

/**
 * Pictures on boards (ADR-048): which files are accepted, how big they are kept, and how one picture is laid on
 * each face of a part. Pure: no DOM, no storage, no three.js.
 */
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
type ImageType = (typeof IMAGE_TYPES)[number];
/**
 * Most pictures one imported design, project or template file may carry (G-565, not a physical fact; 500 decided
 * 2026-12-09, N536, was 200 in N407); pictures past it are skipped and reported.
 */
export const MAX_FILE_PICTURES = 500;
/** Larger files are refused before decoding (phones run out of memory on huge photos). */
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
/** Longest edge kept after import; larger pictures are scaled down, keeping their proportions. */
const MAX_TEXTURE_PX = 2048;
/** Board covered by one picture when it is first added: this length along the picture's width. */
const DEFAULT_TILE_LENGTH: Mm = 1000;
export const MAX_TILE: Mm = 10_000;

/** Board finishes (ADR-067), in the order the Materials dialog shows them. */
export const FINISHES: { value: BoardFinish; label: string }[] = [
  {
    value: 'matte',
    get label() {
      return t('Matte');
    },
  },
  {
    value: 'satin',
    get label() {
      return t('Satin');
    },
  },
  {
    value: 'gloss',
    get label() {
      return t('Gloss');
    },
  },
];
export const isFinish = (v: unknown): v is BoardFinish => FINISHES.some((f) => f.value === v);

/**
 * How a finish looks in the realistic 3D view and in renders (ADR-067). Rendering values tuned by eye, not supplier
 * or physical specs (ADR-010). Absent = matte.
 */
export function finishLook(f: BoardFinish | undefined): {
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
} {
  switch (f) {
    case 'gloss':
      return { roughness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.08 };
    case 'satin':
      return { roughness: 0.5, clearcoat: 0, clearcoatRoughness: 0 };
    default:
      return { roughness: 0.85, clearcoat: 0, clearcoatRoughness: 0 };
  }
}

/** Why a picked file cannot be used, or null. Never throws. */
export function imageFileProblem(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type))
    return t('{name} is not a PNG, JPEG or WebP picture.', { name: file.name || t('This file') });
  if (file.size <= 0) return t('{name} is empty.', { name: file.name || t('This file') });
  if (file.size > MAX_IMAGE_BYTES)
    return t('{name} is larger than {mb} MB.', {
      name: file.name,
      mb: MAX_IMAGE_BYTES / 1024 / 1024,
    });
  return null;
}

/** Pixel size after scaling down to `max` on the longest edge (never scaled up), whole pixels, at least 1. */
export function fitWithin(w: number, h: number, max = MAX_TEXTURE_PX): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Board covered by one picture when it is added: 1000 mm along its width, its proportions kept. */
export function defaultTile(w: number, h: number): { tileLength: Mm; tileWidth: Mm } {
  const tileWidth = Math.min(
    MAX_TILE,
    Math.max(1, Math.round((DEFAULT_TILE_LENGTH * h) / Math.max(1, w))),
  );
  return { tileLength: DEFAULT_TILE_LENGTH, tileWidth };
}

/** A picture size: whole mm from 1 to `MAX_TILE`. */
export const isTile = (v: unknown) => isInt(v, 1, MAX_TILE);

/** Problems with a stored picture reference (design validation). */
export function materialImageProblems(img: unknown): string[] {
  if (!img || typeof img !== 'object' || Array.isArray(img))
    return [t('picture must be an object')];
  const i = img as Record<string, unknown>;
  const errs: string[] = [];
  if (typeof i.id !== 'string' || !i.id || i.id.length > 200) errs.push(t('picture id missing'));
  if (typeof i.name !== 'string' || i.name.length > 500) errs.push(t('picture name missing'));
  if (!isTile(i.tileLength) || !isTile(i.tileWidth))
    errs.push(t('picture size must be whole mm from 1 to {max}', { max: MAX_TILE }));
  if (i.turn !== undefined && typeof i.turn !== 'boolean')
    errs.push(t('picture turn must be true or false'));
  return errs;
}

/** The axis the picture's width runs along on this part: its grain axis, or the other in-plane axis when turned. */
export function imageRunAxis(p: Panel, img: Pick<MaterialImage, 'turn'>): Axis {
  if (!img.turn) return p.grainAxis;
  const [a, b] = inPlaneAxes(p.thicknessAxis);
  return p.grainAxis === a ? b : a;
}

/**
 * How the picture sits on a face spanned by axes `s` and `t`: texture coordinates per mm, so a point `sMm` along
 * `s` and `tMm` along `t` shows picture position `sMm·u + tMm·v` (1 = one whole picture). On an end face, which does
 * not contain the run axis, the picture runs along the face's longer-than-thickness axis.
 */
export function faceMapping(
  p: Panel,
  img: MaterialImage,
  s: Axis,
  t: Axis,
): { u: [number, number]; v: [number, number] } {
  const run = imageRunAxis(p, img);
  const along = run === s ? 's' : run === t ? 't' : s === p.thicknessAxis ? 't' : 's';
  const L = img.tileLength,
    W = img.tileWidth;
  return along === 's' ? { u: [1 / L, 0], v: [0, 1 / W] } : { u: [0, 1 / W], v: [1 / L, 0] };
}

/** The six faces of a box in three.js `BoxGeometry` order, with the axes its texture coordinates run along. */
export const BOX_FACES: { face: Face; s: Axis; t: Axis }[] = [
  { face: '+x', s: 'z', t: 'y' },
  { face: '-x', s: 'z', t: 'y' },
  { face: '+y', s: 'x', t: 'z' },
  { face: '-y', s: 'x', t: 'z' },
  { face: '+z', s: 'x', t: 'y' },
  { face: '-z', s: 'x', t: 'y' },
];

/**
 * Texture coordinates for a box part's four corners per face, in `BoxGeometry` order: each face's 0…1 corner
 * coordinates scaled to the part's size in mm and mapped by `faceMapping`. 24 pairs.
 */
export function boxUvs(p: Panel, img: MaterialImage): number[] {
  const out: number[] = [];
  for (const f of BOX_FACES) {
    const m = faceMapping(p, img, f.s, f.t);
    const S = sizeOn(p.box, f.s),
      T = sizeOn(p.box, f.t);
    // BoxGeometry writes each face's corners as (0,1) (1,1) (0,0) (1,0).
    for (const [a, b] of [
      [0, 1],
      [1, 1],
      [0, 0],
      [1, 0],
    ]) {
      const sm = a * S,
        tm = b * T;
      out.push(sm * m.u[0] + tm * m.v[0], sm * m.u[1] + tm * m.v[1]);
    }
  }
  return out;
}

/** Texture coordinates for points given in mm along `s` and `t` (pairs), e.g. a profiled board's outline. */
export function planeUvs(
  p: Panel,
  img: MaterialImage,
  s: Axis,
  t: Axis,
  pointsMm: number[],
): number[] {
  const m = faceMapping(p, img, s, t);
  const out: number[] = [];
  for (let i = 0; i + 1 < pointsMm.length; i += 2) {
    const sm = pointsMm[i],
      tm = pointsMm[i + 1];
    out.push(sm * m.u[0] + tm * m.v[0], sm * m.u[1] + tm * m.v[1]);
  }
  return out;
}

/**
 * A picture carried inside an exported design or project file (ADR-048, user answer 2026-10-24): the stored bytes
 * as base64, so the file opens with its pictures on another device.
 */
export interface PictureFile {
  id: string;
  name: string;
  type: string;
  width: number;
  height: number;
  data: string;
}

export function pictureFileProblems(x: unknown): string[] {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return [t('picture must be an object')];
  const p = x as Record<string, unknown>;
  const errs: string[] = [];
  if (typeof p.id !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(p.id))
    errs.push(t('picture id missing'));
  if (typeof p.name !== 'string' || p.name.length > 500) errs.push(t('picture name missing'));
  if (typeof p.type !== 'string' || !(IMAGE_TYPES as readonly string[]).includes(p.type))
    errs.push(t('picture type must be PNG, JPEG or WebP'));
  for (const k of ['width', 'height'])
    if (!(
      Number.isSafeInteger(p[k]) &&
      (p[k] as number) >= 1 &&
      (p[k] as number) <= MAX_TEXTURE_PX
    ))
      errs.push(t('picture {k} must be 1 to {max} px', { k, max: MAX_TEXTURE_PX }));
  if (
    typeof p.data !== 'string' ||
    !p.data ||
    p.data.length > MAX_IMAGE_BYTES * 2 ||
    !/^[A-Za-z0-9+/]+=*$/.test(p.data)
  )
    errs.push(t('picture data must be base64'));
  return errs;
}

/** A view of the bytes, never a copy. */
const asBytes = (b: ArrayBuffer | Uint8Array): Uint8Array =>
  'byteOffset' in b ? b : new Uint8Array(b);

/** The picture type the bytes start with (PNG, JPEG or WebP signature), or undefined (G-565). Never throws. */
export function sniffPictureType(bytes: ArrayBuffer | Uint8Array): ImageType | undefined {
  const u = asBytes(bytes).subarray(0, 12);
  const at = (sig: number[], from = 0) => sig.every((b, i) => u[from + i] === b);
  if (at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (at([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (at([0x52, 0x49, 0x46, 0x46]) && at([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return undefined;
}

/** Most pixels a picture may have before it is decoded (four bytes each in memory). An app limit, not a spec. */
export const MAX_IMAGE_PIXELS = 100_000_000;

/** Pixel size written in a PNG, JPEG or WebP header, or undefined when it cannot be read. Never throws. */
export function pictureHeaderSize(
  bytes: ArrayBuffer | Uint8Array,
): { w: number; h: number } | undefined {
  const type = sniffPictureType(bytes);
  const u = asBytes(bytes);
  const be = (at: number, n: number) => u.slice(at, at + n).reduce((a, b) => a * 256 + b, 0);
  const le = (at: number, n: number) => u.slice(at, at + n).reduceRight((a, b) => a * 256 + b, 0);
  if (type === 'image/png') return u.length >= 24 ? { w: be(16, 4), h: be(20, 4) } : undefined;
  if (type === 'image/webp') {
    if (u.length < 30) return undefined;
    const chunk = String.fromCharCode(...u.slice(12, 16));
    if (chunk === 'VP8X') return { w: le(24, 3) + 1, h: le(27, 3) + 1 };
    if (chunk === 'VP8 ') return { w: le(26, 2) & 0x3fff, h: le(28, 2) & 0x3fff };
    if (chunk !== 'VP8L') return undefined;
    const bits = le(21, 4);
    return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (type !== 'image/jpeg') return undefined;
  // JPEG: walk the segments to the first start-of-frame.
  let at = 2;
  while (at + 9 <= u.length) {
    if (u[at] !== 0xff) return undefined;
    const marker = u[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { w: be(at + 7, 2), h: be(at + 5, 2) };
    else at += 2 + be(at + 2, 2);
  }
  return undefined;
}

/**
 * Problems of a stored picture row read from a backup (G-542): the shape the images table keeps, with bytes that are
 * the declared picture type. Empty = usable. Never throws.
 */
export function imageRowProblems(x: unknown): string[] {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return [t('picture must be an object')];
  const r = x as Record<string, unknown>;
  const errs = pictureFileProblems({ ...r, data: 'AAAA' });
  if (typeof r.createdAt !== 'string') errs.push(t('picture date missing'));
  if (
    !(r.bytes instanceof ArrayBuffer) ||
    r.bytes.byteLength === 0 ||
    r.bytes.byteLength > MAX_IMAGE_BYTES
  )
    errs.push(t('picture bytes missing'));
  else if (sniffPictureType(r.bytes) !== r.type)
    errs.push(t('picture bytes do not match its type'));
  return errs;
}

export function bytesToBase64(bytes: ArrayBuffer): string {
  const u = new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64ToBytes(b64: string): ArrayBuffer {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

/** Picture ids the materials of these designs (or wall backgrounds, ADR-145) refer to. */
export const imageIdsOf = (designs: { materials: { image?: { id: string } }[] }[]): Set<string> =>
  new Set(designs.flatMap((d) => d.materials.flatMap((m) => (m.image ? [m.image.id] : []))));
