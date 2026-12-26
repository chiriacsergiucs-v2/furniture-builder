// @vitest-environment jsdom
// The on/off device choices made with createDeviceFlag keep their localStorage keys and words, so a choice stored by
// an earlier version is still read.
import { cleanup, renderHook, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

/** The module as a fresh visit loads it, after `stored` is put under `key`. */
async function visit<T>(load: () => Promise<T>, key: string, stored: string | null): Promise<T> {
  vi.resetModules();
  localStorage.clear();
  if (stored !== null) localStorage.setItem(key, stored);
  return load();
}

const solid = () => import('../src/store/useSolidWalls');
const flags = [
  {
    name: 'New-piece wizard',
    key: 'fb:newWizard',
    load: async () => (await import('../src/store/useNewWizard')).useNewWizard,
  },
  {
    name: 'drawer groups',
    key: 'fb:drawerGroups',
    load: async () => (await import('../src/store/useDrawerGroups')).useDrawerGroups,
  },
  {
    name: 'plan snap',
    key: 'fb:plan-snap',
    load: async () => (await import('../src/store/useSnap')).useSnap,
  },
];

describe.each(flags)('$name ($key)', ({ key, load }) => {
  it('starts on, reads "off", and writes "off" and "on"', async () => {
    for (const [stored, on] of [
      [null, true],
      ['off', false],
      ['on', true],
      ['other', true],
    ] as const) {
      const useFlag = await visit(load, key, stored);
      expect(renderHook(() => useFlag()).result.current[0]).toBe(on);
    }
    const useFlag = await visit(load, key, null);
    const hook = renderHook(() => useFlag());
    act(() => hook.result.current[1](false));
    expect(hook.result.current[0]).toBe(false);
    expect(localStorage.getItem(key)).toBe('off');
    act(() => hook.result.current[1](true));
    expect(localStorage.getItem(key)).toBe('on');
  });
});

describe('solid walls (fb:solid-walls)', () => {
  it('starts see-through, reads "yes", and writes "yes" and "no"', async () => {
    for (const [stored, on] of [
      [null, false],
      ['yes', true],
      ['no', false],
      ['on', false],
    ] as const) {
      const m = await visit(solid, 'fb:solid-walls', stored);
      expect(renderHook(() => m.useSolidWalls()).result.current).toBe(on);
    }
    const m = await visit(solid, 'fb:solid-walls', null);
    const hook = renderHook(() => m.useSolidWalls());
    act(() => m.setSolidWalls(true));
    expect(hook.result.current).toBe(true);
    expect(localStorage.getItem('fb:solid-walls')).toBe('yes');
    act(() => m.setSolidWalls(false));
    expect(localStorage.getItem('fb:solid-walls')).toBe('no');
  });
});

describe('blocked storage', () => {
  it('gives the fallback and keeps a choice for this visit', async () => {
    vi.resetModules();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { useSnap } = await import('../src/store/useSnap');
    const hook = renderHook(() => useSnap());
    expect(hook.result.current[0]).toBe(true);
    act(() => hook.result.current[1](false));
    expect(hook.result.current[0]).toBe(false);
  });
});
