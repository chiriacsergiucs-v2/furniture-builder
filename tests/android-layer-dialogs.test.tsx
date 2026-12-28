// @vitest-environment jsdom
// ADR-322: the Android layer's menu, lists and measure read-out over a stand-in for the phone. The buttons, stores and
// the drawing's zoom are the real ones; what reaches the phone is noted.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdjustBar } from '../src/android/AdjustBar';
import { AndroidLayer } from '../src/android/AndroidLayer';
import { useAway } from '../src/android/away';
import { templates } from '@furniture-builder/core/design';
import { useDesign } from '../src/store/designStore';
import { useTouchShell } from '../src/store/touchShell';
import { useUi } from '../src/store/uiStore';

const phone = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../src/android/first', () => ({
  device: {
    haptic: (kind: string) => phone.calls.push(['haptic', kind]),
    setFullScreen: (on: boolean) => phone.calls.push(['full', on]),
    openUrl: (url: string) => (phone.calls.push(['openUrl', url]), Promise.resolve()),
  },
  PUBLIC_URL: 'https://example.com/app/',
  sayFailed: () => {},
}));
vi.mock('../src/android/incoming', () => ({ afterStart: () => Promise.resolve() }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x = 0,
        public y = 0,
      ) {}
      matrixTransform() {
        return this;
      }
    },
  );
});

const st = () => useDesign.getState();
const shell = () => useTouchShell.getState();
const dialog = { hidden: true } as const;
const button = (name: string | RegExp) => screen.getByRole('button', { name, ...dialog });
const click = (name: string | RegExp) => fireEvent.click(button(name));

beforeEach(() => {
  phone.calls.length = 0;
  location.hash = '#editor';
  act(() => {
    st().load(templates.find((d) => d.id === 'wardrobe')!.create());
    st().select(undefined);
    useUi.getState().setMode('compose');
    useTouchShell.setState({ zoom: {}, full: false, look: false, view: 'front' });
    useAway.setState({ measure: null, under: null, licences: null, picture: null, bubble: null });
  });
  document.body.innerHTML = `
    <div class="work"><div class="stage"><div class="stage-tools"></div></div></div>
    <svg data-drawing="front:d" data-base="0 -2000 2000 2000"></svg>`;
  const svg = document.querySelector<SVGSVGElement>('svg[data-drawing]')!;
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 500 }) as DOMRect;
  svg.getClientRects = () => [{}] as never;
  svg.getScreenCTM = () => ({}) as never;
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  document.documentElement.className = '';
});

describe('the drawing tools', () => {
  const open = () => {
    render(<AndroidLayer />);
    click(/^Drawing tools/);
  };

  it('zoom and pan by button; panning waits for a zoom', () => {
    open();
    expect(button('Look further left')).toHaveProperty('disabled', true);
    click('Zoom in');
    expect(shell().zoom['front:d']).toEqual({ k: 1.5, cx: 1000, cy: -1000 });
    click('Look further right');
    expect(shell().zoom['front:d']!.cx).toBeGreaterThan(1000);
    click('Show the whole drawing');
    expect(shell().zoom['front:d']).toBeUndefined();
  });

  it('Look only and Measure show on the tools button while on', () => {
    open();
    click(/^Look only/);
    expect(shell().look).toBe(true);
    expect(document.documentElement.classList.contains('fb-look')).toBe(true);
    expect(button('Drawing tools: Look only is on')).toBeTruthy();
    click('Drawing tools: Look only is on');
    click('Measure between two points');
    expect(useAway.getState().measure).toEqual({ key: '', points: [] });
    expect(button('Drawing tools: Look only and Measure are on')).toBeTruthy();
  });

  it('full screen is told to the phone and ends when the editor is left', () => {
    render(<AndroidLayer />);
    click('Full screen');
    expect(phone.calls).toContainEqual(['full', true]);
    expect(document.documentElement.classList.contains('fb-full')).toBe(true);
    act(() => {
      location.hash = '#catalog';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(shell().full).toBe(false);
  });

  it('the rest of the design fades by steps once something is selected', () => {
    act(() => st().select(null));
    open();
    const look = useUi.getState().focusLook;
    click(/^Everything else:/);
    expect(useUi.getState().focusLook).not.toBe(look);
  });

  it('AR opens the published web app with the design in the link', async () => {
    open();
    await act(async () => click('View in AR with the web app'));
    await vi.waitFor(() => expect(phone.calls.some((c) => c[0] === 'openUrl')).toBe(true));
    const url = String(phone.calls.find((c) => c[0] === 'openUrl')![1]);
    expect(url.startsWith('https://example.com/app/#open=')).toBe(true);
  });
});

describe('the measure read-out', () => {
  const measure = (points: { x: number; y: number }[], key = 'front:d') => {
    render(<AndroidLayer />);
    act(() => useAway.setState({ measure: { key, points } }));
    return () => document.querySelector('.android-measured span')!.textContent;
  };

  it('says what to tap, then the distance across and up, and Done ends it', () => {
    const text = measure([]);
    expect(text()).toBe('Tap the first point');
    act(() => useAway.setState({ measure: { key: 'front:d', points: [{ x: 0, y: 0 }] } }));
    expect(text()).toBe('Tap the second point');
    act(() =>
      useAway.setState({
        measure: {
          key: 'front:d',
          points: [
            { x: 0, y: 0 },
            { x: 300, y: -400 },
          ],
        },
      }),
    );
    expect(text()).toBe('Across 300 · Up 400 · Direct 500 mm');
    expect(document.querySelector('.android-measure line')).toBeTruthy();
    click('Done');
    expect(useAway.getState().measure).toBeNull();
  });

  it('on the plan the second size is the depth', () => {
    const text = measure(
      [
        { x: 0, y: 0 },
        { x: 30, y: 40 },
      ],
      'plan:p',
    );
    expect(text()).toBe('Across 30 · Deep 40 · Direct 50 mm');
  });

  it('starts over after an edit, and ends with another view or mode', () => {
    measure([{ x: 0, y: 0 }]);
    act(() => st().select(null));
    act(() => st().resizePiece('width', 1300));
    expect(useAway.getState().measure).toEqual({ key: '', points: [] });
    act(() => shell().setView('3d'));
    expect(useAway.getState().measure).toBeNull();
    act(() => useAway.setState({ measure: { key: '', points: [] } }));
    act(() => useUi.getState().setMode('build'));
    expect(useAway.getState().measure).toBeNull();
  });
});

describe('the layer’s dialogs', () => {
  it('a choice from what lies under a long press runs and closes the list', () => {
    render(<AndroidLayer />);
    const choose = vi.fn();
    act(() => useAway.setState({ under: [{ label: 'Shelf 2', selected: true, choose }] }));
    expect(button('Shelf 2').getAttribute('aria-current')).toBe('true');
    click('Shelf 2');
    expect(choose).toHaveBeenCalledOnce();
    expect(useAway.getState().under).toBeNull();
  });

  it.each([
    ['Take a photo', 'environment'],
    ['Choose a picture', null],
  ])('%s opens the picker for the tapped field', (name, capture) => {
    render(<AndroidLayer />);
    const input = document.createElement('input');
    input.type = 'file';
    let seen: string | null | undefined;
    input.click = () => void (seen = input.getAttribute('capture'));
    act(() => useAway.setState({ picture: input }));
    click(name);
    expect(seen).toBe(capture);
    expect(useAway.getState().picture).toBeNull();
  });

  it('the licences page shows over the app, and what a step did is said', () => {
    render(<AndroidLayer />);
    act(() => useAway.setState({ licences: 'https://example.com/licences.html', said: '590 mm' }));
    expect(screen.getByTitle('Third-party licences').getAttribute('src')).toBe(
      'https://example.com/licences.html',
    );
    expect(screen.getAllByRole('status').some((s) => s.textContent === '590 mm')).toBe(true);
  });

  it('the drag’s value floats above the finger, below it near the top', () => {
    render(<AndroidLayer />);
    const top = () => document.querySelector<HTMLElement>('.android-bubble')!.style.top;
    act(() => useAway.setState({ bubble: { x: 100, y: 300, text: '600 mm' } }));
    expect(top()).toBe('210px');
    act(() => useAway.setState({ bubble: { x: 100, y: 50, text: '600 mm' } }));
    expect(top()).toBe('120px');
  });

  it('a refused change buzzes; a selection ticks', () => {
    render(<AndroidLayer />);
    act(() => st().select(null));
    expect(phone.calls).toContainEqual(['haptic', 'tick']);
    act(() => useUi.getState().setNotice({ ok: false, text: 'no' }));
    expect(phone.calls).toContainEqual(['haptic', 'reject']);
  });
});

describe('holding a step button of the adjust row', () => {
  const width = () => st().model.bounds.w;
  const hold = (b: HTMLElement) => {
    b.setPointerCapture = () => {};
    b.getBoundingClientRect = () => ({ left: 0, right: 40, top: 0, bottom: 40 }) as DOMRect;
    fireEvent(
      b,
      Object.assign(new MouseEvent('pointerdown', { bubbles: true }), {
        isPrimary: true,
        pointerId: 1,
      }),
    );
  };
  const start = () => {
    vi.useFakeTimers();
    act(() => st().select(null));
    render(<AdjustBar />);
    return button('Width: smaller by 10 mm');
  };
  afterEach(() => vi.useRealTimers());

  it('adds the steps up and makes them as one change on release', () => {
    const b = start();
    const was = width();
    hold(b);
    act(() => void vi.advanceTimersByTime(420 + 357));
    expect(width()).toBe(was);
    expect(screen.getByRole('textbox', { name: 'Width' })).toHaveProperty('value', `${was - 30}`);
    fireEvent.pointerUp(b);
    expect(width()).toBe(was - 30);
    act(() => st().undo());
    expect(width()).toBe(was);
  });

  it('sliding off the button, or the app leaving the screen, drops the hold', () => {
    const b = start();
    const was = width();
    hold(b);
    fireEvent(b, new MouseEvent('pointermove', { bubbles: true, clientX: 200, clientY: 20 }));
    fireEvent.pointerUp(b);
    hold(b);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    act(() => void vi.advanceTimersByTime(2000));
    fireEvent.pointerUp(b);
    expect(width()).toBe(was);
  });
});
