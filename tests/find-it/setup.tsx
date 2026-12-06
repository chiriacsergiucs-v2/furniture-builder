// Find-it acceptance in jsdom (ADR-108): render the bare app at a phone or desktop width and find features by role
// and visible text only. jsdom applies no CSS, so layout is not checked here; an ADR that changes layout or CSS, or
// touches the 3D view or Move mode, uses `- Acceptance: browser` (`tools/<area>/find-it.mjs`) instead.
//
// Review rules (ADR-224):
// - Every test runs at both widths, 390 and 1280 px (`describe.each(WIDTHS)`, CLAUDE.md R3, ADR-108).
// - Find by role, accessible name and visible text (`getByRole`, `within`, `getByText`), never by class name:
//   `querySelector` and `querySelectorAll` are refused by ESLint under `tests/find-it/`. When a thing has no role or
//   name, give the component an accessible name (through `t()`, with its Russian entry) instead.
// - Shared steps (`addPiece`, `projectWithTwoPieces`, `selectRows`, `openMore`, `openMenu`, `openSheet`, `startNew`,
//   `startNewWith`, `retype`, `step`, `openCatalog`) live here;
//   import them instead of copying them into a test file.
import 'fake-indexeddb/auto';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import Dexie from 'dexie';
import { act, cleanup, configure, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, vi } from 'vitest';

// Pages and dialogs load on first use (React.lazy, ADR-222): in a test the first visit compiles the page's modules and
// renders it after the click returns, so the find-by waits allow 10 s instead of 1 s.
configure({ asyncUtilTimeout: 10000 });

export const PHONE_WIDTH = 390;
export const DESKTOP_WIDTH = 1280;
export const WIDTHS = [DESKTOP_WIDTH, PHONE_WIDTH] as const;

// The 3D viewer needs WebGL; it is lazy (ADR-014) and stands in as an empty box here.
vi.mock('../../src/viewer/Viewer3D', () => ({ default: () => <div data-testid="viewer3d" /> }));

/** `(max-width: Npx)` and `(min-width: Npx)` against `window.innerWidth`; anything else does not match. */
function matches(q: string) {
  const w = window.innerWidth;
  const max = /max-width:\s*(\d+)px/.exec(q);
  const min = /min-width:\s*(\d+)px/.exec(q);
  if (!max && !min) return false;
  return (!max || w <= Number(max[1])) && (!min || w >= Number(min[1]));
}

function stubBrowser(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: width < 500 ? 844 : 900,
  });
  window.matchMedia = (q: string) =>
    ({
      matches: matches(q),
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= () => {};
  window.scrollTo = () => {};
  // No canvas in jsdom: pictures and thumbnails drawn on a canvas stay blank.
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  const d = HTMLDialogElement.prototype;
  d.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.show ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  d.close ??= function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

/** Stops the autosave started by the last `renderApp`, so an earlier test's saver never runs on. */
let stopAutosave: (() => void) | undefined;

afterEach(() => {
  stopAutosave?.();
  stopAutosave = undefined;
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * The device flags whose old side a test can still ask for (AUD-021, MU-05). Each one's new side is the app's
 * default; the old side stays reachable from More, so it stays tested by explicit opt-in until the user decides which
 * side stays (MU-26 to MU-28). The canvas editor's flag went when the two phone editors became one (ADR-312).
 * - `catalogFinder`: the grouped catalog page in place of the catalog finder (ADR-291).
 * - `newWizard`: the step-by-step New-piece wizard in place of the one form (ADR-310).
 */
const OLD_SIDE = {
  catalogFinder: 'fb:catalogFinder',
  newWizard: 'fb:newWizard',
} as const;
export type OldSide = keyof typeof OLD_SIDE;

export interface RenderOptions {
  /** The flags set to their old side before the app loads, as the More switch does; none by default. */
  old?: readonly OldSide[];
  /**
   * Keep the phone editor's first-run hints (ADR-289, ADR-312) on the first visit. Off by default: they are an open
   * dialog over the editor, and the tests written for the sheet editor (which had none until ADR-312) look for their
   * own dialog by role; `tests/find-it/one-phone-editor.test.tsx` checks the hints with `hints: true`.
   */
  hints?: boolean;
  /** Seeds the device (localStorage, the fresh IndexedDB) after storage is reset and before the app's modules load. */
  seed?: () => void | Promise<void>;
  /**
   * Keep drawer groups on (ADR-313, the app's default). Off by default here: the tests written before them find every
   * block of the full drawer, the old side behind More; `tests/find-it/drawer-groups.test.tsx` passes `true`.
   */
  drawerGroups?: boolean;
}

/**
 * The bare app at `width`: fresh modules, storage and URL, so each run starts as a first visit. The UI is the app's
 * default (no device flag set) unless `options.old` names a flag to set to its old side.
 */
export async function renderApp(width: number, options: RenderOptions = {}) {
  stubBrowser(width);
  globalThis.indexedDB = new IDBFactory();
  Dexie.dependencies.indexedDB = globalThis.indexedDB;
  Dexie.dependencies.IDBKeyRange = IDBKeyRange;
  window.history.replaceState(null, '', '/');
  vi.resetModules();
  for (const flag of options.old ?? []) localStorage.setItem(OLD_SIDE[flag], 'off');
  if (!options.hints) localStorage.setItem('fb:canvas-coach', 'done');
  if (!options.drawerGroups) localStorage.setItem('fb:drawerGroups', 'off');
  await options.seed?.();
  // The languages stored on the device (ADR-153, ADR-157), read before the app's modules, and the chosen language's
  // dictionary loaded before them (ADR-229), as main.tsx does.
  const { langReady } = await import('../../src/langInit');
  await langReady;
  const { App } = await import('../../src/ui/App');
  const { startAutosave } = await import('../../src/store/autosave');
  const user = userEvent.setup();
  const view = render(<App />);
  // The start-up reopen and the autosave, started after the app as main.tsx does (MU-12).
  act(() => {
    stopAutosave = startAutosave();
  });
  return { user, ...view };
}

/**
 * The project's Pieces list (ADR-160): while one piece is selected it gives way to "All pieces (N)", which is tapped
 * here to bring it back (that clears the selection).
 */
export async function piecesList(
  user: ReturnType<typeof userEvent.setup>,
  panel: HTMLElement,
): Promise<HTMLElement> {
  const all = within(panel).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
  if (all) await user.click(all);
  return within(panel).getByRole('list', { name: 'Pieces' });
}

type User = ReturnType<typeof userEvent.setup>;

/** Closes the phone editor's first-run hints (ADR-289, ADR-312) with Skip when they show; nothing otherwise. */
export async function skipHints(user: User) {
  const hints = screen.queryByRole('dialog', { name: 'Getting started' });
  if (!hints) return;
  await user.click(within(hints).getByRole('button', { name: 'Skip' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Getting started' })).toBeNull());
}

/** The editor's Compose panel (the bottom sheet on a phone). */
export const composePanel = () => screen.getByRole('complementary', { name: 'Compose' });

/**
 * Phones: opens the Compose bottom sheet from its peek row, the panel's first button that expands (the peek reads
 * the project or the selection, so it has no fixed name). Already open, or on a desktop: nothing to do.
 */
export async function openSheet(user: User, panel: HTMLElement = composePanel()) {
  // `hidden` only skips the visibility check per button (slow in jsdom); the peek row is never hidden.
  const peek = within(panel)
    .getAllByRole('button', { hidden: true })
    .find((b) => b.hasAttribute('aria-expanded'));
  if (peek?.getAttribute('aria-expanded') === 'false') await user.click(peek);
}

/**
 * Compose › Add a piece: picks the first item named `name` (typing `search` first when given) and places it to the
 * right when asked. Brings the Pieces list back first, since a selected piece hides it (ADR-160).
 */
export async function addPiece(
  user: User,
  name: RegExp = /Base cabinet, doors: 1 door/,
  search?: string,
) {
  const side = composePanel();
  const all = within(side).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
  if (all) await user.click(all);
  await user.click(within(side).getByRole('button', { name: 'Add a piece' }));
  const list = await screen.findByRole('dialog', { name: 'Add a piece' });
  if (search !== undefined)
    await user.type(within(list).getByRole('searchbox', { name: 'Search the items' }), search);
  await user.click(within(list).getAllByRole('button', { name })[0]);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a piece' })).toBeNull());
  const place = screen.queryByRole('button', { name: 'Place to the right' });
  if (place) await user.click(place);
}

/** ⋯ › New…: opens the "Start something new" dialog. */
export async function startNew(user: User) {
  await user.click(screen.getByLabelText('More'));
  await user.click(await screen.findByRole('button', { name: /New…/ }));
  return screen.findByRole('dialog', { name: 'Start something new' });
}

/** ⋯ › New… › the row matching `row`: opens the dialog named `title`. */
export async function startNewWith(user: User, row: RegExp, title: string) {
  const start = await startNew(user);
  await user.click(within(start).getByRole('button', { name: row }));
  return screen.findByRole('dialog', { name: title });
}

/** The dialog's field with this label, typed over. */
export async function retype(user: User, dlg: HTMLElement, label: string, value: string) {
  const input = within(dlg).getByLabelText(label);
  await user.clear(input);
  if (value) await user.type(input, value);
  return input as HTMLInputElement;
}

/** The button `name` in the dialog's step list `list`. */
export const step = (dlg: HTMLElement, list: string, name: string) =>
  within(within(dlg).getByRole('list', { name: list })).getByRole('button', { name });

/** The top bar's Catalog tab. */
export async function openCatalog(user: User) {
  await user.click((await screen.findAllByRole('link', { name: /^(Catalog|Каталог)/ }))[0]);
  return screen.findByRole('heading', { level: 1, name: /^(Catalog|Каталог)$/ });
}

/** Bare app → ⋯ › New… › Project with several pieces → Compose, with two base cabinets. */
export async function projectWithTwoPieces(user: User) {
  await user.click(screen.getByLabelText('More'));
  await user.click(await screen.findByRole('button', { name: /New…/ }));
  const dlg = await screen.findByRole('dialog', { name: 'Start something new' });
  await user.click(within(dlg).getByRole('button', { name: /Project with several pieces/ }));
  await user.click(await screen.findByRole('radio', { name: 'Compose' }));
  for (let i = 0; i < 2; i++) {
    await user.click(await screen.findByRole('button', { name: 'Add a piece' }));
    const list = await screen.findByRole('dialog', { name: 'Add a piece' });
    await user.click(within(list).getAllByRole('button', { name: /Base cabinet, doors/ })[0]);
  }
}

/**
 * Selects the rows `which` of the Pieces list. `multi` (the default): the Select switch on and exactly those rows
 * pressed; otherwise the switch off and a tap on the first of them.
 */
export async function selectRows(user: User, which: number[], multi = true) {
  const side = composePanel();
  const all = within(side).queryByRole('button', { name: /^All pieces \(\d+\)$/ });
  if (all) await user.click(all);
  const sw = within(side).getByRole('checkbox', { name: 'Select' }) as HTMLInputElement;
  if (sw.checked !== multi) await user.click(sw);
  const rows = within(within(side).getByRole('list', { name: 'Pieces' })).getAllByRole('button');
  if (!multi) return user.click(rows[which[0]]);
  for (let i = 0; i < rows.length; i++)
    if ((rows[i].getAttribute('aria-pressed') === 'true') !== which.includes(i))
      await user.click(rows[i]);
}

/** Projects › Create a new project named `name`, then waits for the editor. */
export async function newProjectNamed(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  const box = within(create).getByRole('textbox');
  await user.clear(box);
  await user.type(box, name);
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  await screen.findByRole('complementary', { name: 'Compose' });
}

/** The Projects place (a link in the nav, or a button on the bar). */
export async function toProjects(user: User) {
  await user.click(
    screen
      .queryAllByRole('link', { name: 'Projects' })
      .concat(screen.queryAllByRole('button', { name: 'Projects' }))[0],
  );
  await screen.findByRole('main', { name: 'Projects' });
}

/**
 * Bare app → Create a new project → Add a piece `search` (the first match, placed to the right when asked) → Add the
 * room. Returns the Compose panel, with the sheet open on a phone.
 */
export async function projectWithRoom(user: User, search = 'Sideboard') {
  await user.click(await screen.findByRole('button', { name: 'Create a new project' }));
  const create = await screen.findByRole('dialog');
  await user.click(within(create).getByRole('button', { name: 'Create project' }));
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  await openSheet(user, panel);
  await user.click(within(panel).getByRole('button', { name: 'Add a piece' }));
  const dlg = await screen.findByRole('dialog', { name: 'Add a piece' });
  await user.type(within(dlg).getByRole('searchbox', { name: 'Search the items' }), search);
  await user.click(within(dlg).getAllByRole('button', { name: new RegExp(search) })[0]);
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a piece' })).toBeNull());
  const place = screen.queryByRole('button', { name: 'Place to the right' });
  if (place) await user.click(place);
  await openSheet(user, panel);
  await roomMode(user);
  await user.click(await screen.findByRole('button', { name: 'Add the room' }));
  await openSheet(user, panel);
  return panel;
}

/**
 * Room mode (N474): the Compose panel's Room switch, turned on or off. On, the panel shows only the room; off, it
 * shows the pieces and no room field.
 */
export async function roomMode(user: User, on = true) {
  const panel = await screen.findByRole('complementary', { name: 'Compose' });
  const btn = within(panel).getByRole('button', { name: 'Room' });
  if ((btn.getAttribute('aria-pressed') === 'true') !== on) await user.click(btn);
}

/** Opens the app's More menu (⋯), or the control labelled `name`. */
export async function openMore(user: User, name: RegExp | string = /^More$/) {
  await user.click(screen.getByLabelText(name));
}

/** Goes ⋯ › Information and guides › Gaps (the Gaps page is reached from Information) and returns the Gaps page. */
export async function openGaps(user: User) {
  await openMore(user);
  await user.click(screen.getByRole('button', { name: /^Information and guides/ }));
  const info = await screen.findByRole('main', { name: 'Information and guides' });
  await user.click(within(info).getByRole('button', { name: /^Gaps/ }));
  return screen.findByRole('main', { name: 'Gaps' });
}

/** Opens a card's More actions menu and returns it. */
export async function openMenu(user: User, card: HTMLElement) {
  await user.click(within(card).getByRole('button', { name: 'More actions' }));
  return screen.findByRole('group', { name: 'More actions' });
}

/** The printed sheet, once a print has drawn it: hidden from screen readers, so found with `hidden`. */
export const printedSheet = () =>
  waitFor(() => {
    const [sheet] = hiddenLabelled(document.body, 'region', 'Printed sheet');
    expect(sheet).toBeTruthy();
    return sheet;
  });

/**
 * The parts hidden from screen readers (`aria-hidden`: the printed sheet, the plan's drawn layers) with `role` and the
 * label `label`. Testing Library gives a hidden element no accessible name, so its label attribute is read instead.
 */
export function hiddenLabelled(container: HTMLElement, role: string, label: string | RegExp) {
  return within(container)
    .queryAllByRole(role, { hidden: true })
    .filter((e) => {
      const l = e.getAttribute('aria-label') ?? '';
      return typeof label === 'string' ? l === label : label.test(l);
    });
}

/** The numbered steps of an Assembly section: the items of its first list, not the items nested in them. */
export function stepItems(section: HTMLElement) {
  const list = within(section).getAllByRole('list')[0];
  return within(list)
    .getAllByRole('listitem')
    .filter((li) => li.parentElement === list);
}
