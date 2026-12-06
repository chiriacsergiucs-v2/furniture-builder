// MU-04 (docs/research/2026-12-04-architecture-audit/migration-roadmap.md, MU-04): the ordered outline of a rendered
// panel — its headings, fold titles and fields by accessible name — for the editor characterization tests
// (tests/inspector-sections.test.tsx, tests/project-panel-sections.test.tsx). jsdom computes no layout, so the outline
// says what is in the document and in what order, never where it is drawn.
import { queryAllByRole } from '@testing-library/react';

/** The roles that make the outline: headings, named groups and landmarks, every kind of field, and buttons. */
const ROLES = [
  'heading',
  'group',
  'radiogroup',
  'region',
  'navigation',
  'tree',
  'treeitem',
  'button',
  'textbox',
  'spinbutton',
  'combobox',
  'checkbox',
  'radio',
  'switch',
  'slider',
] as const;

/**
 * One line per heading, fold title (`<summary>`, with its open state) and field, in document order:
 * `h2 Compose`, `fold Structure (open)`, `spinbutton Width`, `combobox Board [disabled]`. Hidden elements count too
 * (a closed fold keeps its fields in the document).
 */
export function outline(container: HTMLElement): string[] {
  const found = new Map<Element, string>();
  for (const role of ROLES)
    queryAllByRole(container, role, {
      hidden: true,
      name: (name, el) => {
        if (found.has(el)) return true;
        const tag = role === 'heading' ? `h${/^H(\d)$/.exec(el.tagName)?.[1] ?? '?'}` : role;
        // An unnamed group, region or navigation is a wrapper, not a section: left out.
        if ((role === 'group' || role === 'region' || role === 'navigation') && !name) return true;
        const off = (el as HTMLInputElement).disabled || el.closest('fieldset:disabled');
        found.set(el, `${tag} ${name}${off ? ' [disabled]' : ''}`.trimEnd());
        return true;
      },
    });
  for (const el of container.querySelectorAll('summary')) {
    const open = (el.parentElement as HTMLDetailsElement | null)?.open;
    found.set(el, `fold ${(el.textContent ?? '').trim()} (${open ? 'open' : 'closed'})`);
  }
  return [...found.entries()]
    .sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map(([, line]) => line);
}

/** `(max-width: Npx)` and `(min-width: Npx)` against the stubbed width, as tests/find-it/setup.tsx answers them. */
export function stubWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = ((q: string) => {
    const max = /max-width:\s*(\d+)px/.exec(q);
    const min = /min-width:\s*(\d+)px/.exec(q);
    const matches =
      (!!max || !!min) && (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]));
    return {
      matches,
      media: q,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    };
  }) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= () => {};
}
