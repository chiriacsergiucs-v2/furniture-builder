// ADR-326: design codes (ADR-124) on the phone. The format is the web app's own (`shareCode.ts`); Hermes has no
// CompressionStream, so raw deflate comes from fflate. Pure: nothing is stored here.
import { newId, validateDesign } from '@furniture-builder/core/design';
import { isObj } from '@furniture-builder/core/guards';
import {
  CodeTooLarge,
  decodeCode,
  encodeCode,
  type Codec,
} from '@furniture-builder/core/shareCode';
import { sizeProblem } from '@furniture-builder/core/sizeBudget';
import { repairTwoFaced } from '@furniture-builder/core/twoFaced';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { deflateSync, Inflate } from 'fflate';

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

export const designCode = (design: Design): Promise<string> => encodeCode(design, codec);

type Read = { ok: true; design: Design } | { ok: false; error: string };

/** The piece in a pasted code or link, validated, as a new copy (ADR-011); else why it was not opened. */
export async function readCode(text: string, now = new Date()): Promise<Read> {
  const decoded = await decodeCode(text, codec);
  if (!decoded.ok) return decoded;
  try {
    const doc = repairTwoFaced(decoded.doc);
    const tooLarge = sizeProblem(doc);
    if (tooLarge) return { ok: false, error: tooLarge };
    if (isObj(doc) && ('items' in doc || doc.kind === 'project-template'))
      return {
        ok: false,
        error: t(
          'That code holds a project, not a single piece. This app holds single pieces only.',
        ),
      };
    const errors = validateDesign(doc);
    if (errors.length)
      return {
        ok: false,
        error: t(
          'That file is not a valid design: it is damaged or was made by a newer version of the app. Update the app or save the file again, then import it. Details: {errors}.',
          { errors: errors.slice(0, 3).join('; ') },
        ),
      };
    const design = doc as Design;
    const at = now.toISOString();
    // The library sorts and stores by the dates, so both are text.
    const createdAt = typeof design.createdAt === 'string' ? design.createdAt : at;
    return { ok: true, design: { ...design, id: newId(), createdAt, updatedAt: at } };
  } catch {
    return { ok: false, error: t('That code could not be opened.') };
  }
}
