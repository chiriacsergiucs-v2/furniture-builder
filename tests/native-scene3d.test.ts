import { describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { templates } from '@furniture-builder/core/design';
import {
  boards,
  boundingSphere,
  cameraAt,
  HOME,
  orbitBy,
  zoomBy,
} from '../apps/mobile/src/scene3d';

// ADR-326: the 3D view draws the model's own boxes and nothing else.
describe('the native 3D view', () => {
  const model = buildModel(templates.find((x) => x.id === 'sideboard')!.create());

  it('draws one board for each panel, inside the model bounds', () => {
    // The same objects each time, so turning the view rebuilds nothing.
    expect(boards(model.panels, false)[0]).toBe(boards(model.panels, false)[0]);
    const all = boards(model.panels, false);
    expect(all).toHaveLength(model.panels.length);
    const { x, y, z, w, h, d } = model.bounds;
    const centre = boundingSphere(all).centre;
    expect(centre[0]).toBeCloseTo(x + w / 2, 0);
    expect(centre[1]).toBeCloseTo(y + h / 2, 0);
    expect(centre[2]).toBeCloseTo(z + d / 2, 0);
  });

  it('leaves out the fronts to show the inside', () => {
    expect(boards(model.panels, true).length).toBeLessThan(model.panels.length);
  });

  it('keeps the camera within its limits', () => {
    expect(orbitBy(HOME, 0, 10_000).pitch).toBe(1.4);
    expect(zoomBy(HOME, 100).zoom).toBe(0.25);
    expect(zoomBy(HOME, 0)).toBe(HOME);
    const camera = cameraAt(HOME, boundingSphere(boards(model.panels, false)), 0.5);
    expect(camera.near).toBeGreaterThan(0);
    expect(camera.position.every(Number.isFinite)).toBe(true);
  });
});
