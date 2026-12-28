/**
 * One wall rail per run of wall-hung cabinets (G-716, user pick "One rail per run"): cabinets hung side by side at the
 * same height against the same wall share one rail, as long as the run; each loses its own rail line. A lone hung
 * cabinet keeps its own rail. Corner units keep their own rails (`cornerRails`).
 */
import { itemIdOf } from './nodeId';
import type { Box, Design, HardwareItem, Mm } from './types';

/**
 * A placed piece as the rails read it: named by its fields, not by `PlacedPiece`, so this file stays out of the model
 * import cycle (tests/core-boundary.test.ts).
 */
interface PlacedPiece {
  item: { id: string; design: Design; quantity: number; rotationY: number; angle?: number };
  bounds: Box;
}

/** Largest gap between two hung cabinets that one rail still spans: the run rule's filler gap (ADR-036). */
const RAIL_RUN_MAX_GAP: Mm = 150;

const isHungCabinet = (pc: PlacedPiece): boolean => {
  const p = pc.item.design.product;
  return (
    p.kind === 'cabinet' &&
    p.params.mount === 'wall' &&
    !pc.item.angle &&
    pc.item.quantity === 1 &&
    [0, 90, 270].includes(pc.item.rotationY)
  );
};

/** Where the piece is along its wall, how wide, and its back plane, in room mm, by its quarter turn. */
function line(pc: PlacedPiece): { lo: Mm; size: Mm; back: Mm } {
  const b = pc.bounds;
  const r = pc.item.rotationY;
  if (r === 0) return { lo: b.x, size: b.w, back: b.z };
  // Turned a quarter (ADR-205): along z; the back is the low x side at 90, the high x side at 270.
  return { lo: b.z, size: b.d, back: r === 90 ? b.x : b.x + b.w };
}

interface RailRun {
  /** The pieces' item ids, along the wall. */
  itemIds: string[];
  /** The rail's length: from the first piece's start to the last piece's end, gaps included. */
  length: Mm;
}

/** The runs of two or more hung cabinets that share one rail. */
export function railRuns(pieces: readonly PlacedPiece[]): RailRun[] {
  const hung = pieces.filter(isHungCabinet);
  const groups = new Map<string, PlacedPiece[]>();
  for (const pc of hung) {
    const k = `${pc.item.rotationY}|${line(pc).back}|${pc.bounds.y + pc.bounds.h}`;
    groups.set(k, [...(groups.get(k) ?? []), pc]);
  }
  const out: RailRun[] = [];
  for (const g of groups.values()) {
    g.sort((a, b) => line(a).lo - line(b).lo);
    let run: PlacedPiece[] = [];
    const close = () => {
      if (run.length >= 2) {
        const first = line(run[0]),
          last = line(run[run.length - 1]);
        out.push({
          itemIds: run.map((pc) => pc.item.id),
          length: last.lo + last.size - first.lo,
        });
      }
      run = [];
    };
    for (const pc of g) {
      const prev = run[run.length - 1];
      const gap = prev ? line(pc).lo - (line(prev).lo + line(prev).size) : 0;
      if (prev && (gap < 0 || gap > RAIL_RUN_MAX_GAP)) close();
      run.push(pc);
    }
    close();
  }
  return out;
}

/**
 * The project's hardware with each run's rails joined (G-716): the members' own 'wall-rail' lines go, and one rail as
 * long as the run takes the first member's place. `hardware` holds `item:node` ids, as the project model builds them.
 */
export function joinRunRails(hardware: HardwareItem[], runs: readonly RailRun[]): HardwareItem[] {
  if (!runs.length) return hardware;
  const runOf = new Map<string, RailRun>();
  for (const r of runs) for (const id of r.itemIds) runOf.set(id, r);
  const placed = new Set<RailRun>();
  const out: HardwareItem[] = [];
  for (const h of hardware) {
    const run = h.kind === 'wall-rail' ? runOf.get(itemIdOf(h.nodeId)) : undefined;
    if (!run) {
      out.push(h);
      continue;
    }
    if (placed.has(run)) continue;
    placed.add(run);
    out.push({
      ...h,
      quantity: 1,
      sizeMm: run.length,
      note: 'one rail for side-by-side wall-hung units; cut to the run length',
    });
  }
  return out;
}
