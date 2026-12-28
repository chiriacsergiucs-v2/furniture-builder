// N306: a material that changes only a run part (no piece) is still applied by the store, not reported as nothing.
import { describe, expect, it } from 'vitest';
import { templates } from '@furniture-builder/core/design';
import {
  makeItem,
  newProject,
  suggestRunParts,
  type Project,
} from '@furniture-builder/core/project';
import type { Material } from '@furniture-builder/core/types';
import { useDesign } from '../src/store/designStore';

const oak: Material = { id: 'o', name: 'Oak veneer', thickness: 18, grain: true, color: '#c9a36b' };

describe('applying a board to a run part only', () => {
  it('changes the run part and says it applied', () => {
    let p: Project = newProject('Run');
    for (const id of ['base-door', 'base-door'])
      p = { ...p, items: [...p.items, makeItem(p, templates.find((x) => x.id === id)!.create())] };
    p = { ...p, runParts: suggestRunParts(p) };
    useDesign.setState({ project: p, editingItemId: null, selectedItemIds: [p.items[0].id] });

    const result = useDesign.getState().applyMaterial(p.items[0].id, ['run-worktop'], oak, 'item');

    expect(result.applied).toContain('Worktop');
    const worktop = useDesign.getState().project!.runParts!.find((r) => r.kind === 'worktop')!;
    expect(worktop.material.name).toBe('Oak veneer');
  });
});
