// @vitest-environment jsdom
// Regression test for the 2026-12-24 full audit, batch B024: P1-54.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Space } from '../src/core/types';
import { FrontEditor } from '../src/ui/Editors';

afterEach(cleanup);

const space = {
  id: 's',
  front: { kind: 'flap', count: 1, direction: 'up' },
} as unknown as Space;

describe('P1-54: leaving Fitting you chose unchanged is not an edit', () => {
  it('writes only a changed fitting', () => {
    const onChange = vi.fn();
    render(<FrontEditor space={space} onChange={onChange} />);
    const field = screen.getByLabelText('Fitting you chose');
    fireEvent.focus(field);
    fireEvent.blur(field);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'Maker X' } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
