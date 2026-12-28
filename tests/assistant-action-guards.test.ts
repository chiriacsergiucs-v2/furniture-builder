// The limits a plan of the assistant meets (ADR-240, ADR-246): a value the editor's fields would refuse is refused with
// the reason and the open document stays as it was; and the change list reads in words. No network, no model.
import { beforeEach, describe, expect, it } from 'vitest';
import { changesBetween, planProblems, type ArgSpec } from '@furniture-builder/core/assistant';
import { templates } from '@furniture-builder/core/design';
import { makeItem, newProject } from '@furniture-builder/core/project';
import { actionSpecs } from '../src/store/assistantActions';
import { previewPlan } from '../src/store/assistantRun';
import { useDesign } from '../src/store/designStore';

const st = () => useDesign.getState();
const chest = () => templates.find((t) => t.id === 'chest')!.create();

const refused = (action: string, args: Record<string, unknown>) => {
  const { design, project } = st();
  const run = previewPlan([{ action, args }]);
  expect(st().design).toBe(design);
  expect(st().project).toBe(project);
  if (run.ok) throw new Error(`${action} was allowed`);
  return run.problems.join(' ');
};
const allowed = (action: string, args: Record<string, unknown>) => {
  const run = previewPlan([{ action, args }]);
  if (!run.ok) throw new Error(run.problems.join());
  return run.preview;
};

describe('a single piece', () => {
  beforeEach(() => st().load(chest()));

  it.each([-1, 21])('a saw cut of %i mm is refused', (kerf) => {
    expect(refused('setKerf', { kerf })).toContain('Saw cut must be a whole number from 0 to 20.');
  });
  it('a saw cut inside the range is previewed', () => {
    expect(allowed('setKerf', { kerf: 7 }).changes).toContainEqual(
      expect.objectContaining({ after: '7' }),
    );
  });
  it('the id and format of the document cannot be rewritten', () => {
    for (const patch of [{ id: 'x' }, { schemaVersion: 1 }])
      expect(refused('updateMeta', { patch })).toContain('id and schemaVersion cannot be changed.');
  });
  it('a variable with a taken or unusable name is refused', () => {
    st().addDesignVariable('gap', '3');
    expect(refused('addDesignVariable', { name: 'gap', expr: '4' })).not.toBe('');
    expect(refused('addDesignVariable', { name: '1 bad', expr: '4' })).not.toBe('');
    const id = st().design.variables![0].id;
    // Keeping its own name while changing the value is fine.
    expect(allowed('updateDesignVariable', { id, patch: { name: 'gap', expr: '5' } })).toBeTruthy();
    expect(refused('updateDesignVariable', { id, patch: { name: '1 bad' } })).not.toBe('');
  });
});

describe('a project', () => {
  beforeEach(() => {
    const p = newProject();
    st().openProject({ ...p, items: [makeItem(p, chest())] });
  });

  it('the saw cut is set on the project, not on a piece', () => {
    const c = allowed('setKerf', { kerf: 2 }).changes;
    expect(c).toContainEqual(expect.objectContaining({ path: 'Cutting › Saw kerf', after: '2' }));
  });
  it('a project variable name is checked against the project’s own', () => {
    st().addVariable('depthAll', '400');
    expect(refused('addVariable', { name: 'depthAll', expr: '1' })).not.toBe('');
    const id = st().project!.variables![0].id;
    expect(allowed('updateVariable', { id, patch: { expr: '500' } })).toBeTruthy();
    expect(refused('updateVariable', { id, patch: { name: '1 bad' } })).not.toBe('');
  });
  it('a new template piece lands where it was asked for, and an unknown template is refused whole', () => {
    const preview = allowed('addTemplatePiece', { template: 'bookcase', x: 1500, z: 0 });
    expect(preview.changes).toContainEqual(
      expect.objectContaining({ before: '—', after: 'added' }),
    );
    expect(refused('addTemplatePiece', { template: 'spaceship', x: 0, z: 0 })).toContain(
      'template must be one of',
    );
  });
});

describe('checking a plan’s arguments', () => {
  const spec = (arg: Omit<ArgSpec, 'name'>) => [
    { name: 'act', description: '', args: [{ name: 'v', ...arg }] },
  ];
  const problem = (arg: Omit<ArgSpec, 'name'>, v: unknown) =>
    planProblems([{ action: 'act', args: { v } }], spec(arg))[0]?.replace(
      /^Step 1 \(act\): /,
      '',
    ) ?? null;

  it.each<[ArgSpec['type'], unknown, string]>([
    ['integer', 1.5, 'v must be a whole number'],
    ['number', Infinity, 'v must be a number'],
    ['string', 3, 'v must be text'],
    ['boolean', 'yes', 'v must be true or false'],
    ['object', [1], 'v must be an object'],
    ['array', {}, 'v must be a list'],
  ])('%s refuses %o', (type, v, said) => {
    expect(problem({ type }, v)).toBe(said);
  });
  it('a missing or null value is refused unless the argument allows it', () => {
    expect(problem({ type: 'string' }, undefined)).toBe('v is missing');
    expect(problem({ type: 'string' }, null)).toBe('v must not be null');
    expect(problem({ type: 'string', nullable: true }, null)).toBeNull();
    expect(problem({ type: 'string', optional: true }, undefined)).toBeNull();
  });
  it('an argument the action does not have, and a plan with no steps, are refused', () => {
    expect(
      planProblems([{ action: 'act', args: { v: 1, extra: 2 } }], spec({ type: 'any' })),
    ).toEqual(['Step 1 (act): unknown argument extra']);
    expect(planProblems([], actionSpecs())).toEqual(['The plan has no steps.']);
  });
});

describe('the change list', () => {
  it('unkeyed arrays are compared by position, long values are cut, and the list has a limit', () => {
    expect(changesBetween({ positions: [1, 2] }, { positions: [1, 3, 4] })).toEqual([
      { path: 'Positions › 2', before: '2', after: '3' },
      { path: 'Positions › 3', before: '—', after: '4' },
    ]);
    const [long] = changesBetween({ note: '' }, { note: 'x'.repeat(100) });
    expect(long.after).toBe(`${'x'.repeat(57)}…`);
    expect(changesBetween([1, 2, 3, 4], [5, 6, 7, 8], 2)).toHaveLength(2);
  });
  it('a removed piece is named, and a key with no label is shown as it is', () => {
    expect(
      changesBetween({ items: [{ id: 'a', design: { name: 'Desk' } }] }, { items: [] }),
    ).toEqual([{ path: 'Pieces › Desk', before: 'present', after: 'removed' }]);
    expect(changesBetween({ strange: 1 }, { strange: 2 })[0].path).toBe('strange');
  });
});
