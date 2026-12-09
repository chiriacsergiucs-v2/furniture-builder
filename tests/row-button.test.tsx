// @vitest-environment jsdom
// G-614: one RowButton for the row-button body copied in 9 UI files; its markup is the inline markup it replaced.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RowButton } from '../src/ui/controls';
import { Icon } from '../src/ui/icons';

afterEach(cleanup);

const html = (node: React.ReactElement) => {
  const { container } = render(node);
  const out = container.innerHTML;
  cleanup();
  return out;
};

describe('RowButton', () => {
  it('matches the glyph, heading and sub row', () => {
    const old = html(
      <button type="button" className="row-btn" aria-expanded={false}>
        <span className="glyph">
          <Icon name="project" />
        </span>
        <span>
          <strong>Room preset</strong>
          <span className="sub">A ready room.</span>
        </span>
        <Icon name="chevron-right" className="chev sm" />
      </button>,
    );
    expect(
      html(
        <RowButton
          icon="project"
          aria-expanded={false}
          heading="Room preset"
          sub="A ready room."
        />,
      ),
    ).toBe(old);
  });

  it('matches the picture row with a number sub line and an extra line', () => {
    const old = html(
      <button type="button" className="row-btn" disabled>
        <img className="thumb" alt="" />
        <span>
          <strong>Base: 600</strong>
          <span className="sub num">600 × 720 × 560 mm</span>
          <span className="sub">Neighbours may need moving.</span>
        </span>
        <Icon name="chevron-right" className="chev sm" />
      </button>,
    );
    expect(
      html(
        <RowButton
          disabled
          media={<img className="thumb" alt="" />}
          heading="Base: 600"
          sub="600 × 720 × 560 mm"
          subNum
        >
          <span className="sub">Neighbours may need moving.</span>
        </RowButton>,
      ),
    ).toBe(old);
  });

  it('matches the toggled row without a glyph or sub line, class kept as written', () => {
    for (const on of [true, false]) {
      const old = html(
        <button type="button" className={`row-btn ${on ? 'on' : ''}`} aria-pressed={on}>
          <span>
            <strong>Group</strong>
          </span>
          <Icon name="chevron-down" className="chev sm" />
        </button>,
      );
      expect(
        html(
          <RowButton
            className={on ? 'on' : ''}
            aria-pressed={on}
            heading="Group"
            chevron="chevron-down"
          />,
        ),
      ).toBe(old);
    }
  });
});
