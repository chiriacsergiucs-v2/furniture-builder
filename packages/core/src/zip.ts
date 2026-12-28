/**
 * A minimal .zip writer (ADR-121): files stored as they are (no compression), so no dependency is needed. Pure; the
 * date is fixed by the caller so the same files give the same bytes.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 as .zip uses it (IEEE 802.3). */
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** DOS time and date fields of a `Date` (2-second steps, years from 1980). */
function dosTime(d: Date): [number, number] {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date =
    ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return [time, date];
}

/** The bytes of a .zip holding `files` uncompressed, names in UTF-8. */
export function zipStore(files: ZipEntry[], when = new Date(1980, 0, 1)): Uint8Array {
  const enc = new TextEncoder();
  const [time, date] = dosTime(when);
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const head = new Uint8Array(30 + name.length);
    const h = new DataView(head.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true); // version needed
    h.setUint16(6, 0x0800, true); // UTF-8 names
    h.setUint16(8, 0, true); // stored
    h.setUint16(10, time, true);
    h.setUint16(12, date, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, f.data.length, true);
    h.setUint32(22, f.data.length, true);
    h.setUint16(26, name.length, true);
    h.setUint16(28, 0, true);
    head.set(name, 30);
    const dir = new Uint8Array(46 + name.length);
    const c = new DataView(dir.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, date, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, f.data.length, true);
    c.setUint32(24, f.data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    dir.set(name, 46);
    local.push(head, f.data);
    central.push(dir);
    offset += head.length + f.data.length;
  }
  const dirSize = central.reduce((s, d) => s + d.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, dirSize, true);
  e.setUint32(16, offset, true);
  const out = new Uint8Array(offset + dirSize + end.length);
  let at = 0;
  for (const part of [...local, ...central, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/**
 * Read a .zip written with stored entries, as `zipStore` writes (ADR-133 restores a backup .zip). Compressed entries
 * are skipped and named in `skipped`; a cut or damaged file gives the entries read so far and says `damaged`. Never
 * throws.
 */
export function unzipStore(bytes: Uint8Array): {
  files: ZipEntry[];
  skipped: string[];
  damaged?: true;
} {
  const files: ZipEntry[] = [];
  const skipped: string[] = [];
  const dec = new TextDecoder();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 0;
  try {
    while (p + 30 <= bytes.length && v.getUint32(p, true) === 0x04034b50) {
      const method = v.getUint16(p + 8, true);
      const size = v.getUint32(p + 18, true);
      const nameLen = v.getUint16(p + 26, true);
      const extra = v.getUint16(p + 28, true);
      const name = dec.decode(bytes.subarray(p + 30, p + 30 + nameLen));
      const start = p + 30 + nameLen + extra;
      if (start + size > bytes.length) break;
      if (method === 0) files.push({ name, data: bytes.slice(start, start + size) });
      else skipped.push(name);
      p = start + size;
    }
  } catch {
    /* damaged: keep what was read */
  }
  // A file that starts as a .zip is whole when the entries lead to the central directory and its end record follows.
  const zip = bytes.length >= 4 && v.getUint32(0, true) === 0x04034b50;
  const whole = p + 4 <= bytes.length && v.getUint32(p, true) === 0x02014b50 && hasEnd(v, p);
  return zip && !whole ? { files, skipped, damaged: true } : { files, skipped };
}

/** An end-of-central-directory record at or after `from`, its comment reaching exactly the end of the file. */
function hasEnd(v: DataView, from: number): boolean {
  for (let p = v.byteLength - 22; p >= from && p >= v.byteLength - 22 - 0xffff; p--)
    if (v.getUint32(p, true) === 0x06054b50 && p + 22 + v.getUint16(p + 20, true) === v.byteLength)
      return true;
  return false;
}
