import type { Box, FurnitureModel, Space } from '../core/types';

type Split = Extract<Space, { kind: 'split' }>;

/** The divided space a space is a part of, and which part. */
export function parentSplit(root: Space, id: string): { split: Split; index: number } | null {
  if (root.kind !== 'split') return null;
  const index = root.children.findIndex((c) => c.id === id);
  if (index >= 0) return { split: root, index };
  for (const c of root.children) {
    const found = parentSplit(c, id);
    if (found) return found;
  }
  return null;
}

/** A space's clear size in the model. */
export const boxOfSpace = (model: FurnitureModel, id: string): Box | undefined =>
  model.spaces.find((s) => s.nodeId === id)?.box;
