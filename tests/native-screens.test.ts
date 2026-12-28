// ADR-326: the phone app's screen-free modules behind the More tab.
import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import { openWizard, numberAnswer, setAnswer } from '../apps/mobile/src/wizardState';
import { addPiece, copyPiece, createProject, removePiece } from '../apps/mobile/src/projectEdit';
import { itemsOf, nudge } from '../apps/mobile/src/projectView';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { fileName, outputData } from '../apps/mobile/src/outputData';
import { partsCsv } from '../apps/mobile/src/partsCsv';
import { printSheetHtml } from '../apps/mobile/src/printSheet';
import { previewGlb, readGltf, writeGlb } from '../apps/mobile/src/glbEdit';
import { patchCabinet, setKerf, whole } from '../apps/mobile/src/pieceSettings';

const piece = () => templates.find((x) => x.id === 'sideboard')!.create();
const ok = <T extends { ok: boolean }>(r: T) => {
  expect(r.ok).toBe(true);
  return r as Extract<T, { ok: true }>;
};

describe('projects on the phone', () => {
  it('adds, copies and removes pieces', () => {
    const one = ok(addPiece(createProject(' Home '), piece())).project;
    expect(one.name).toBe('Home');
    const two = ok(copyPiece(one, one.items[0]!.id)).project;
    expect(two.items).toHaveLength(2);
    expect(ok(removePiece(two, two.items[0]!.id)).project.items).toHaveLength(1);
  });

  it('moves a piece in the 3D view', () => {
    const p = ok(addPiece(createProject('A'), piece())).project;
    const [item] = itemsOf(p, buildProjectModel(p));
    const moved = nudge(p, item!, 100, 0, 100).project;
    expect(JSON.stringify(moved.items)).not.toBe(JSON.stringify(p.items));
  });
});

describe('the wizard', () => {
  it('takes answers', () => {
    const start = openWizard([], null);
    expect(setAnswer(start, 'width', numberAnswer('900')).answers.width).toBe(900);
  });
});

describe('print and parts CSV', () => {
  it('lists the piece and escapes its name in the printed sheet', () => {
    const d = { ...piece(), name: '<img src=x>' };
    const data = outputData({ kind: 'piece', design: d });
    const csv = partsCsv(data);
    expect(csv!.text.split('\n').length).toBeGreaterThan(2);
    const html = printSheetHtml(data, [], []);
    expect(html).not.toContain('<img src=x>');
    expect(fileName('a/b\\c')).not.toMatch(/[/\\]/);
  });
});

describe('the mesh editor file', () => {
  it('writes a .glb it can read back, without pictures for the preview', () => {
    const json = { asset: { version: '2.0' }, images: [{ uri: 'http://x/y.png' }], nodes: [] };
    const bytes = writeGlb({ json, bin: new Uint8Array() } as never);
    const back = readGltf(bytes);
    expect(readGltf(previewGlb(back)).json).not.toHaveProperty('images');
  });

  it('refuses buffers that repeat the data and nodes that are not a list', () => {
    const file = (json: object) => writeGlb({ json, bin: new Uint8Array(4) } as never);
    const nodes = { scenes: [{ nodes: [0] }], nodes: [{ children: 1 }] };
    expect(() => readGltf(file(nodes))).toThrow();
    const two = new TextEncoder().encode(
      JSON.stringify({ buffers: [{ byteLength: 4 }, { byteLength: 4 }] }),
    );
    expect(() => readGltf(two)).toThrow();
  });

  it('refuses bytes that are not a model', () => {
    expect(() => readGltf(new Uint8Array([1, 2, 3]))).toThrow();
  });
});

describe('piece settings', () => {
  it('reads whole numbers only', () => {
    expect(whole('12')).toBe(12);
    expect(whole('1.5')).toBeNaN();
  });

  it('refuses a bad saw cut and keeps a good cabinet patch', () => {
    expect(setKerf(piece(), 'x').ok).toBe(false);
    expect(patchCabinet(piece(), {}).ok).toBe(true);
  });
});
