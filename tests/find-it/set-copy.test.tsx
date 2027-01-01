// @vitest-environment jsdom
// Find-it (ADR-108, ADR-167) at 1280 and 390 px: a set copy says where to replace it instead of offering Replace, both
// in its More actions menu and beside a newer template revision. The set is made with the core functions.
import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WIDTHS, composePanel, newProjectNamed, openMenu, openSheet, renderApp } from './setup';

const HINT = 'A copy of the set-1 piece: replace or update that piece instead.';

describe.each(WIDTHS)('a set copy at %ipx (find-it, ADR-167)', (width) => {
  it('says to replace the set-1 piece instead', async () => {
    const { user } = await renderApp(width);
    await newProjectNamed(user, 'Sets');
    const { findFamily, insertable, insertVariant } =
      await import('@furniture-builder/core/catalog');
    const { makeItem, newProject } = await import('@furniture-builder/core/project');
    const { addSet, syncSets, updateSet } = await import('@furniture-builder/core/sets');
    const { addVariable, applyBindings, setBinding } =
      await import('@furniture-builder/core/variables');
    const { useDesign } = await import('../../src/store/designStore');

    const family = findFamily('base-doors')!;
    const design = insertVariant(
      family,
      family.variants.find(insertable)!,
      '2026-10-26T00:00:00.000Z',
    )!;
    // An older revision than the catalog's, so the newer-revision notice shows.
    design.catalog!.origin!.revision = 0;
    let p = newProject('Sets');
    const item = makeItem(p, design);
    p = { ...p, items: [item] };
    const v = addVariable(p, 'bottom height', '400');
    p = applyBindings(setBinding(v.project, item.id, 'height', 'bottom height'));
    const added = addSet(p);
    p = applyBindings(syncSets(updateSet(added.project, added.id, { values: { [v.id]: '450' } })));
    const copy = p.items.find((i) => i.set)!;
    act(() => useDesign.getState().openProject(p));
    act(() => useDesign.getState().selectItems([copy.id]));
    const panel = composePanel();
    await openSheet(user, panel);

    // Beside the newer revision: the hint, and neither choice.
    expect((await within(panel).findAllByText(HINT)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Keep mine' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Replace with the new revision' })).toBeNull();

    const menu = await openMenu(user, panel);
    expect(within(menu).getByText(HINT)).toBeTruthy();
    expect(within(menu).queryByRole('button', { name: 'Replace…' })).toBeNull();
  });
});
