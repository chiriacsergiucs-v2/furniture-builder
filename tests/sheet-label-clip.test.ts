import { describe, expect, it } from 'vitest';
import { clipLabel } from '../src/ui/Sheets';

// Mobile review 2026-12-09, F15: a part's name never runs past its rect on the sheet layout.
describe('clipLabel', () => {
  it('keeps a name that fits', () => {
    expect(clipLabel('Side', 600, 20)).toBe('Side');
  });
  it('cuts a long name to the room, ending in an ellipsis', () => {
    const out = clipLabel('Base cabinet, 1 door: Left side', 300, 20);
    expect(out.endsWith('…')).toBe(true);
    expect(out.length * 20 * 0.62).toBeLessThanOrEqual(300 * 0.9);
  });
  it('drops the name when only a few letters fit', () => {
    expect(clipLabel('Base cabinet', 30, 20)).toBe('');
  });
});
