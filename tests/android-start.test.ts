// @vitest-environment jsdom
// ADR-322: what `startAndroid` puts in place over the web app: links, sharing, a lost graphics context, held labels and
// file fields. The phone is a stand-in.
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAway } from '../src/android/away';
import { openPicker } from '../src/android/pickers';
import { startAndroid } from '../src/android/start';
import { useTouchShell } from '../src/store/touchShell';

const phone = vi.hoisted(() => ({
  calls: [] as unknown[][],
  shared: true,
}));
vi.mock('../src/android/first', () => ({
  device: {
    restored: () => Promise.resolve(false),
    openUrl: (url: string) => (phone.calls.push(['openUrl', url]), Promise.resolve()),
    share: (name: string) => (phone.calls.push(['share', name]), Promise.resolve(phone.shared)),
    shareText: (text: string) => (phone.calls.push(['shareText', text]), Promise.resolve()),
    haptic: () => {},
    onPause: () => {},
    onBack: () => {},
    setBackHandled: () => {},
  },
}));

beforeAll(async () => {
  await startAndroid();
});
beforeEach(() => {
  phone.calls.length = 0;
  phone.shared = true;
  useAway.setState({ licences: null, picture: null, bubble: null });
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});
// The Back gesture looks at the page 60 ms after a tap (`startBack`): let that run before the page is torn down.
afterAll(() => new Promise((done) => setTimeout(done, 100)));

it('marks the page as the Android app', () => {
  expect(document.documentElement.classList.contains('android')).toBe(true);
});

describe('links that would open a tab', () => {
  const follow = (html: string) => {
    document.body.innerHTML = html;
    const e = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.body.querySelector('b')!.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it('the app’s own page opens over the app', () => {
    expect(follow('<a href="/licences.html" target="_blank"><b>x</b></a>')).toBe(true);
    expect(useAway.getState().licences).toBe(`${location.origin}/licences.html`);
    expect(phone.calls).toEqual([]);
  });

  it('another site opens in the phone’s browser, over https only', () => {
    expect(follow('<a href="https://example.com/a"><b>x</b></a>')).toBe(true);
    expect(phone.calls).toEqual([['openUrl', 'https://example.com/a']]);
    expect(follow('<a href="http://example.com/a"><b>x</b></a>')).toBe(true);
    expect(phone.calls).toHaveLength(1);
  });

  it('the app’s own links without a new tab are left alone', () => {
    expect(follow('<a href="#catalog"><b>x</b></a>')).toBe(false);
    expect(useAway.getState().licences).toBeNull();
  });
});

describe('navigator.share over Android’s own', () => {
  it('can share a file, a link or a text, nothing else', () => {
    expect(navigator.canShare({ url: 'https://example.com' })).toBe(true);
    expect(navigator.canShare({ text: 'x' })).toBe(true);
    expect(navigator.canShare({ files: [] })).toBe(false);
    expect(navigator.canShare()).toBe(false);
  });

  it('hands over a file, or the text and link together; backing out is an AbortError', async () => {
    await navigator.share({ files: [new File(['x'], 'a.csv')] });
    await navigator.share({ text: 'Look', url: 'https://example.com' });
    expect(phone.calls).toEqual([
      ['share', 'a.csv'],
      ['shareText', 'Look\nhttps://example.com'],
    ]);
    phone.shared = false;
    await expect(navigator.share({ files: [new File(['x'], 'a.csv')] })).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});

it('a 3D view that lost its graphics context starts again once the app is visible', () => {
  vi.useFakeTimers();
  const restarts = () => useTouchShell.getState().viewer;
  document.body.innerHTML =
    '<div class="view three"><canvas></canvas></div><canvas id="other"></canvas>';
  const lose = (el: Element) => el.dispatchEvent(new Event('webglcontextlost'));
  const before = restarts();
  lose(document.getElementById('other')!);
  vi.advanceTimersByTime(300);
  expect(restarts()).toBe(before);

  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  lose(document.querySelector('.view.three canvas')!);
  vi.advanceTimersByTime(300);
  expect(restarts()).toBe(before);
  visibility.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(restarts()).toBe(before + 1);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(restarts()).toBe(before + 1);
  visibility.mockRestore();
});

describe('holding a label with a title', () => {
  const pointer = (el: Element, type: string, x = 40, y = 60) =>
    el.dispatchEvent(
      Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), {
        pointerType: 'touch',
        isPrimary: true,
      }),
    );
  const button = () => {
    document.body.innerHTML = '<button title=" Side panel, left ">Side…</button>';
    return document.querySelector('button')!;
  };

  it('shows the full text, and the button does nothing that time', () => {
    vi.useFakeTimers();
    const b = button();
    const run = vi.fn();
    b.onclick = run;
    pointer(b, 'pointerdown');
    vi.advanceTimersByTime(550);
    expect(useAway.getState().bubble).toEqual({ x: 40, y: 60, text: 'Side panel, left' });
    pointer(b, 'pointerup');
    b.click();
    expect(run).not.toHaveBeenCalled();
    b.click();
    expect(run).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1500);
    expect(useAway.getState().bubble).toBeNull();
  });

  it('a tap or a finger that moves away shows nothing', () => {
    vi.useFakeTimers();
    const b = button();
    pointer(b, 'pointerdown');
    pointer(b, 'pointerup');
    vi.advanceTimersByTime(600);
    pointer(b, 'pointerdown');
    pointer(b, 'pointermove', 60, 60);
    vi.advanceTimersByTime(600);
    expect(useAway.getState().bubble).toBeNull();
  });
});

describe('file fields', () => {
  const field = (accept: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    document.body.append(input);
    return input;
  };
  const tap = (el: Element) => {
    const e = new MouseEvent('click', { bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it('a picture field asks first: photo or a chosen one', () => {
    const input = field('image/png,image/jpeg');
    expect(tap(input)).toBe(true);
    expect(useAway.getState().picture).toBe(input);
  });

  it('other files are not greyed out, for that one click', () => {
    vi.useFakeTimers();
    const input = field('.glb,.csv');
    expect(tap(input)).toBe(false);
    expect(input.accept).toBe('');
    vi.runAllTimers();
    expect(input.accept).toBe('.glb,.csv');
    expect(useAway.getState().picture).toBeNull();
  });

  it.each([
    [true, 'environment'],
    [false, null],
  ])('opens Android’s picker with what it understands (camera %s)', (camera, capture) => {
    const input = field('image/png');
    let seen: [string, string | null] | undefined;
    input.click = () => void (seen = [input.accept, input.getAttribute('capture')]);
    openPicker(input, camera);
    expect(seen).toEqual(['image/*', capture]);
    expect(input.accept).toBe('image/png');
    expect(input.getAttribute('capture')).toBeNull();
  });
});
