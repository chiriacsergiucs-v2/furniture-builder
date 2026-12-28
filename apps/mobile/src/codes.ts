// ADR-326: design codes (ADR-124) on the phone. The format is the web app's own (`shareCode.ts`); Hermes has no
// CompressionStream, so raw deflate comes from fflate. Pure: nothing is stored here.
import {
  CodeTooLarge,
  decodeCode,
  encodeCode,
  type Codec,
} from '@furniture-builder/core/shareCode';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { Design } from '@furniture-builder/core/types';
import { deflateSync, Inflate } from 'fflate';
import { readDocument, type Held, type Imported } from './importDoc';

/** How much packed data is unpacked at a time, so the limit is checked before a small code fills the memory. */
const STEP = 1024;

export const codec: Codec = {
  deflate: async (bytes) => deflateSync(bytes),
  inflate: async (bytes, limit) => {
    const parts: Uint8Array[] = [];
    let size = 0;
    const stream = new Inflate((part) => {
      size += part.length;
      if (size > limit) throw new CodeTooLarge();
      parts.push(part);
    });
    for (let at = 0; at < bytes.length; at += STEP)
      stream.push(bytes.subarray(at, at + STEP), at + STEP >= bytes.length);
    const out = new Uint8Array(size);
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  },
};

export const designCode = (doc: Design | Project): Promise<string> => encodeCode(doc, codec);

/** The piece or project in a pasted code or link, validated, as a new copy (ADR-011); else why it was not opened. */
export async function readCode(text: string, held?: Held, now = new Date()): Promise<Imported> {
  const decoded = await decodeCode(text, codec);
  if (!decoded.ok) return decoded;
  const read = readDocument(decoded.doc, held, undefined, now);
  return read;
}
