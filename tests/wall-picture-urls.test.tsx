// @vitest-environment jsdom
// Wall pictures as drawn (ADR-146): the stored picture as it is, or for a straightened one a new picture made on this
// device from the four corners; a missing or unreadable one reads 'missing', and URLs are freed when no view uses them.
// The picture store, the image element and the canvas are stubbed: jsdom draws nothing.
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WallFinish, WallImage } from '@furniture-builder/core/room';

const stored = new Map<string, { bytes: ArrayBuffer; type: string }>();
vi.mock('../src/store/libraryStore', () => ({
  loadImage: async (id: string) => stored.get(id),
}));

const { pictureKey, useWallPictureUrls } = await import('../src/store/wallPictures');

const image = (id: string, straighten?: [number, number][]) =>
  ({ id, straighten }) as unknown as WallImage;
const finish = (img?: WallImage) => ({ wall: 0, colour: '#fff', image: img }) as WallFinish;
/** bottom left, bottom right, top right, top left, in 1/10000 of the photo (y down). */
const WHOLE: [number, number][] = [
  [0, 10000],
  [10000, 10000],
  [10000, 0],
  [0, 0],
];

let made: string[];
let revoked: string[];
let decode: () => Promise<void>;
let context: boolean;
let written: Uint8ClampedArray | undefined;

beforeEach(() => {
  stored.clear();
  made = [];
  revoked = [];
  written = undefined;
  context = true;
  decode = async () => {};
  URL.createObjectURL = () => {
    const u = `blob:${made.length}`;
    made.push(u);
    return u;
  };
  URL.revokeObjectURL = (u) => void revoked.push(u);
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      naturalWidth = 2;
      naturalHeight = 2;
      decode = () => decode();
    },
  );
  // Every source pixel is the same colour, so every straightened pixel must be that colour too.
  const source = new Uint8ClampedArray([10, 20, 30, 255].flatMap((v) => [v]));
  const flat = new Uint8ClampedArray(16).map((_, i) => source[i % 4]);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    context
      ? {
          drawImage: () => {},
          getImageData: () => ({ data: flat }),
          createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: (d: { data: Uint8ClampedArray }) => (written = d.data),
        }
      : null) as never);
  HTMLCanvasElement.prototype.toBlob = function (cb) {
    cb(new Blob(['x']));
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const store = (id: string) => stored.set(id, { bytes: new ArrayBuffer(1), type: 'image/png' });
const run = (walls: WallFinish[]) => renderHook(() => useWallPictureUrls(walls));

describe('pictureKey', () => {
  it('the same photo straightened differently is another picture', () => {
    expect(pictureKey(image('a'))).toBe('a');
    expect(pictureKey(image('a', WHOLE))).toBe('a|0,10000,10000,10000,10000,0,0,0');
  });
});

describe('useWallPictureUrls', () => {
  it('gives the stored picture, skips walls without one, and frees it when the view goes', async () => {
    store('plain');
    const walls = [finish(image('plain')), finish()];
    const view = run(walls);
    await waitFor(() => expect(view.result.current.get('plain')).toBe('blob:0'));
    expect([...view.result.current.keys()]).toEqual(['plain']);
    view.unmount();
    await waitFor(() => expect(revoked).toEqual(['blob:0']));
  });
  it('a picture that is not on this device reads missing, straightened or not', async () => {
    const walls = [finish(image('gone')), finish(image('gone2', WHOLE))];
    const view = run(walls);
    await waitFor(() => expect(view.result.current.size).toBe(2));
    expect([...view.result.current.values()]).toEqual(['missing', 'missing']);
    expect(made).toEqual([]);
  });
  it('straightens the photo into a new picture, keeping the colours, and frees both', async () => {
    store('s');
    const walls = [finish(image('s', WHOLE))];
    const view = run(walls);
    const key = pictureKey(walls[0].image!);
    await waitFor(() => expect(view.result.current.get(key)).toBe('blob:1'));
    expect([...written!.slice(0, 4)]).toEqual([10, 20, 30, 255]);
    expect([...written!.slice(-4)]).toEqual([10, 20, 30, 255]);
    view.unmount();
    await waitFor(() => expect([...revoked].sort()).toEqual(['blob:0', 'blob:1']));
  });
  it.each([
    ['the photo cannot be decoded', () => (decode = () => Promise.reject(new Error('bad')))],
    ['there is no canvas', () => (context = false)],
  ])('reads missing when %s', async (_, break_) => {
    break_();
    store('b');
    const walls = [finish(image('b', WHOLE))];
    const view = run(walls);
    await waitFor(() =>
      expect(view.result.current.get(pictureKey(walls[0].image!))).toBe('missing'),
    );
    view.unmount();
  });
});
