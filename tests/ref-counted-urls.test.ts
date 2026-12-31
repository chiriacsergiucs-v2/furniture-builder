// ADR-048, ADR-146: `hold` keeps the object URLs a view still shows alive while it loads the next set.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { refCountedUrls } from '../src/store/refCountedUrls';

afterEach(() => vi.restoreAllMocks());

describe('refCountedUrls().hold', () => {
  it('keeps a cached URL after its view releases it, until the hold is released', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const load = vi.fn(async (key: string) => `blob:${key}`);
    const cache = refCountedUrls(load);
    await cache.acquire('a', 'a');
    const letGo = cache.hold(['a', 'never-loaded']);
    cache.release('a');
    expect(revoke).not.toHaveBeenCalled();
    // Still cached: the next view gets it without loading again.
    expect(await cache.acquire('a', 'a')).toBe('blob:a');
    cache.release('a');
    expect(load).toHaveBeenCalledTimes(1);
    letGo();
    expect(revoke.mock.calls).toEqual([['blob:a']]);
  });
});
