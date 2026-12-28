// The models any project opened in this session has used: an undo may bring one back, so its file is not deleted.
import type { Project } from '@furniture-builder/core/projectDoc';

const seen = new Set<string>();

export function noteModels(p: Project) {
  for (const m of p.models ?? []) seen.add(m.modelId);
}

export const modelSeen = (id: string) => seen.has(id);
