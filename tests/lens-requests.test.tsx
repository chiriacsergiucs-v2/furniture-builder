// @vitest-environment jsdom
// MU-04 part B (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04; finding AUD-011;
// architecture-target.md section 5): the `fb:lens` channel is a named contract the target keeps. These tests pin it as
// it is TODAY: `openLens` (src/ui/drawingTools.ts) dispatches a window event that a mounted `useLensRequests` hears,
// and `EditorWork` answers it on a phone by opening the editor sheet and focusing the control the request names
// (ADR-284, ADR-312: the one phone editor; the canvas editor's flag is gone).
//
// Browser only (not pinned here): EditorWork focuses only a control that is shown (`offsetParent !== null` for the
// panel and the control) and scrolls the panel to the block first (scrollToBlock reads getBoundingClientRect). jsdom
// has no layout, so `offsetParent` is stubbed below to the parent element; whether the control is really visible and
// where the panel scrolls stays with the browser record of MU-06.
import 'fake-indexeddb/auto';
// The full drawer (the old side of drawer groups, ADR-313): these checks find its blocks. Set before the app's modules
// load, since the flag is read once.
vi.hoisted(() => localStorage.setItem('fb:drawerGroups', 'off'));
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { templates } from '../src/core/design';
import { useDesign } from '../src/store/designStore';
import { takeKeepSheetClosed, useUi } from '../src/store/uiStore';
import { controlByLabel, openLens, OVERVIEW, useLensRequests } from '../src/ui/drawingTools';
import { EditorWork } from '../src/ui/shell/EditorWork';

vi.mock('../src/viewer/Viewer3D', () => ({ default: () => <div data-testid="viewer3d" /> }));

type Req = Parameters<typeof openLens>[0];

describe('the fb:lens channel (MU-04)', () => {
  afterEach(cleanup);

  it('openLens is a window CustomEvent named fb:lens that carries the request as its detail', () => {
    const seen: Event[] = [];
    const on = (e: Event) => seen.push(e);
    window.addEventListener('fb:lens', on);
    const req: Req = { tab: 'Division', showDrawing: true };
    openLens(req);
    window.removeEventListener('fb:lens', on);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBeInstanceOf(CustomEvent);
    expect((seen[0] as CustomEvent).detail).toBe(req);
  });

  it('a mounted useLensRequests hears each request, with the latest callback, and stops when unmounted', () => {
    const calls: string[] = [];
    const { rerender, unmount } = renderHook(
      ({ tag }: { tag: string }) => useLensRequests((r) => calls.push(`${tag}:${r.tab}`)),
      { initialProps: { tag: 'first' } },
    );
    openLens({ tab: OVERVIEW });
    rerender({ tag: 'second' });
    openLens({ tab: 'Contents' });
    unmount();
    openLens({ tab: 'Division' });
    expect(calls).toEqual(['first:', 'second:Contents']);
  });

  it('a request is not queued: one made before the hook mounts is lost', () => {
    const calls: string[] = [];
    openLens({ tab: 'Contents' });
    renderHook(() => useLensRequests((r) => calls.push(r.tab)));
    expect(calls).toEqual([]);
  });

  it('openLens then a mounted listener focuses the control its request names (controlByLabel)', () => {
    function Panel() {
      const [body, setBody] = useState<HTMLElement | null>(null);
      useLensRequests((r) => r.focus?.(body!)?.focus());
      return (
        <div ref={setBody}>
          <label htmlFor="w">Width</label>
          <input id="w" />
          <label>
            Height
            <input />
          </label>
        </div>
      );
    }
    render(<Panel />);
    act(() => openLens({ tab: OVERVIEW, focus: (b) => controlByLabel(b, 'Width') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Width'));
    act(() => openLens({ tab: OVERVIEW, focus: (b) => controlByLabel(b, 'Height') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Height'));
    // A label that is not there names nothing; the focus stays.
    act(() => openLens({ tab: OVERVIEW, focus: (b) => controlByLabel(b, 'Depth') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Height'));
  });
});

describe('EditorWork answers fb:lens on a phone (MU-04, ADR-312)', () => {
  const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent');
  // The screen width the media queries answer for: a phone unless a test sets a desktop.
  let screenW = 390;
  const stop = () => {
    const main = screen.getByRole('main');
    if (main.classList.contains('sheet-full')) return 'full';
    return main.classList.contains('sheet-open') ? 'half' : 'peek';
  };
  const widthField = () => controlByLabel(document.body, 'Width');
  const askWidth = () =>
    act(() => openLens({ tab: OVERVIEW, focus: (b) => controlByLabel(b, 'Width') }));
  const renderEditor = () =>
    render(
      <EditorWork active onRender={() => {}} onCatalog={() => {}} onWizardToProject={() => {}} />,
    );

  beforeEach(() => {
    screenW = 390;
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => screenW });
    window.matchMedia = ((q: string) => {
      const max = /max-width:\s*(\d+)px/.exec(q);
      const min = /min-width:\s*(\d+)px/.exec(q);
      const matches =
        (!!max || !!min) &&
        (!max || screenW <= Number(max[1])) &&
        (!min || screenW >= Number(min[1]));
      return { matches, media: q, addEventListener() {}, removeEventListener() {} };
    }) as never;
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = (() => null) as never;
    Element.prototype.scrollIntoView ??= () => {};
    // No layout in jsdom: offsetParent is always null there, which EditorWork reads as "not shown yet".
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get(this: HTMLElement) {
        return this.parentElement;
      },
    });
    takeKeepSheetClosed();
    // The first-run hints are an open dialog; they are done here so nothing else is open.
    localStorage.setItem('fb:canvas-coach', 'done');
    useUi.setState({ mode: 'compose', sheetAsk: null });
    act(() => useDesign.getState().load(templates.find((x) => x.id === 'sideboard')!.create()));
  });
  afterEach(() => {
    cleanup();
    if (offsetParent) Object.defineProperty(HTMLElement.prototype, 'offsetParent', offsetParent);
    localStorage.clear();
  });

  it('a request opens the sheet to half and focuses the named field', async () => {
    renderEditor();
    // A size tag on the drawing selects the whole piece first (src/ui/Elevation.tsx, wholeTag).
    act(() => useDesign.getState().select(null));
    expect(stop()).toBe('peek');
    expect(widthField()).not.toBeNull();
    askWidth();
    expect(stop()).toBe('half');
    await waitFor(() => expect(document.activeElement).toBe(widthField()));
  });

  it('showDrawing lowers a full sheet to half; without it a full sheet stays full', () => {
    renderEditor();
    act(() => useUi.getState().askSheet('full'));
    act(() => openLens({ tab: 'Division' }));
    expect(stop()).toBe('full');
    act(() => openLens({ tab: 'Division', showDrawing: true }));
    expect(stop()).toBe('half');
  });

  it('a desktop ignores the request (no stop change, no focus): its panel is always open', async () => {
    screenW = 1280;
    renderEditor();
    act(() => useDesign.getState().select(null));
    expect(widthField()).not.toBeNull();
    askWidth();
    expect(stop()).toBe('peek');
    // Give the frames EditorWork would have used a chance to run.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(document.activeElement).not.toBe(widthField());
  });
});
