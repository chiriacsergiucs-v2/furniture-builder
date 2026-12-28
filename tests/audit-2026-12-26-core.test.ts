import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { CutRow } from '@furniture-builder/core/cutlist';
import { templates } from '@furniture-builder/core/design';
import { checkGltf } from '@furniture-builder/core/model3d';
import { parsePricesCsv, pricesCsv, type PriceEntry } from '@furniture-builder/core/prices';
import {
  buildProjectModel,
  makeItem,
  newProject,
  planRuns,
  projectCutlist,
  suggestRunParts,
  type Project,
} from '@furniture-builder/core/project';
import { projectEstimate } from '@furniture-builder/core/projectEstimate';
import { regencySolidLeftOut, regencyUncarried } from '@furniture-builder/core/regencyOrder';
import { runPartKey } from '@furniture-builder/core/shopping';
import { bytesToBase64 } from '@furniture-builder/core/surface';
import { takeModels } from '../src/persist/models';
import { db } from '../src/persist/db';
import { withCab } from './helpers/cabinet';

// Audit 2026-12-26 (docs/research/2026-12-26-fc4-audit.md), core fixes.

const template = (id: string) => templates.find((x) => x.id === id)!.create();

/** Three base units side by side along a side wall, all turned `turn` degrees. */
function sideRun(turn: 90 | 270): Project {
  let p = newProject('Side run');
  for (let i = 0; i < 3; i++)
    p = {
      ...p,
      items: [...p.items, makeItem(p, withCab(template('base-door'), { bottom: 'under' }))],
    };
  return {
    ...p,
    items: p.items.map((it, i) => ({
      ...it,
      rotationY: turn,
      position: { x: 0, y: 0, z: i * 600 },
    })),
  };
}
const stale = (p: Project) =>
  buildProjectModel(p).diagnostics.filter((d) => d.code === 'run-part-stale');

describe.each([90, 270] as const)('A-CORE-1: side-wall run plinth at %i degrees', (turn) => {
  it('is not stale as suggested, and is once a piece is moved', () => {
    const p0 = sideRun(turn);
    const { parts } = planRuns(p0, { sides: true });
    const plinth = parts.find((r) => r.kind === 'plinth')!;
    expect(plinth.grainAxis).toBe('z');
    expect(plinth.from).toHaveLength(3);
    const p = { ...p0, runParts: parts, runSettings: { auto: false, scribe: 0 } };
    expect(stale(p)).toEqual([]);
    const moved = {
      ...p,
      items: p.items.map((it, i) =>
        i === 2 ? { ...it, position: { ...it.position, z: it.position.z + 100 } } : it,
      ),
    };
    expect(stale(moved).map((d) => d.severity)).toContain('error');
  });
});

describe('A-CORE-4: solid stock and a sheet board of one name', () => {
  const two = (solid: boolean): Project => {
    let p = newProject('Stock');
    for (let i = 0; i < 2; i++)
      p = { ...p, items: [...p.items, makeItem(p, template('base-door'))] };
    const second = p.items[1].design;
    if (solid && second.product.kind === 'cabinet') {
      const body = second.product.params.bodyMaterialId;
      p.items[1] = {
        ...p.items[1],
        design: {
          ...second,
          materials: second.materials.map((m) => (m.id === body ? { ...m, stock: 'solid' } : m)),
        },
      };
    }
    return p;
  };
  const conflicts = (p: Project) =>
    buildProjectModel(p).diagnostics.filter((d) => d.code === 'material-stock-conflict');

  it('gives separate cut-list rows and the material-stock-conflict warning', () => {
    expect(conflicts(two(false))).toEqual([]);
    const p = two(true);
    expect(conflicts(p).map((d) => d.severity)).toEqual(['warning']);
    const rows = projectCutlist(p);
    const solid = rows.filter((r) => r.solid);
    expect(solid.length).toBeGreaterThan(0);
    for (const s of solid) {
      const sheet = rows.filter(
        (r) =>
          !r.solid && r.materialId === s.materialId && r.length === s.length && r.width === s.width,
      );
      // The same part of the sheet piece keeps its own row.
      expect(sheet.length).toBeGreaterThan(0);
    }
  });
});

describe('A-CORE-5: run parts bought as their product', () => {
  it('take no sheet in the project estimate', () => {
    let p = newProject('Estimate');
    for (let i = 0; i < 3; i++)
      p = {
        ...p,
        items: [...p.items, makeItem(p, withCab(template('base-door'), { bottom: 'under' }))],
      };
    // The run plinth gets a board of its own, so its sheet line shows whether it is counted.
    const runParts = suggestRunParts(p).map((r) =>
      r.kind === 'plinth' ? { ...r, material: { ...r.material, name: 'Plinth board only' } } : r,
    );
    const plinth = runParts.find((r) => r.kind === 'plinth')!;
    p = { ...p, runParts, runSettings: { auto: false, scribe: 0 } };
    const sheetsOfPlinthBoard = (q: Project) =>
      projectEstimate(q, buildProjectModel(q), [], () => ({
        amount: 1000,
        unit: 'piece',
        seller: 'S',
        date: '2026-12-26',
      }))
        .lines.filter(
          (l) => `${l.label} ${l.detail}`.includes('Plinth board only') && l.section === 'boards',
        )
        .reduce((n, l) => n + (l.sheets ?? 0), 0);
    expect(sheetsOfPlinthBoard(p)).toBe(1);
    const bought: Project = {
      ...p,
      runProducts: { [runPartKey(plinth)]: { seller: 's', id: 'x', name: 'Plinth', per: 1 } },
    };
    expect(sheetsOfPlinthBoard(bought)).toBe(0);
  });
});

describe('A-CORE-7: price list separator', () => {
  const list: PriceEntry[] = [
    { id: 'board:PAL 18', unit: 'sheet', amount: 45050 },
    { id: 'hw:Hinge', unit: 'piece', amount: 325 },
  ];
  const semi = pricesCsv(list);

  it("imports a ';' file as before and the same file saved with commas", () => {
    const want = parsePricesCsv(semi);
    expect(want.problems).toEqual([]);
    expect(want.prices).toEqual(list);
    const comma = parsePricesCsv(semi.replaceAll(';', ','));
    expect(comma.problems).toEqual([]);
    expect(comma.prices).toEqual(list);
  });
});

/** The first 24 bytes of a PNG: signature and IHDR size. */
function png(w: number, h: number): Uint8Array {
  const u = new Uint8Array(24);
  u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(u.buffer).setUint32(16, w);
  new DataView(u.buffer).setUint32(20, h);
  return u;
}
const buffer = (u: Uint8Array) => u.slice().buffer;
const gltf = (extra: object) =>
  new TextEncoder().encode(
    JSON.stringify({
      asset: { version: '2.0' },
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ count: 3 }],
      ...extra,
    }),
  );
const uri = (u: Uint8Array) => `data:image/png;base64,${bytesToBase64(buffer(u))}`;

/** A GLB whose picture sits in the binary chunk. */
function glb(picture: Uint8Array): Uint8Array {
  const json = gltf({
    buffers: [{ byteLength: picture.length }],
    bufferViews: [{ buffer: 0, byteLength: picture.length }],
    images: [{ bufferView: 0, mimeType: 'image/png' }],
  });
  const pad = (n: number) => Math.ceil(n / 4) * 4;
  const j = pad(json.length);
  const out = new Uint8Array(12 + 8 + j + 8 + pad(picture.length));
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, out.length, true);
  v.setUint32(12, j, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + j);
  out.set(json, 20);
  v.setUint32(20 + j, pad(picture.length), true);
  v.setUint32(24 + j, 0x004e4942, true);
  out.set(picture, 28 + j);
  return out;
}

describe('A-SEC-4: pictures inside a glTF', () => {
  it('refuses a picture declaring 20000 x 20000 pixels, in a data URI or a GLB chunk', () => {
    for (const r of [
      checkGltf('huge.gltf', gltf({ images: [{ uri: uri(png(20000, 20000)) }] })),
      checkGltf('huge.glb', glb(png(20000, 20000))),
    ]) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.problem).toMatch(/too many pixels/);
    }
  });

  it('refuses a file listing more pictures than the limit, even of one small range', () => {
    const images = Array.from({ length: 1025 }, () => ({ uri: uri(png(1, 1)) }));
    const r = checkGltf('many.gltf', gltf({ images }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/more data than a model/);
  });

  it('passes a picture of a normal size', () => {
    expect(checkGltf('ok.gltf', gltf({ images: [{ uri: uri(png(512, 512)) }] })).ok).toBe(true);
    expect(checkGltf('ok.glb', glb(png(512, 512))).ok).toBe(true);
  });
});

describe('A-SEC-7: model thumbnail from a file', () => {
  const take = async (name: string, thumb: Uint8Array) => {
    await db.models.clear();
    const { problems } = await takeModels({
      models3d: [
        {
          id: 'old',
          name,
          format: 'gltf',
          data: bytesToBase64(buffer(gltf({}))),
          size: { w: 100, h: 100, d: 100 },
          thumb: bytesToBase64(buffer(thumb)),
        },
      ],
    });
    expect(problems).toEqual([]);
    const rows = await db.models.toArray();
    expect(rows).toHaveLength(1);
    return rows[0];
  };

  it('keeps a PNG and drops anything else, saving the model either way', async () => {
    expect(new Uint8Array((await take('a', png(64, 64))).thumb!)).toEqual(png(64, 64));
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect((await take('b', svg)).thumb).toBeUndefined();
  });
});

describe('A-CORE-2, A-CORE-3: what the Regency order does not carry', () => {
  const row = (over: Partial<CutRow>): CutRow => ({
    materialId: 'm',
    materialName: 'PAL',
    thickness: 18,
    length: 600,
    width: 300,
    quantity: 2,
    edgesL: 0,
    edgesW: 0,
    grain: false,
    drilling: '',
    labels: ['x'],
    panelIds: ['a', 'b'],
    ...over,
  });

  it('counts the sheet rows with drilling or an outline, and the solid parts left out', () => {
    const rows = [
      row({}),
      row({ drilling: '2 holes' }),
      row({ outline: 'L shape' }),
      row({ solid: true, quantity: 3, drilling: '2 holes' }),
      row({ solid: true, quantity: 4 }),
    ];
    expect(regencyUncarried(rows)).toBe(2);
    expect(regencySolidLeftOut(rows)).toBe(7);
    expect(regencyUncarried([row({})])).toBe(0);
    expect(regencySolidLeftOut([row({})])).toBe(0);
  });
});
