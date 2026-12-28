// @vitest-environment jsdom
// The printed front view is the same whatever is selected on screen: no count card, no outline, nothing faded. Found on
// the Android emulator, where the card was printed over the cutting plan.
import 'fake-indexeddb/auto';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { buildModel } from '@furniture-builder/core/build';
import { productRoots, templates, upgradeDesign } from '@furniture-builder/core/design';
import { useDesign } from '../src/store/designStore';
import { useUi } from '../src/store/uiStore';
import { Elevation } from '../src/ui/Elevation';

afterEach(cleanup);

const drawn = (print: boolean) => {
  const { container } = render(<Elevation print={print} />);
  // The ids of patterns differ between two drawings of the same piece.
  const html = container.innerHTML.replace(/_r_\w+_/g, '');
  const card = container.querySelector('.count-stepper');
  cleanup();
  return { html, card };
};

describe('the printed front view', () => {
  it('ignores the selection and the entered space', () => {
    const d = upgradeDesign(templates[0].create());
    act(() => useDesign.setState({ design: d, model: buildModel(d) }));
    act(() => useDesign.getState().select(undefined));
    const plain = drawn(true);
    const root = productRoots(useDesign.getState().design.product)[0].root;
    act(() => useDesign.getState().select(root.id));
    expect(drawn(false).card).not.toBeNull();
    expect(drawn(true).card).toBeNull();
    expect(drawn(true).html).toBe(plain.html);
    const inner = root.kind === 'split' ? root.children[0].id : root.id;
    act(() => useUi.getState().enter(inner, d.id));
    expect(drawn(true).html).toBe(plain.html);
  });
});
