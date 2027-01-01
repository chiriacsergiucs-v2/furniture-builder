// Shared steps for the browser find-it scripts (`tools/*/find-it*.mjs`, cleanup audit 2026-11-09 item 10a), so a UI
// change updates one place instead of every script that walks through it.

/**
 * Show the results (ADR-241): the Build & Preview mode (named Cut List since the navbar change 234f34d) on a desktop, the Cut list place in the bottom nav on a phone
 * (the mode row is hidden there).
 */
export async function goBuild(page) {
  const radio = page.getByRole('radio', { name: /Build & Preview|Cut List/ });
  if (await radio.isVisible().catch(() => false)) return radio.click();
  await page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('link', { name: /Cut list/i })
    .click();
}

/** Back to the drawing: the Compose mode on a desktop, the Editor place on a phone (ADR-241). */
export async function goCompose(page) {
  const radio = page.getByRole('radio', { name: 'Compose', exact: true });
  if (await radio.isVisible().catch(() => false)) return radio.click();
  await page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('link', { name: 'Editor' })
    .click();
}

/**
 * Open the selected project piece in the piece editor screen (ADR-241: Edit this piece now edits in the project;
 * the screen is under More actions). `scope` is the selected-piece card, or the page.
 */
export async function openPieceEditor(page, scope = page) {
  const card = scope.getByRole('region', { name: /^Selected piece: / }).first();
  const where = (await card.count()) ? card : scope;
  await where.getByRole('button', { name: 'More actions' }).first().click();
  await page.getByRole('button', { name: 'Open in the piece editor' }).click();
}

/**
 * Show the project's piece list (`ul.pieces`): with a piece selected the panel shows that piece, and its All pieces
 * button goes back to the list (and clears the selection, ADR-160). `scope` is the project panel, or the page.
 */
export async function showPieces(page, scope = page) {
  // A phone's list is in the bottom sheet: open it first.
  const peek = page.locator('.sheet-peek');
  if (
    (await peek.isVisible().catch(() => false)) &&
    (await peek.getAttribute('aria-expanded')) === 'false'
  )
    await peek.click();
  const all = scope.getByRole('button', { name: /^All pieces/ }).first();
  if (await all.isVisible().catch(() => false)) await all.click();
  await scope
    .locator('ul.pieces')
    .first()
    .waitFor({ state: 'visible', timeout: 5000 })
    .catch(() => {});
}

/**
 * Show a results tab (Parts, Sheets, …). A click on the tab already open closes the results (toggleTab), and the
 * phone's Cut list place opens them on the Parts tab, so the tab is clicked only when its panel is not showing.
 */
export async function openTab(page, name) {
  const tab = page.getByRole('tab', { name }).first();
  const id = await tab.getAttribute('aria-controls');
  const panel = id ? page.locator(`[id="${id}"]`) : null;
  if (
    (await tab.getAttribute('aria-selected')) === 'true' &&
    panel &&
    (await panel.isVisible().catch(() => false))
  )
    return;
  await tab.click();
}

/** Open the Parts output's Export menu (Regency order, Client sheet, Render) if it is closed. */
export async function openExport(scope) {
  const menu = scope.locator('details.export-menu').first();
  if (!(await menu.evaluate((d) => d.open))) await menu.locator(':scope > summary').click();
}

/**
 * The switches of ⋯ › Appearance › Editor: opens the dialog and returns the switch whose name matches `name`,
 * unclicked. Close the dialog with `closeAppearance`.
 */
export async function appearanceSwitch(page, name) {
  await moreItem(page, /^Appearance/);
  return page.getByRole('dialog', { name: 'Appearance' }).getByRole('button', { name });
}

export async function closeAppearance(page) {
  const dlg = page.getByRole('dialog', { name: 'Appearance' });
  await dlg.getByRole('button', { name: 'Done' }).click();
}

/**
 * The Render button (ADR-068): it moved from the 3D view's options to the Parts output's actions, beside "Client sheet"
 * (user 2026-12-07, N490), in their Export menu. Shows the results (`goBuild`) on the Parts tab, opens the menu and
 * returns the button there, unclicked.
 */
export async function partsRenderButton(page) {
  await goBuild(page);
  await openTab(page, /^Parts/);
  const tab = page.getByRole('tab', { name: /^Parts/ }).first();
  const id = await tab.getAttribute('aria-controls');
  const panel = id ? page.locator(`[id="${id}"]`) : page;
  await openExport(panel);
  return panel.getByRole('button', { name: 'Render', exact: true });
}

/**
 * Open every page of the paged catalog lists (N311): tap each "Show … more" until none is left, so a script that measures
 * every card sees them all. A script that measures the default page leaves the lists as they open.
 */
export async function showAllRows(page) {
  const more = page.locator('.group-more button');
  for (let guard = 0; guard < 200 && (await more.count()) > 0; guard++) await more.first().click();
}

/**
 * Open the app bar's ⋯ More menu (`details.menu.more`, summary "More") and click the item named `name` (a string or a
 * RegExp). Settings, Material, the theme ("Switch to the light theme"/"Switch to the dark theme") and the account
 * ("Account") moved there from the bar (user 2026-12-07, N490); Settings and Material show only in the editor with a
 * design open. Items inside a closed <details> cannot be clicked in a real browser, so the menu is opened first.
 */
export async function moreItem(page, name) {
  await (await moreItemLocator(page, name)).click();
}

/** Open the ⋯ More menu (if closed) and return its item `name` (a string matches exactly, or a RegExp), unclicked. */
export async function moreItemLocator(page, name) {
  const menu = page.locator('details.menu.more').first();
  if (!(await menu.evaluate((d) => d.open))) await menu.locator('summary').click();
  return menu
    .locator('.menu-items')
    .getByRole('button', { name, exact: typeof name === 'string' })
    .first();
}

/** Close the ⋯ More menu if it is open (Escape, as a user would). */
export async function closeMore(page) {
  const menu = page.locator('details.menu.more').first();
  if (await menu.evaluate((d) => d.open)) await page.keyboard.press('Escape');
}

// ---- The one phone editor (ADR-312): the sheet with its handle, peek row, short path and folds -------------------

/** The phone sheet's handle: a slider reading Collapsed, Half or Full screen (ADR-312). */
export const sheetHandle = (page) => page.getByRole('slider', { name: 'Resize the sheet' });

/** The sheet's stop as the handle reads it ("Collapsed", "Half", "Full screen"). */
export const sheetStop = (page) => sheetHandle(page).getAttribute('aria-valuetext');

/** Move the phone sheet to a stop ("Collapsed", "Half" or "Full screen") with the handle's keys (Home, ArrowUp). */
export async function sheetTo(page, stop) {
  const handle = sheetHandle(page);
  const steps = { Collapsed: 0, Half: 1, 'Full screen': 2 }[stop];
  await handle.focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(250);
}

/** The first-run hints ("Getting started") open once on a phone; skip them when they show. */
export async function skipHints(page) {
  await page.waitForTimeout(200);
  const hints = page.getByRole('dialog', { name: 'Getting started' });
  if (await hints.isVisible().catch(() => false)) {
    await hints.getByRole('button', { name: 'Skip' }).click();
    await page.waitForTimeout(200);
  }
}

/**
 * How deep the selection is: 0 nothing, 1 the whole piece, then one per level below it. Read from the drawer's Structure
 * tree (ADR-268, the tree "Whole piece tree"): the selected row's aria-level is the depth (the whole piece is level 1, a
 * space tree's root level 2, each split one more). The tree is in the DOM even while its Structure group is folded (a
 * phone). Where no tree shows (a project piece selected but not entered), the peek row's "Selected: …" means 1. The path
 * "Where this space sits" this read before is gone (user 2026-12-07, N490).
 */
export async function selectionDepth(page) {
  const row = page
    .locator('aside.side [role="tree"] [role="treeitem"][aria-selected="true"]')
    .first();
  if (await row.count()) return Number((await row.getAttribute('aria-level')) ?? 0);
  const peek =
    (await page
      .locator('.sheet-peek')
      .innerText()
      .catch(() => '')) ?? '';
  return /^Selected:/.test(peek.trim()) ? 1 : 0;
}

/** Tap the drawing at `loc` until the selection is `depth` levels deep (each tap goes one space smaller, ADR-083). */
export async function tapTo(page, loc, depth) {
  for (let n = 0; n < 6 && (await selectionDepth(page)) < depth; n++) {
    await loc.click();
    await page.waitForTimeout(150);
  }
}

// ---- Start from (ADR-032): the catalog items in New and in a project's Add a piece ------------------------------

/**
 * The item buttons of Start from in `scope` (the Add a piece or New dialog), optionally only those whose text has
 * `text` (a string or a RegExp): the tiles of the list "Start from", the catalog finder's grid in every mode (G-584).
 */
export function catalogRows(scope, text) {
  const rows = scope.getByRole('list', { name: 'Start from' }).getByRole('button');
  return text === undefined ? rows : rows.filter({ hasText: text });
}

/** Pick the first Start from item in `scope` whose text has `text` (any item when omitted). */
export async function pickCatalogRow(scope, text) {
  await catalogRows(scope, text).first().click();
}

// ---- Room mode (N474): the room's tools sit behind the Compose panel's Room switch --------------------------------

/**
 * Turn the Compose panel's Room switch (aria-pressed) on or off (N474). On, the panel shows only the room; off, the
 * pieces and their tools; the 3D view shows its wall tools only while it is on. `scope` is the panel, or the page.
 */
export async function roomMode(page, on = true, scope = page) {
  // The panel's switch, or the 3D view's Room button when the panel is hidden (a phone's closed sheet).
  const sw = scope.locator('button.room-mode:visible, button.room-toggle:visible').first();
  // On a phone the 3D view's Room switch sits behind the view row's Options (layout review 2026-12-23, V21).
  if (!(await sw.isVisible()))
    await page
      .locator('.stage-tools details.view-options > summary')
      .first()
      .click({ timeout: 1000 })
      .catch(() => {});
  await sw.waitFor({ state: 'visible', timeout: 5000 });
  if (((await sw.getAttribute('aria-pressed')) === 'true') !== on) await sw.click();
  await page.waitForTimeout(150);
}

/** Room mode on, then Add the room (N474). Room mode stays on: `roomMode(page, false)` brings the pieces back. */
export async function addRoom(page, scope = page) {
  await roomMode(page, true, scope);
  await scope.getByRole('button', { name: 'Add the room', exact: true }).click();
  await page.waitForTimeout(200);
}

// ---- Clicking (cleanup sweep M9) ----------------------------------------------------------------------------------

/**
 * Click `loc` as a user would, or fail: the control must be visible, enabled, stable and not covered. No fallback to
 * `dispatchEvent` or `force`, which let a hidden or covered control pass. A script opens the sheet or menu that holds
 * the control first.
 *
 * ADR-201 (G-181): a click Playwright already delivered, whose page was then too busy to answer in time
 * (software-rendered 3D), was taken: only that timeout is not an error, and nothing is clicked again.
 */
export async function strictClick(loc, { timeout = 10_000 } = {}) {
  try {
    await loc.click({ timeout });
  } catch (e) {
    const steps = String(e.message)
      .split('\n')
      .filter((l) =>
        /performing click action|click action done|intercepts pointer|retrying/.test(l),
      );
    if (!/performing click action|click action done/.test(steps.at(-1) ?? '')) throw e;
  }
}

/**
 * Open Settings or Material in the editor: from the ⋯ More menu, or, where the drawer's "What to change" row holds them
 * (drawer groups, ADR-313; More then leaves them out, open sheet or not), from that row, whose Settings group is named
 * Construction. A phone's row is in the sheet, so a collapsed sheet is opened first.
 */
export async function editorTool(page, name) {
  const inMore = page
    .locator('details.menu.more .menu-items')
    .first()
    .getByRole('button', { name, exact: true, includeHidden: true });
  if (await inMore.count()) return moreItem(page, name);
  const peek = page.locator('.sheet-peek');
  if (
    (await peek.isVisible().catch(() => false)) &&
    (await peek.getAttribute('aria-expanded')) === 'false'
  )
    await strictClick(peek);
  await strictClick(
    page
      .getByRole('toolbar', { name: 'What to change' })
      .getByRole('button', { name: name === 'Settings' ? 'Construction' : name, exact: true }),
  );
}

// ---- Shared bodies of the scripts' openGroup, openSheet, sheet and addBase (audit P4-23) ----------------------------

/** Open the folded group titled `title` (`details.group`), when it shows and is closed. */
export async function openGroup(page, title) {
  const s = page
    .locator('details.group > summary')
    .filter({ hasText: new RegExp(`^${title}$`) })
    .first();
  if (
    (await s.isVisible().catch(() => false)) &&
    !(await s.evaluate((el) => el.parentElement.open))
  )
    await s.click({ timeout: 5000 });
}

/** Open the phone's sheet by its peek row, when the row shows and the sheet is closed. */
export async function openSheet(page) {
  const peek = page.locator('.sheet-peek');
  if (
    (await peek.isVisible().catch(() => false)) &&
    (await peek.getAttribute('aria-expanded')) === 'false'
  )
    await peek.click();
}

/** Open or close the phone's sheet by its peek row, then wait `ms`; nothing happens where no peek row shows. */
export async function setSheet(page, open, ms = 250) {
  const peek = page.locator('.sheet-peek');
  if (!(await peek.isVisible().catch(() => false))) return;
  if (((await peek.getAttribute('aria-expanded')) === 'true') !== open) await peek.click();
  await page.waitForTimeout(ms);
}

/** Add a "Base cabinet" through the Add a piece dialog, placing it to the right when asked. The list must be in view. */
export async function addBaseCabinet(page) {
  const dlg = page.locator('dialog[open]');
  await strictClick(page.getByRole('button', { name: 'Add a piece', exact: true }).first());
  await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Base cabinet');
  await pickCatalogRow(dlg);
  await dlg.waitFor({ state: 'detached' }).catch(() => {});
  const place = page.getByRole('button', { name: 'Place to the right', exact: true });
  await place.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (await place.isVisible()) await strictClick(place);
}
