// @vitest-environment jsdom
// The browser fires `close` also when the owner closed the dialog: a close guard must not be asked again.
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from '../src/ui/Dialog';

describe('Dialog close event', () => {
  it('is not passed on when the owner has already closed the dialog', () => {
    const onClose = vi.fn();
    const { getByRole } = render(
      <Dialog open={false} onClose={onClose} title="Wizard">
        x
      </Dialog>,
    );
    fireEvent(getByRole('dialog', { hidden: true }), new Event('close'));
    expect(onClose).not.toHaveBeenCalled();
  });
});
