// @vitest-environment jsdom
// The phone editor's drawing tools, kept from the canvas editor (ADR-283 to ADR-285, ADR-312): the keyboard inset, a
// field found by its label, a block scrolled to by its title, and a divider move. The canvas editor's flag, lens
// filtering (ADR-283) and Find an action (ADR-289) were removed by ADR-312, and their tests with them.
import { describe, expect, it } from 'vitest';
import { controlByLabel, keyboardInset, OVERVIEW, scrollToBlock } from '../src/ui/drawingTools';
import { partSizeAfterMove } from '../src/ui/Elevation';

describe('phone editor drawing tools (ADR-312)', () => {
  it('docks the sheet on the keyboard: its height is what the visual viewport no longer covers (ADR-284)', () => {
    expect(keyboardInset(800, undefined)).toBe(0);
    expect(keyboardInset(800, 800, 0)).toBe(0);
    expect(keyboardInset(800, 500, 0)).toBe(300);
    expect(keyboardInset(800, 500, 40)).toBe(260);
    expect(keyboardInset(800, 900, 0)).toBe(0);
  });

  it('finds a field by its visible label (ADR-284)', () => {
    const body = document.createElement('div');
    body.innerHTML =
      '<label for="w1">Width</label><input id="w1"><label for="h1">Height</label><input id="h1">';
    document.body.appendChild(body);
    expect(controlByLabel(body, 'Height')?.id).toBe('h1');
    expect(controlByLabel(body, 'Depth')).toBeNull();
    body.remove();
  });

  it('scrolls the sheet to a titled block, the top for the overview, and reports a missing block', () => {
    const body = document.createElement('div');
    body.innerHTML = '<section data-lens-key="Division"></section>';
    body.scrollTop = 40;
    expect(scrollToBlock(body, OVERVIEW)).toBe(true);
    expect(body.scrollTop).toBe(0);
    expect(scrollToBlock(body, 'Division')).toBe(true);
    expect(scrollToBlock(body, 'Contents')).toBe(false);
  });

  it('a divider move sizes the part before it, in whole mm or 10 mm steps (ADR-285)', () => {
    // Low side (left or lower): moving the divider up the axis grows the part.
    expect(partSizeAfterMove(400, true, 500, 537, false)).toBe(437);
    expect(partSizeAfterMove(400, true, 500, 537, true)).toBe(440);
    // High side: the same move shrinks it.
    expect(partSizeAfterMove(400, false, 500, 537, false)).toBe(363);
    expect(partSizeAfterMove(10, true, 500, 0, false)).toBe(1);
  });
});
