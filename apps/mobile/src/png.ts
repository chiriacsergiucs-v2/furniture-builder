// ADR-326: a PNG written from pixels and the average colour of a small one, for pictures drawn or prepared on the
// phone, which has no canvas. No expo or react-native here.
import { crc32 } from '@furniture-builder/core/zip';
import { unzlibSync, zlibSync } from 'fflate';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** An RGBA picture as a PNG. `bottomUp`: the first row of `rgba` is the bottom one, as a graphics card gives it. */
export function encodePng(rgba: Uint8Array, width: number, height: number, bottomUp: boolean) {
  const line = width * 4;
  const raw = new Uint8Array((line + 1) * height);
  for (let y = 0; y < height; y++) {
    const from = (bottomUp ? height - 1 - y : y) * line;
    raw.set(rgba.subarray(from, from + line), y * (line + 1) + 1);
  }
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  // 8 bits, red green blue alpha.
  head.set([8, 6, 0, 0, 0], 8);
  const parts = [
    new Uint8Array(SIGNATURE),
    chunk('IHDR', head),
    chunk('IDAT', zlibSync(raw, { level: 1 })),
    chunk('IEND', new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

/** The mean colour of an 8-bit RGB or RGBA PNG as `#rrggbb`, or undefined for any other. Never throws. */
export function averageOfPng(bytes: Uint8Array): string | undefined {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let width = 0;
    let channels = 0;
    const data: number[] = [];
    for (let at = 8; at + 8 <= bytes.length;) {
      const size = view.getUint32(at);
      const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
      const body = bytes.subarray(at + 8, at + 8 + size);
      if (type === 'IHDR') {
        width = view.getUint32(at + 8);
        channels = body[8] === 8 ? (body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0) : 0;
      } else if (type === 'IDAT') for (const b of body) data.push(b);
      at += 12 + size;
    }
    if (!width || !channels) return undefined;
    const raw = unzlibSync(new Uint8Array(data));
    const line = width * channels;
    let before = new Uint8Array(line);
    const sum = [0, 0, 0];
    let n = 0;
    for (let at = 0; at + line < raw.length; at += line + 1) {
      const filter = raw[at]!;
      const now = new Uint8Array(line);
      for (let i = 0; i < line; i++) {
        const a = i < channels ? 0 : now[i - channels]!;
        const b = before[i]!;
        const c = i < channels ? 0 : before[i - channels]!;
        const p = a + b - c;
        const paeth =
          Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
            ? a
            : Math.abs(p - b) <= Math.abs(p - c)
              ? b
              : c;
        const add = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
        now[i] = (raw[at + 1 + i]! + add) & 0xff;
      }
      for (let i = 0; i < line; i += channels) {
        for (let k = 0; k < 3; k++) sum[k]! += now[i + k]!;
        n++;
      }
      before = now;
    }
    return n
      ? `#${sum
          .map((v) =>
            Math.round(v / n)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')}`
      : undefined;
  } catch {
    return undefined;
  }
}
