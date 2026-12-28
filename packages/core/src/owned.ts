/**
 * Parts the user already owns (ADR-271): marked on a cut-list row, kept as `ownedParts` (key → count) on the design and
 * on the project, and taken off the cut list and the sheet layouts only. Pure: nothing here builds geometry.
 */
import type { CutRow } from './cutlist';
import type { Material } from './types';

/** The most parts one key can own. */
const OWNED_MAX = 9999;

/** The longest key a saved mark may have (`validOwned`). */
const KEY_MAX = 300;

/** A 53-bit number from a text (cyrb53), as hex: stands for a drilling note too long for a key. */
function digest(text: string): string {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16);
}

/**
 * The identity of a cut-list row for ownership: size, banded edges, thickness, drilling and board (the board as
 * `materialKey` in project.ts reads it, which core/owned.ts must not import: a cycle). The edge band's name is not part
 * of it, so naming a band later keeps the mark. A drilling note that would make the key too long to save is digested. The board comes last: its name may hold any text.
 */
export function ownedKey(r: CutRow, m: Pick<Material, 'name' | 'thickness' | 'grain' | 'image'>) {
  const board = `${m.name}|${m.thickness}|${m.grain ? 'grain' : 'plain'}${m.image ? `|img:${m.image.id}` : ''}`;
  const key = (drilling: string) =>
    `${r.length}x${r.width}|${r.edgesL}${r.edgesW}|${r.thickness}|${drilling}|${board}`;
  const full = key(r.drilling);
  return full.length > KEY_MAX && r.drilling ? key(`#${digest(r.drilling)}`) : full;
}

/** "720 × 560 mm" for a key: its size, readable without the rows it came from. */
export function ownedSize(key: string): string {
  const [size] = key.split('|');
  return `${size.replace('x', ' × ')} mm`;
}

/** A valid `ownedParts` map: keys of text, whole counts from 1 to `OWNED_MAX`. */
export function validOwned(v: unknown): v is Record<string, number> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.keys(v).length <= 2000 &&
    Object.entries(v).every(
      ([k, n]) =>
        k.length > 0 &&
        k.length <= KEY_MAX &&
        typeof n === 'number' &&
        Number.isInteger(n) &&
        n >= 1 &&
        n <= OWNED_MAX,
    )
  );
}

export interface OwnedSplit {
  /** The rows still to cut: owned parts taken off, rows with none left removed. */
  cut: CutRow[];
  /** The `ownedKey` of each row of `cut`, in the same order. */
  cutKeys: string[];
  /** Rows with owned parts, as they were before: `owned` of them are owned, `quantity` in all. */
  owned: { row: CutRow; key: string; owned: number }[];
  /** Marks that match no part now, or more parts than are needed: the count left over. */
  unmatched: { key: string; count: number }[];
  /** How many parts each key has in the design, owned or not. */
  totals: Record<string, number>;
  /** The marks as saved: key → how many are owned. */
  marks: Record<string, number>;
}

/**
 * `owned` with the marks saved before N599 moved to the current key of their row, for boards whose holes did not move
 * (A24-059). Which boards of an old row were marked is not known, so only the marks that cannot all have been boards
 * with moved holes are carried: a mark of `n` with `moved` moved boards carries `n − moved`. Read only: the result is
 * saved when the user next changes a mark.
 */
function carryOld(
  rows: CutRow[],
  owned: Record<string, number>,
  mats: ReadonlyMap<string, Material>,
): Record<string, number> {
  // Per old key: the boards whose holes moved, and those that kept them by their current key.
  const olds = new Map<string, { moved: number; kept: Map<string, number> }>();
  for (const r of rows) {
    const m = mats.get(r.materialId);
    if (!m) continue;
    const key = ownedKey(r, m);
    for (const o of r.old ?? []) {
      const old = ownedKey({ ...r, drilling: o.drilling }, m);
      if (old === key) continue;
      const g = olds.get(old) ?? { moved: 0, kept: new Map<string, number>() };
      g.moved += o.moved;
      if (o.kept) g.kept.set(key, (g.kept.get(key) ?? 0) + o.kept);
      olds.set(old, g);
    }
  }
  const marks = new Map(Object.entries(owned));
  let carried = false;
  for (const [old, g] of olds) {
    const saved = marks.get(old) ?? 0;
    let free = saved - g.moved;
    let took = 0;
    for (const [key, kept] of g.kept) {
      const n = Math.min(free, kept);
      if (n <= 0) continue;
      marks.set(key, (marks.get(key) ?? 0) + n);
      free -= n;
      took += n;
    }
    if (!took) continue;
    // Only as many stay under the old key as boards moved: a larger rest would be carried again at the next read, and
    // could mark a board the user never owned or bring back a cleared mark.
    const rest = Math.min(saved - took, g.moved);
    if (rest > 0) marks.set(old, rest);
    else marks.delete(old);
    carried = true;
  }
  return carried ? Object.fromEntries(marks) : owned;
}

/**
 * `rows` without the parts in `owned`. A key takes its count from the rows with that key in order; a part id of an
 * owned part leaves the row (so the highlight and the sheets follow what is cut).
 */
export function applyOwned(
  rows: CutRow[],
  owned: Record<string, number> | undefined,
  materials: readonly Material[],
): OwnedSplit {
  const mats = new Map(materials.map((m) => [m.id, m]));
  const marks = carryOld(rows, owned ?? {}, mats);
  const left = new Map(Object.entries(marks));
  const cut: CutRow[] = [];
  const cutKeys: string[] = [];
  const have: OwnedSplit['owned'] = [];
  const totals: Record<string, number> = {};
  for (const r of rows) {
    const m = mats.get(r.materialId);
    const key = m ? ownedKey(r, m) : '';
    totals[key] = (totals[key] ?? 0) + r.quantity;
    const n = Math.min(left.get(key) ?? 0, r.quantity);
    if (n) {
      left.set(key, (left.get(key) ?? 0) - n);
      have.push({ row: r, key, owned: n });
    }
    if (n >= r.quantity) continue;
    cut.push(n ? { ...r, quantity: r.quantity - n, panelIds: r.panelIds.slice(n) } : r);
    cutKeys.push(key);
  }
  const unmatched = [...left].filter(([, c]) => c > 0).map(([key, count]) => ({ key, count }));
  return { cut, cutKeys, owned: have, unmatched, totals, marks };
}

/** `owned` with `key` set to `count` (0 or less removes it); a new object, `undefined` when none are left. */
export function withOwned(
  owned: Record<string, number> | undefined,
  key: string,
  count: number,
): Record<string, number> | undefined {
  const next = { ...owned };
  const n = Math.max(0, Math.min(OWNED_MAX, Math.floor(count)));
  if (n > 0) next[key] = n;
  else delete next[key];
  return Object.keys(next).length ? next : undefined;
}
