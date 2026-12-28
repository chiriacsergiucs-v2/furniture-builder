import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { decodeCode, encodeCode } from '@furniture-builder/core/shareCode';
import { buildModel } from '@furniture-builder/core/build';
import { codec, designCode, readCode } from '../apps/mobile/src/codes';
import { sheetInput, unplacedOf } from '../apps/mobile/src/sheetLayouts';
import { nest } from '@furniture-builder/core/nesting';

const piece = () => templates.find((x) => x.id === 'sideboard')!.create();

describe('design codes on the phone (ADR-326)', () => {
  it('reads a web code and writes one the web reads', async () => {
    const d = piece();
    const fromWeb = await readCode(await encodeCode(d));
    expect(fromWeb).toMatchObject({ ok: true, design: { product: d.product } });
    const fromPhone = await decodeCode(await designCode(d));
    expect(fromPhone).toMatchObject({ ok: true });
  });

  it('gives a new id and refuses a project or rubbish', async () => {
    const d = piece();
    const read = await readCode(await designCode(d));
    expect(read.ok && read.kind === 'design' && read.design.id).not.toBe(d.id);
    expect((await readCode(await encodeCode({ items: [] }))).ok).toBe(false);
    expect((await readCode('not a code')).ok).toBe(false);
  });

  it('refuses a code that unpacks past the limit', async () => {
    const packed = await codec.deflate(new Uint8Array(10_000));
    await expect(codec.inflate(packed, 100)).rejects.toThrow();
  });
});

describe('sheet layouts on the phone (ADR-326)', () => {
  it('lays out every part of the piece', () => {
    const d = piece();
    const { jobs } = sheetInput(d, buildModel(d));
    expect(jobs.length).toBeGreaterThan(0);
    for (const job of jobs) expect(unplacedOf(nest(job))).toEqual([]);
  });
});
