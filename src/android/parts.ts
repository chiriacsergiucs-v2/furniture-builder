import { parentOf } from '@furniture-builder/core/design';
import type { Box, FurnitureModel, Space } from '@furniture-builder/core/types';

type Split = Extract<Space, { kind: 'split' }>;

/** The divided space a space is a part of, and which part. */
export function parentSplit(root: Space, id: string): { split: Split; index: number } | null {
  const split = parentOf(root, id);
  if (split?.kind !== 'split') return null;
  return { split, index: split.children.findIndex((c) => c.id === id) };
}

/** A space's clear size in the model. */
export const boxOfSpace = (model: FurnitureModel, id: string): Box | undefined =>
  model.spaces.find((s) => s.nodeId === id)?.box;

/**
 * A space's clear size along a split: across it (`x`) or up it. A corner's side-wall wing is turned 90 degrees
 * (view `side`), so its width runs along the model's depth.
 */
export function sizeOfSpace(model: FurnitureModel, id: string, axis: 'x' | 'y'): number | undefined {
  const space = model.spaces.find((s) => s.nodeId === id);
  if (!space) return undefined;
  if (axis === 'y') return space.box.h;
  return space.view === 'side' ? space.box.d : space.box.w;
}
