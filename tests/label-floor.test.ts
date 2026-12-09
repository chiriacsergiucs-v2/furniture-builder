// G-700 (mobile review F4): plan piece labels never render below 11 CSS px, whatever the room's span.
import { describe, expect, it } from 'vitest';
import { LABEL_FLOOR_PX, labelFloorMm, showsLabel } from '../src/ui/labelFloor';

describe('labelFloorMm (G-700)', () => {
  it('a 3720 mm wide plan drawn 390 px wide needs labels of at least 11 px in mm', () => {
    const mm = labelFloorMm(390, 600, 3720, 3720);
    expect(mm * (390 / 3720)).toBeCloseTo(LABEL_FLOOR_PX);
  });
  it('scales by the tighter axis, as SVG meet does', () => {
    // Height is the tighter axis: 300 px for 3000 mm = 0.1 px/mm → 110 mm.
    expect(labelFloorMm(1000, 300, 3000, 3000)).toBeCloseTo(110);
  });
  it('is zero while the drawing is not measured', () => {
    expect(labelFloorMm(0, 0, 3000, 3000)).toBe(0);
  });
});

describe('showsLabel (G-700, user pick "Floor + hide overflow")', () => {
  it('a label at its own size always shows', () => {
    expect(showsLabel('Base cabinet, 1 door', 75, 75, 100)).toBe(true);
  });
  it('a raised label that spills past its piece is not drawn', () => {
    expect(showsLabel('Base cabinet, 1 door', 300, 75, 600)).toBe(false);
  });
  it('a raised label that fits across its piece shows', () => {
    expect(showsLabel('Desk', 300, 75, 1400)).toBe(true);
  });
});
