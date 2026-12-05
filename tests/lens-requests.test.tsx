// @vitest-environment jsdom
// MU-04 (AUD-011, RC-04): the `fb:lens` channel of `src/ui/CanvasEditor.tsx`. `openLens` dispatches a window event;
// a mounted `useLensRequests` receives it, and a request carries the card's block title plus a `focus` finder that
// reads the control by the text of its visible label (`controlByLabel`, the label contract of ADR-284). The channel and
// the label contract are kept as named contracts by the target (architecture-target.md section 5), so they are pinned
// here before the editor is split. Rendered directly; no store is needed.
import { useRef } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { controlByLabel, openLens, OVERVIEW, useLensRequests } from '../src/ui/CanvasEditor';
import { MmField } from '../src/ui/controls';

afterEach(cleanup);

/** What EditorWork does with a request, minus the sheet: find the control in the card's body and focus it. */
function Card({ onRequest }: { onRequest?: (tab: string) => void }) {
  const body = useRef<HTMLDivElement>(null);
  useLensRequests((req) => {
    onRequest?.(req.tab);
    const el = req.focus?.(body.current!);
    if (el) el.focus();
  });
  return (
    <div ref={body}>
      <MmField label="Width" value={800} onChange={() => {}} />
      <MmField label="Height" value={720} onChange={() => {}} />
      <label>
        Shelf count
        <input aria-label="Shelf count field" />
      </label>
      <label htmlFor="by-for">Depth by id</label>
      <input id="by-for" />
      <label>Orphan label</label>
    </div>
  );
}

describe('openLens and useLensRequests (the fb:lens channel)', () => {
  it('focuses the control named by its label text in the mounted card', () => {
    render(<Card />);
    act(() => openLens({ tab: OVERVIEW, focus: (b) => controlByLabel(b, 'Height') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Height', { selector: 'input' }));
  });

  it('a second request moves the focus to the other control', () => {
    render(<Card />);
    act(() => openLens({ tab: 'Size', focus: (b) => controlByLabel(b, 'Width') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Width', { selector: 'input' }));
    act(() => openLens({ tab: 'Size', focus: (b) => controlByLabel(b, 'Height') }));
    expect(document.activeElement).toBe(screen.getByLabelText('Height', { selector: 'input' }));
  });

  it('the handler gets the request tab; a request with no focus finder moves nothing', () => {
    const seen = vi.fn();
    render(<Card onRequest={seen} />);
    (screen.getByLabelText('Width', { selector: 'input' }) as HTMLElement).focus();
    act(() => openLens({ tab: 'Division', showDrawing: true }));
    expect(seen).toHaveBeenCalledWith('Division');
    expect(document.activeElement).toBe(screen.getByLabelText('Width', { selector: 'input' }));
  });

  it('is the window event "fb:lens": a CustomEvent with the request as detail reaches the hook', () => {
    const seen = vi.fn();
    render(<Card onRequest={seen} />);
    act(() => {
      window.dispatchEvent(new CustomEvent('fb:lens', { detail: { tab: 'Raw' } }));
    });
    expect(seen).toHaveBeenCalledWith('Raw');
  });

  it('every mounted subscriber receives the request', () => {
    const a = vi.fn();
    const b = vi.fn();
    render(
      <>
        <Card onRequest={a} />
        <Card onRequest={b} />
      </>,
    );
    act(() => openLens({ tab: 'Both' }));
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it('a request sent before the card is mounted is not kept', () => {
    const seen = vi.fn();
    act(() => openLens({ tab: 'Early' }));
    render(<Card onRequest={seen} />);
    expect(seen).not.toHaveBeenCalled();
  });

  it('an unmounted card no longer receives requests', () => {
    const seen = vi.fn();
    const view = render(<Card onRequest={seen} />);
    view.unmount();
    act(() => openLens({ tab: 'Late' }));
    expect(seen).not.toHaveBeenCalled();
  });

  it('calls the latest handler after a re-render, without subscribing again', () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<Card onRequest={first} />);
    view.rerender(<Card onRequest={second} />);
    act(() => openLens({ tab: 'Now' }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('Now');
  });
});

describe('controlByLabel (the label contract)', () => {
  function body() {
    return render(<Card />).container.firstElementChild as HTMLElement;
  }

  it('finds the control a label names through for/id (MmField)', () => {
    expect(controlByLabel(body(), 'Width')).toBe(
      screen.getByLabelText('Width', { selector: 'input' }),
    );
  });

  it('finds the control through for/id on a plain label', () => {
    expect(controlByLabel(body(), 'Depth by id')).toBe(document.getElementById('by-for'));
  });

  it('finds the input inside a wrapping label, matching the label text exactly', () => {
    expect(controlByLabel(body(), 'Shelf count')).toBe(screen.getByLabelText('Shelf count field'));
  });

  it('is null for a label with no control, and for text that is not a label', () => {
    const b = body();
    expect(controlByLabel(b, 'Orphan label')).toBeNull();
    expect(controlByLabel(b, 'Nothing like it')).toBeNull();
  });

  it('compares the trimmed text of the whole label, not a part of it', () => {
    const b = body();
    expect(controlByLabel(b, 'Wid')).toBeNull();
    expect(controlByLabel(b, ' Width ')).toBeNull();
  });
});
