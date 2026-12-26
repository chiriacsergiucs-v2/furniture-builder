// @vitest-environment jsdom
// The phone sheet's expand button (audit P5-72, WCAG 2.5.7): full screen and back without a drag.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { SheetHandle, type SheetStop } from '../src/ui/SheetHandle';

afterEach(cleanup);

function Sheet({ start }: { start: SheetStop }) {
  const [stop, setStop] = useState(start);
  return <SheetHandle stop={stop} onStop={setStop} />;
}
const at = () => screen.getByRole('slider').getAttribute('aria-valuetext');

it.each([
  ['peek', 'Collapsed'],
  ['half', 'Half'],
] as const)('expands from %s to full screen and goes back there', (start, text) => {
  render(<Sheet start={start} />);
  fireEvent.click(screen.getByRole('button', { name: 'Expand the sheet' }));
  expect(at()).toBe('Full screen');
  fireEvent.click(screen.getByRole('button', { name: 'Shrink the sheet' }));
  expect(at()).toBe(text);
});
