// P6-13: what `fetchSellerPicture` refuses (ADR-161/162).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSellerPicture } from '../src/online/sellerPictureFile';

const fetchSpy = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('location', new URL('https://app.example/furniture-builder/'));
  vi.stubGlobal('fetch', fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchSpy.mockReset();
});
const answer = (type: string) =>
  fetchSpy.mockResolvedValue(new Response(new Blob(['x'], { type })));

describe('fetchSellerPicture', () => {
  it('refuses a foreign origin without a request', async () => {
    answer('image/jpeg');
    for (const url of [
      'https://evil.example/a.jpg',
      '//evil.example/a.jpg',
      'http://regencycompany.ro/a.jpg',
    ])
      expect(await fetchSellerPicture(url, 'a.jpg')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('refuses a response that is not an image', async () => {
    answer('text/html');
    expect(await fetchSellerPicture('https://regencycompany.ro/a.jpg', 'a.jpg')).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('takes an image from the app itself', async () => {
    answer('image/jpeg');
    const file = await fetchSellerPicture('boards/a.jpg', 'a.jpg');
    expect(file?.name).toBe('a.jpg');
    expect(file?.type).toBe('image/jpeg');
  });
});
