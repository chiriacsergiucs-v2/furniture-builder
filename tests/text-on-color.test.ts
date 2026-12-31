import { describe, expect, it } from 'vitest';
import { onColour } from '@furniture-builder/core/contrast';
import { textOnColor } from '../src/ui/Sheets';

describe('textOnColor', () => {
  it('gives dark text on light boards', () => {
    expect(textOnColor('#ffffff')).toBe('dark');
    expect(textOnColor('#ddd')).toBe('dark');
  });
  it('gives light text on dark boards', () => {
    expect(textOnColor('#000000')).toBe('light');
    expect(textOnColor('#3b2a1e')).toBe('light');
  });
  it('falls back to dark on anything that is not a hex colour', () => {
    expect(textOnColor('not a colour')).toBe('dark');
    expect(textOnColor('')).toBe('dark');
  });
});

describe('onColour', () => {
  it('gives black on a pale colour and white on a deep one', () => {
    expect(onColour('#f2e9a0')).toBe('#000000');
    expect(onColour('#2d5b4c')).toBe('#ffffff');
    expect(onColour('#FFF')).toBe('#000000');
    expect(onColour('nope')).toBe('#000000');
  });
});
