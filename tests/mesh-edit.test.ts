import { describe, expect, it } from 'vitest';
import {
  applyEdit,
  leftOut,
  panelBox,
  parseColour,
  tryEdit,
  isNeutral,
  NEUTRAL_EDIT,
  parseEdit,
  type EditField,
  type MeshEdit,
} from '@furniture-builder/core/meshEdit';

const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const edit = (p: Partial<MeshEdit>): MeshEdit => ({ ...NEUTRAL_EDIT, ...p });
const close = (a: number[], b: number[]) => {
  expect(a).toHaveLength(16);
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 9));
};
/** Column-major 4x4 product a·b (a tiny local helper, no three). */
const mul = (a: number[], b: number[]) =>
  Array.from({ length: 16 }, (_, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + row]! * b[col * 4 + k]!;
    return s;
  });
const rotY = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), 0, -Math.sin(r), 0, 0, 1, 0, 0, Math.sin(r), 0, Math.cos(r), 0, 0, 0, 0, 1];
};
const trans = (x: number, y: number, z: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const diag = (x: number, y: number, z: number) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];

describe('applyEdit', () => {
  it('a neutral edit leaves the matrix unchanged', () => {
    const m = mul(trans(1, 2, 3), rotY(30));
    close(applyEdit(m, NEUTRAL_EDIT), m);
    expect(isNeutral(NEUTRAL_EDIT)).toBe(true);
    expect(isNeutral(edit({ turnDeg: 1 }))).toBe(false);
  });

  it('moves 500 mm along x as 0.5 m in the parent frame, even when the node is rotated', () => {
    const m = rotY(90);
    const r = applyEdit(m, edit({ move: [500, 0, 0] }));
    close(r, [...m.slice(0, 12), 0.5, 0, 0, 1]);
  });

  it('turn 90 maps +x to -z (positive angle counter-clockwise seen from +y, three rotation.y)', () => {
    const r = applyEdit(I, edit({ turnDeg: 90 }));
    expect(r.slice(0, 3)).toEqual([0, 0, -1]); // +x axis column
    expect(r.slice(8, 11)).toEqual([1, 0, 0]); // +z axis column goes to +x
    expect(r.slice(4, 7)).toEqual([0, 1, 0]);
  });

  it('scales per axis and uniformly along the node own axes', () => {
    close(applyEdit(I, edit({ scale: [2, 3, 4] })), diag(2, 3, 4));
    close(applyEdit(I, edit({ scale: [2, 2, 2] })), diag(2, 2, 2));
    const m = mul(trans(1, 0, 0), rotY(90));
    close(applyEdit(m, edit({ scale: [2, 1, 1] })), mul(m, diag(2, 1, 1)));
  });

  it('composes T(move, parent) · local · R(turn, own) · S(scale, own) on a translated, 30 degree node (unscaled)', () => {
    const local = mul(trans(1, 2, 3), rotY(30));
    const e = edit({ move: [500, -250, 100], turnDeg: 45, scale: [2, 1, 0.5] });
    const expected = mul(mul(mul(trans(0.5, -0.25, 0.1), local), rotY(45)), diag(2, 1, 0.5));
    close(applyEdit(local, e), expected);
    // the node's own origin only moves by the parent-frame offset; turn and scale leave it in place
    const r = applyEdit(local, e);
    expect(r.slice(12, 15)).toEqual([1.5, 1.75, 3.1]);
  });

  it('a node with non-uniform scale then a turn stays a scale and a rotation: no shear', () => {
    const r = applyEdit(diag(2, 1, 1), edit({ turnDeg: 45 }));
    const col = (o: number) => r.slice(o, o + 3);
    expect(Math.hypot(...col(0))).toBeCloseTo(2, 12);
    expect(Math.hypot(...col(4))).toBeCloseTo(1, 12);
    expect(Math.hypot(...col(8))).toBeCloseTo(1, 12);
    const n0 = col(0).map((v) => v / 2);
    close([...n0, 0, ...col(4), 0, ...col(8), 0, 0, 0, 0, 1], rotY(45));
    // scaling a scaled node multiplies the scale, along its own axes
    close(applyEdit(diag(2, 1, 1), edit({ scale: [3, 1, 1] })), diag(6, 1, 1));
    // and a mirrored node stays mirrored
    close(applyEdit(diag(-2, 1, 1), edit({ scale: [3, 1, 1] })), diag(-6, 1, 1));
  });

  it('a singular or sheared matrix is a problem and comes back unchanged', () => {
    const singular = diag(0, 1, 1);
    const a = tryEdit(singular, edit({ move: [1, 0, 0] }));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.problem.length).toBeGreaterThan(0);
    expect(applyEdit(singular, edit({ move: [1, 0, 0] }))).toEqual(singular);
    const shear = [1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    expect(tryEdit(shear, edit({ turnDeg: 90 })).ok).toBe(false);
    expect(applyEdit(shear, edit({ turnDeg: 90 }))).toEqual(shear);
    const nan = I.slice();
    nan[0] = NaN;
    expect(tryEdit(nan, NEUTRAL_EDIT).ok).toBe(false);
    expect(tryEdit(I, NEUTRAL_EDIT).ok).toBe(true);
  });

  it('a bad matrix comes back as an unchanged copy and never throws', () => {
    const short = [1, 2, 3];
    const out = applyEdit(short, edit({ turnDeg: 90 }));
    expect(out).toEqual(short);
    expect(out).not.toBe(short);
    const nan = I.slice();
    nan[5] = NaN;
    expect(applyEdit(nan, edit({ move: [1, 0, 0] }))).toEqual(nan);
    expect(() => applyEdit(null as unknown as number[], NEUTRAL_EDIT)).not.toThrow();
    expect(applyEdit(I, edit({ scale: [NaN, 1, 1] }))).toEqual(I);
  });
});

const input = (
  p: { move?: [string, string, string]; turn?: string; scale?: [string, string, string] } = {},
) => ({
  move: p.move ?? (['', '', ''] as [string, string, string]),
  turn: p.turn ?? '',
  scale: p.scale ?? (['', '', ''] as [string, string, string]),
});
const problems = (r: ReturnType<typeof parseEdit>) => (r.ok ? [] : r.problems);

describe('parseEdit', () => {
  it('empty fields are the neutral edit', () => {
    expect(parseEdit(input())).toEqual({ ok: true, edit: NEUTRAL_EDIT });
  });

  it('trims and reads whole numbers', () => {
    const r = parseEdit(input({ move: [' 12 ', '-5', '+7'], turn: ' -90 ' }));
    expect(r).toEqual({ ok: true, edit: { move: [12, -5, 7], turnDeg: -90, scale: [1, 1, 1] } });
  });

  it('a decimal move or turn is a problem on that field, not rounded', () => {
    expect(problems(parseEdit(input({ move: ['', '1.5', ''] })))).toMatchObject([
      { field: 'moveY' },
    ]);
    expect(problems(parseEdit(input({ turn: '10.5' })))).toMatchObject([{ field: 'turn' }]);
  });

  it('text, zero, negative and over-limit scale are problems', () => {
    for (const bad of ['abc', '0', '-2', '1e9', '0.0001', 'NaN', 'Infinity', '1,2,3']) {
      const p = problems(parseEdit(input({ scale: ['', bad, ''] })));
      expect(p, bad).toHaveLength(1);
      expect(p[0]!.field).toBe('scaleY');
      expect(p[0]!.text.length).toBeGreaterThan(0);
    }
  });

  it('a comma or a dot decimal reads for scale', () => {
    expect(parseEdit(input({ scale: ['0,5', '0.25', '2'] }))).toEqual({
      ok: true,
      edit: { move: [0, 0, 0], turnDeg: 0, scale: [0.5, 0.25, 2] },
    });
  });

  it('a move beyond the limit is a problem', () => {
    expect(problems(parseEdit(input({ move: ['1000001', '', ''] })))).toMatchObject([
      { field: 'moveX' },
    ]);
    expect(parseEdit(input({ move: ['1000000', '', ''] })).ok).toBe(true);
  });

  it('returns every problem at once', () => {
    const p = problems(
      parseEdit(input({ move: ['a', '1.5', ''], turn: 'x', scale: ['0', '', 'q'] })),
    );
    const fields: EditField[] = ['moveX', 'moveY', 'turn', 'scaleX', 'scaleZ'];
    expect(p.map((x) => x.field)).toEqual(fields);
  });

  it('never throws on non-string or null input', () => {
    const weird = { move: [1, null, {}], turn: 5, scale: [undefined, NaN, []] };
    const r = parseEdit(weird as unknown as Parameters<typeof parseEdit>[0]);
    expect(r.ok).toBe(false);
    expect(problems(r).map((x) => x.field)).toEqual(['moveX', 'moveZ', 'turn', 'scaleY', 'scaleZ']);
    expect(() => parseEdit(null as unknown as Parameters<typeof parseEdit>[0])).not.toThrow();
    expect(() => parseEdit(undefined as unknown as Parameters<typeof parseEdit>[0])).not.toThrow();
    expect(() =>
      parseEdit({ move: 'x', turn: {}, scale: 3 } as unknown as Parameters<typeof parseEdit>[0]),
    ).not.toThrow();
  });
});

describe('leftOut (G-633)', () => {
  // 0 Cabinet { 1 Door, 2 unnamed { 3 Knob } }, 4 Shelf
  const parents = [null, 0, 0, 2, null];

  it('nothing deleted or hidden leaves nothing out', () => {
    expect(leftOut(parents, [], [])).toEqual({ deleted: [], hidden: [] });
  });

  it('a deleted node takes its whole subtree; a hidden one too, unless deleted', () => {
    expect(leftOut(parents, [2], [])).toEqual({ deleted: [2, 3], hidden: [] });
    expect(leftOut(parents, [], [0])).toEqual({ deleted: [], hidden: [0, 1, 2, 3] });
    expect(leftOut(parents, [2], [0])).toEqual({ deleted: [2, 3], hidden: [0, 1] });
    expect(leftOut(parents, new Set([4]), new Set([3]))).toEqual({ deleted: [4], hidden: [3] });
  });

  it('a bad parent id or a loop ends the walk and never throws', () => {
    expect(leftOut([1, 0, 99, -1], [0], [])).toEqual({ deleted: [0, 1], hidden: [] });
    expect(leftOut(null as unknown as number[], [], [])).toEqual({ deleted: [], hidden: [] });
    expect(leftOut(parents, null as unknown as number[], [])).toEqual({
      deleted: [],
      hidden: [],
    });
  });
});

describe('parseColour (G-633)', () => {
  it('reads #rrggbb and #rgb, with or without #, as lower-case #rrggbb', () => {
    expect(parseColour('#C8A27A')).toEqual({ ok: true, hex: '#c8a27a' });
    expect(parseColour(' c8a27a ')).toEqual({ ok: true, hex: '#c8a27a' });
    expect(parseColour('#F0a')).toEqual({ ok: true, hex: '#ff00aa' });
  });

  it('anything else is a problem, never a guessed colour', () => {
    for (const bad of ['', 'red', '#12345', '#1234567', '#ggg', 'rgb(1,2,3)', null, 7, {}]) {
      const r = parseColour(bad);
      expect(r.ok, String(bad)).toBe(false);
      if (!r.ok)
        expect(r.problem).toBe('A colour must be written as #rrggbb, for example #c8a27a.');
    }
  });
});

describe('panelBox (G-633)', () => {
  it('gives the size and centre of the bounds; a flat mesh gives zero thickness', () => {
    expect(panelBox([0, 0, 0], [0.6, 0.018, 0.4])).toEqual({
      ok: true,
      size: [0.6, 0.018, 0.4],
      centre: [0.3, 0.009, 0.2],
    });
    expect(panelBox([-1, 0, 2], [1, 2, 2])).toEqual({
      ok: true,
      size: [2, 2, 0],
      centre: [0, 1, 2],
    });
  });
  it('refuses an empty, inverted, point or unreadable box with a problem and never throws', () => {
    const problem = { ok: false, problem: 'This mesh has no size to replace with a panel.' };
    expect(panelBox([Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity])).toEqual(
      problem,
    );
    expect(panelBox([1, 0, 0], [0, 1, 1])).toEqual(problem);
    expect(panelBox([1, 1, 1], [1, 1, 1])).toEqual(problem);
    expect(panelBox([0, 0], [1, 1])).toEqual(problem);
    expect(panelBox([0, NaN, 0], [1, 1, 1])).toEqual(problem);
    expect(panelBox(null as unknown as number[], [1, 1, 1])).toEqual(problem);
  });
});
