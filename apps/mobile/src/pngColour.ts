// The colour of a one-pixel PNG, used as a board picture's average colour. Pure.
import { unzlibSync } from 'fflate';

const hex = (n: number) => n.toString(16).padStart(2, '0');

/** `#rrggbb` of the first pixel of an 8-bit RGB or RGBA PNG; undefined for anything else. */
export function averageColour(png: Uint8Array): string | undefined {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const data: number[] = [];
  let depth = 0;
  let type = 0;
  for (let at = 8; at + 8 <= png.length;) {
    const length = view.getUint32(at);
    const name = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (name === 'IHDR') {
      depth = png[at + 16]!;
      type = png[at + 17]!;
    }
    if (name === 'IDAT') data.push(...png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  // Every PNG row filter leaves the first pixel of the first row as it is.
  if (depth !== 8 || (type !== 2 && type !== 6) || !data.length) return undefined;
  const [, r, g, b] = unzlibSync(Uint8Array.from(data));
  return b === undefined ? undefined : `#${hex(r!)}${hex(g!)}${hex(b)}`;
}
