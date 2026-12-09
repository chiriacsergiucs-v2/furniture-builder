// @vitest-environment jsdom
// Find-it for "no doors or handles inside the cabinet" (N109), in jsdom (ADR-108): once the space around one has
// doors, the inner space offers no Front or handle choice.
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, WIDTHS } from './setup';

describe.each(WIDTHS)('doors and handles inside doors at %ipx (find-it, N109)', (width) => {
  it('Sideboard › Compose › whole interior gets a door › an inner space has no Front or handles', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getAllByRole('button', { name: /Sideboard/ })[0]);
    await user.click(await screen.findByRole('radio', { name: 'Compose' }));

    // The drawing hit-tests taps by screen position, which jsdom has no layout for; Enter on a space runs the same
    // tap. Each further tap at the same spot selects one space smaller, so tap until the drawer bank is selected.
    const tapBank = async () => {
      for (let i = 0; i < 4 && !screen.queryByText('Selected: Middle: Drawers'); i++) {
        screen.getByRole('button', { name: /^3 drawers space/ }).focus();
        await user.keyboard('{Enter}');
      }
      expect(screen.getByText('Selected: Middle: Drawers')).toBeTruthy();
    };

    // Before the outer doors, the drawer bank still offers a front.
    await tapBank();
    expect(screen.getByRole('radiogroup', { name: 'Front' })).toBeTruthy();

    // The whole interior: one door over everything. The Structure tree selects it (the path nav that named every level
    // was removed, user 2026-12-07; Esc skips a lone interior, which is the whole piece again). On a phone the
    // Structure group starts closed, so open it the way a user does.
    const group = screen.getByText('Structure').closest('details')!;
    if (!group.open) {
      await user.click(within(group).getByText('Structure'));
      group.dispatchEvent(new Event('toggle')); // jsdom does not fire the event itself
    }
    await user.click(await screen.findByRole('treeitem', { name: /^Interior/ }));
    const { useDesign } = await import('../../src/store/designStore');
    const root = useDesign.getState().model.spaces.find((s) => s.view !== 'side' && s.depth === 0);
    expect(useDesign.getState().selectedId).toBe(root?.nodeId);
    const front = await screen.findByRole('radiogroup', { name: 'Front' });
    await user.click(within(front).getByRole('radio', { name: 'Door' }));
    // A divided space gets one door across the whole space at once, with Undo (ADR-314).
    expect(await screen.findByText(/^One front across the whole space/)).toBeTruthy();
    expect(await screen.findByRole('radiogroup', { name: 'Handles on the doors' })).toBeTruthy();

    // Back to the drawer bank: no Front, no handles, and the reason.
    await tapBank();
    expect(screen.getByText(/Doors and handles go on the outside only/)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Front' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: /^Handles on/ })).toBeNull();

    // One tap to the space that holds the doors (mobile review 2026-12-09, F2): its front choice shows again.
    await user.click(screen.getByRole('button', { name: 'Edit the doors around it' }));
    expect(useDesign.getState().selectedId).toBe(root?.nodeId);
    expect(await screen.findByRole('radiogroup', { name: 'Front' })).toBeTruthy();
  });

  it('Sideboard › Compose › Interior › Flap › Put one on each section: a flap on each section, none across, no nested doors (N501)', async () => {
    const { user } = await renderApp(width);
    await user.click(await screen.findByRole('button', { name: 'New single piece' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getAllByRole('button', { name: /Sideboard/ })[0]);
    await user.click(await screen.findByRole('radio', { name: 'Compose' }));
    const group = screen.getByText('Structure').closest('details')!;
    if (!group.open) {
      await user.click(within(group).getByText('Structure'));
      group.dispatchEvent(new Event('toggle'));
    }
    await user.click(await screen.findByRole('treeitem', { name: /^Interior/ }));
    const front = await screen.findByRole('radiogroup', { name: 'Front' });
    await user.click(within(front).getByRole('radio', { name: 'Flap' }));
    // One across first (ADR-314); the notice puts one on each section instead.
    expect(
      await screen.findByText(/^One front across the whole space \(3 sections\)/),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Put one on each section' }));
    expect(
      await screen.findByText('Each section has its own front: select a section to change it.'),
    ).toBeTruthy();
    const { useDesign } = await import('../../src/store/designStore');
    const design = useDesign.getState().design;
    const product = design.product;
    if (product.kind !== 'cabinet' || product.params.interior.kind !== 'split')
      throw new Error('split');
    const kids = product.params.interior.children;
    expect(product.params.interior.front ?? null).toBeNull();
    expect(kids.map((k) => (k.kind === 'drawers' ? 'drawers' : k.front?.kind))).toEqual([
      'flap',
      'drawers',
      'flap',
    ]);
    expect(
      useDesign.getState().model.diagnostics.some((d) => d.code === 'doors-behind-doors'),
    ).toBe(false);
    // The handles of every section are set here at once (flow cost audit 2026-12-08, P8).
    const handles = screen.getByRole('radiogroup', { name: 'Handles on the doors' });
    await user.click(within(handles).getByRole('radio', { name: 'Knob' }));
    const after = useDesign.getState().design.product;
    if (after.kind !== 'cabinet' || after.params.interior.kind !== 'split')
      throw new Error('split');
    expect(
      after.params.interior.children.map((k) =>
        k.kind === 'drawers' ? 'drawers' : k.handle?.kind,
      ),
    ).toEqual(['knob', 'drawers', 'knob']);
  });
});
