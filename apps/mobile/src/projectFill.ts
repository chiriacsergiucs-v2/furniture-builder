// ADR-326: the answers of Fill a wall and Fill the room as typed, and what they give the shared fills (as
// src/ui/WallFill.tsx and RoomFill.tsx). A wrong entry goes to the core, which reports it (ADR-008).
import { parseMoney, type PriceEntry } from '@furniture-builder/core/prices';
import type { RoomInput, CornerKind } from '@furniture-builder/core/roomfill';
import { familySize, type RoomUse } from '@furniture-builder/core/roomFamilies';
import type { Room } from '@furniture-builder/core/room';
import type { Style } from '@furniture-builder/core/styles';
import {
  BASE_HEIGHT,
  TALL_HEIGHT,
  WALL_DEFAULTS,
  WALL_DEPTH,
  WALL_HEIGHT,
  type TallPosition,
  type WallInput,
  type WallRow,
} from '@furniture-builder/core/wallfill';

export interface Answers {
  use: RoomUse;
  width: string;
  height: string;
  depth: string;
  tallDepth: string;
  minWidth: string;
  maxWidth: string;
  baseHeight: string;
  pieces: string;
  equalFronts: string;
  tallCount: string;
  tallPosition: TallPosition | 'auto';
  shelves: string;
  drawers: string;
  door: string;
  wallRow: WallRow;
  wallHeight: string;
  tallHeight: string;
  wallDepth: string;
  corner: CornerKind;
  island: boolean;
  peninsula: boolean;
  walkway: string;
  style: string;
  /** The budget ceiling of Fill the room, as typed; empty = none. */
  ceiling: string;
}

export const START: Answers = {
  use: 'kitchen',
  width: '3000',
  height: '2400',
  depth: '560',
  tallDepth: '',
  minWidth: String(WALL_DEFAULTS.minWidth),
  maxWidth: String(WALL_DEFAULTS.maxWidth),
  baseHeight: String(BASE_HEIGHT),
  pieces: '',
  equalFronts: '',
  tallCount: '',
  tallPosition: 'auto',
  shelves: '',
  drawers: '',
  door: '',
  wallRow: 'always',
  wallHeight: String(WALL_HEIGHT),
  tallHeight: String(TALL_HEIGHT),
  wallDepth: String(WALL_DEPTH),
  corner: 'blind',
  island: false,
  peninsula: false,
  // No prefilled walkway: the user's own size (ADR-010).
  walkway: '',
  style: '',
  ceiling: '',
};

const num = (s: string) => Number(s.trim());
const opt = (s: string) => (s.trim() === '' ? undefined : num(s));

/** The cabinet depth and height a room type starts with (G-446). */
const startSizes = (use: RoomUse) => {
  if (use === 'kitchen') return { depth: START.depth, tallHeight: START.tallHeight };
  const s = familySize(use);
  return { depth: String(s.depth), tallHeight: String(s.height) };
};

/** Another room type: the sizes still at their starting values follow it, a typed size stays. */
export function withUse(a: Answers, use: RoomUse): Answers {
  const was = startSizes(a.use),
    now = startSizes(use);
  return {
    ...a,
    use,
    depth: a.depth === was.depth ? now.depth : a.depth,
    tallHeight: a.tallHeight === was.tallHeight ? now.tallHeight : a.tallHeight,
  };
}

const refine = (a: Answers) => ({
  tallDepth: opt(a.tallDepth),
  baseHeight: opt(a.baseHeight),
  tallCount: opt(a.tallCount),
  tallPosition: a.tallPosition === 'auto' ? undefined : a.tallPosition,
  atLeast: { shelves: opt(a.shelves), drawers: opt(a.drawers), door: opt(a.door) },
  wallRow: a.wallRow,
  wallHeight: opt(a.wallHeight),
  wallDepth: opt(a.wallDepth),
});

const widths = (a: Answers) => ({
  depth: num(a.depth),
  minWidth: opt(a.minWidth),
  maxWidth: opt(a.maxWidth),
  tallHeight: opt(a.tallHeight),
});

export const wallInput = (a: Answers): WallInput => ({
  ...widths(a),
  ...refine(a),
  width: num(a.width),
  height: num(a.height),
  pieces: opt(a.pieces),
  equalFronts: opt(a.equalFronts),
});

export function roomInput(
  a: Answers,
  room: Room,
  walls: number[],
  styles: readonly Style[],
  prices: readonly PriceEntry[],
): RoomInput {
  const style = styles.find((s) => s.id === a.style);
  // A ceiling that is not an amount is not applied; the screen says so.
  const ceiling = a.ceiling.trim() ? parseMoney(a.ceiling) : null;
  const shared = {
    ...widths(a),
    room,
    walls,
    prices,
    ...(style ? { style } : {}),
    ...(ceiling !== null ? { ceiling } : {}),
  };
  // Only the answers its use asks for (G-446): a kitchen answer left wrong never blocks a bedroom.
  if (a.use !== 'kitchen') return { ...shared, use: a.use };
  return {
    ...shared,
    ...refine(a),
    ...(a.island ? { island: { walkway: opt(a.walkway) } } : {}),
    ...(a.peninsula ? { peninsula: { walkway: opt(a.walkway) } } : {}),
    corner: a.corner,
  };
}
