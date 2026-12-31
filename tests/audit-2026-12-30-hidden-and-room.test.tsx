// @vitest-environment jsdom
// Sweep 2026-12-30, from the bare app at 1280 and 390 px: importing templates leaves another account's hidden template
// alone (ADR-142), and editing the room's size keeps the floor background and the outlet distances.
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { openCatalog, openSheet, renderApp, roomMode, WIDTHS } from './find-it/setup';

describe.each(WIDTHS)('at %ipx', (width) => {
  it('an import does not name, remove or overwrite a hidden template', async () => {
    const { user } = await renderApp(width);
    const { db, saveTemplate } = await import('../src/persist/db');
    const { useAccount } = await import('../src/store/accountStore');
    const { useTemplates } = await import('../src/store/templatesStore');
    const { findFamily } = await import('@furniture-builder/core/catalog');
    const { shadowOf } = await import('@furniture-builder/core/catalog/local');
    await db.templates.clear();
    const theirs = shadowOf(findFamily('sideboard')!);
    theirs.family.name = 'Their sideboard';
    await saveTemplate(theirs);
    await act(() => useTemplates.getState().refresh());
    act(() => useAccount.setState({ hidden: new Set([`templates:${theirs.id}`]) }));
    const mine = structuredClone(theirs);
    mine.family.name = 'My sideboard';
    const file = new File([JSON.stringify({ templates: [mine] })], 'templates.json', {
      type: 'application/json',
    });

    await openCatalog(user);
    await user.upload(screen.getByLabelText('Import templates'), file);
    const ask = await screen.findByRole('dialog', { name: 'Confirm' });
    expect(within(ask).getByText(/in the file replaces the built-in template/)).toBeTruthy();
    await user.click(within(ask).getByRole('button', { name: 'Use the imported one' }));
    await screen.findByText(/1 template imported/);
    await waitFor(async () => expect(await db.templates.count()).toBe(2));
    const rows = await db.templates.toArray();
    expect(JSON.stringify(rows)).toContain('Their sideboard');
    expect(JSON.stringify(rows)).toContain('My sideboard');
    act(() => useAccount.setState({ hidden: new Set() }));
  });

  it('an export leaves out a hidden template', async () => {
    const { user } = await renderApp(width);
    const { db, saveTemplate } = await import('../src/persist/db');
    const { useAccount } = await import('../src/store/accountStore');
    const { useTemplates } = await import('../src/store/templatesStore');
    const { findFamily } = await import('@furniture-builder/core/catalog');
    const { shadowOf } = await import('@furniture-builder/core/catalog/local');
    await db.templates.clear();
    const theirs = shadowOf(findFamily('sideboard')!);
    theirs.family.name = 'Their sideboard';
    const mine = shadowOf(findFamily('sideboard')!);
    mine.id = 'mine';
    mine.family.name = 'My sideboard';
    await saveTemplate(theirs);
    await saveTemplate(mine);
    await act(() => useTemplates.getState().refresh());
    act(() => useAccount.setState({ hidden: new Set([`templates:${theirs.id}`]) }));
    const blobs: Blob[] = [];
    URL.createObjectURL = (blob) => (blobs.push(blob as Blob), 'blob:x');
    URL.revokeObjectURL = () => {};

    await openCatalog(user);
    await user.click(screen.getByText('Export my templates'));
    await waitFor(() => expect(blobs.length).toBe(1));
    const text = await blobs[0]!.text();
    expect(text).toContain('My sideboard');
    expect(text).not.toContain('Their sideboard');
    act(() => useAccount.setState({ hidden: new Set() }));
  });

  it('the Template files menu closes on Escape and on a press outside it', async () => {
    const { user } = await renderApp(width);
    await openCatalog(user);
    const summary = (await screen.findByLabelText('Template files')).closest('summary')!;
    const menu = summary.closest('details')!;
    // jsdom does not focus a summary, so the hook's call is watched.
    const focus = vi.spyOn(summary, 'focus');
    await user.click(summary);
    expect(menu.open).toBe(true);
    await user.keyboard('{Escape}');
    expect(menu.open).toBe(false);
    expect(focus).toHaveBeenCalled();
    await user.click(summary);
    await user.click(screen.getByText('Export my templates'));
    expect(menu.open).toBe(true);
    await user.click(document.body);
    expect(menu.open).toBe(false);
  });

  it('editing the room width keeps the floor background and the outlet distances', async () => {
    const { user } = await renderApp(width);
    const { useDesign } = await import('../src/store/designStore');
    await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
    const create = await screen.findByRole('dialog');
    await user.click(within(create).getByRole('button', { name: 'Create project' }));
    const panel = await screen.findByRole('complementary', { name: 'Compose' });
    await openSheet(user, panel);
    await roomMode(user);
    await user.click(await screen.findByRole('button', { name: 'Add the room' }));
    await openSheet(user, panel);
    const extras = { floor: { colour: '#aabbcc' }, outletDistances: { sink: 600 } };
    act(() => {
      const st = useDesign.getState();
      st.setRoom({ ...st.project!.room!, ...extras });
    });
    const input = within(screen.getByRole('region', { name: 'Room' })).getByLabelText('Room width');
    await user.clear(input);
    await user.type(input, '4200{Enter}');
    const room = useDesign.getState().project!.room!;
    expect(room.shape?.sizes.width).toBe(4200);
    expect(room).toMatchObject(extras);
  });
});
