// @vitest-environment jsdom
// Find-it (ADR-108) at 1280 and 390 px: a name cleared in the top bar comes back as it was stored.
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WIDTHS, newProjectNamed, renderApp } from './setup';

describe.each(WIDTHS)('blank name at %ipx (find-it)', (width) => {
  it('shows the stored project name again', async () => {
    const { user } = await renderApp(width);
    await newProjectNamed(user, 'Hallway');
    const name = screen.getByRole('textbox', { name: 'Name of this project' }) as HTMLInputElement;
    await user.clear(name);
    await user.tab();
    expect(name.value).toBe('Hallway');
    await user.clear(name);
    await user.type(name, '   {Enter}');
    expect(name.value).toBe('Hallway');
  });
});
