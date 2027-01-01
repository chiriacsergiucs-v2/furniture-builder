// Find-it acceptance for the one-time Move alone over the 3D view (N482, G-673), on a production build:
//   pnpm build && pnpm preview &  node tools/move-alone/find-it.mjs [url] [out dir]
// Starts from the bare app at 1280 and 390 px (the phone with touch) and finds everything by role and visible text: a
// project with two base cabinets, connected (Select both › "Connected"); with one selected the Move to group shows a
// "Move alone" checkbox. In the 3D view (view switch "3D") "Move" turns on and a "Move alone" button shows beside it,
// not pressed; a drag then moves both connected pieces (the control); pressed, a drag on a piece in the 3D view moves that piece only (the plan's piece positions, read after
// the drag) and the button turns off by itself. Move off hides the button. The 3D drag is the one tools/connections
// uses (mouse on a desktop, CDP touch on a phone). Not part of `pnpm test`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl, finish } from '../lib/harness.mjs';
import { skipHints, strictClick, sheetTo, sheetHandle } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/move-alone-${name}-${width}.png` });
  const click = (loc) => strictClick(loc);
  const side = page.getByRole('complementary', { name: 'Compose' });
  const peekRow = page.locator('.sheet-peek-row');
  /** A phone's piece list and card are in the sheet: open (or close) it from the peek row. */
  const sheet = async (open) => {
    const peek = page.locator('.sheet-peek');
    if (!(await peek.isVisible().catch(() => false))) return;
    if (((await peek.getAttribute('aria-expanded')) === 'true') !== open) await click(peek);
    await page.waitForTimeout(250);
  };
  const allPieces = side.getByRole('button', { name: /^All pieces \(\d+\)$/ });
  const showList = async () => {
    await sheet(true);
    if (await allPieces.isVisible().catch(() => false)) await click(allPieces);
  };
  const addBase = async () => {
    if (phone) {
      // With a piece selected the peek row holds only Edit and Duplicate (user 2026-12-07, N490): Esc clears the
      // selection, which brings back "Add a piece to the project".
      const add = peekRow.getByRole('button', { name: 'Add a piece to the project' });
      // An open sheet shows the panel's own Add a piece instead (one Add control at a time): close it first.
      if (!(await add.isVisible().catch(() => false))) {
        await page.keyboard.press('Escape');
        await sheet(false);
      }
      await click(add);
    } else {
      await showList();
      await click(side.getByRole('button', { name: 'Add a piece' }));
    }
    const dlg = page.getByRole('dialog', { name: 'Add a piece' });
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Base cabinet');
    await dlg
      .getByRole('button', { name: /^Base cabinet, doors/ })
      .first()
      .click();
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    const place = page.getByRole('button', { name: 'Place to the right' });
    await place.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (await place.isVisible()) await click(place);
    await page.waitForTimeout(300);
  };
  const viewRadio = (name) => page.getByRole('radio', { name, exact: true });
  const plan = page.getByRole('figure', { name: /Room plan, seen from above/ });
  const bases = plan.getByRole('button', { name: /^Base cabinet.*, \d+ by \d+ mm$/ });
  /** The plan pieces' left edges (mm, the rect's x), read in the Plan view. */
  const lefts = async () => {
    await sheet(false);
    await click(viewRadio('Plan'));
    await page.waitForTimeout(200);
    return bases.evaluateAll((bs) =>
      bs.map((b) => Number(b.querySelector('rect')?.getAttribute('x'))),
    );
  };
  const ticks = plan.locator('.plan-connections line');
  const tools3d = page.getByRole('toolbar', { name: 'Place pieces in 3D' });
  const move = tools3d.getByRole('button', { name: 'Move', exact: true });
  const alone = tools3d.getByRole('button', { name: 'Move alone', exact: true });
  const canvas = page.locator('.view.three canvas');
  const show3d = async () => {
    await sheet(false);
    await click(viewRadio('3D'));
    await canvas.waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(1200);
  };
  /** Press the 3D view's centre, drag dx px to the right in steps, release (mouse, or CDP touch on a phone). */
  const drag3d = async (dx, name) => {
    // N509: the Half sheet covers the 3D view; fold it before touching the canvas (where the view has a sheet).
    const fold = async () => {
      if (await sheetHandle(page).isVisible()) await sheetTo(page, 'Collapsed');
    };
    if (phone) await fold();
    const r = await canvas.boundingBox();
    const a = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    const steps = 10;
    const at = (i) => ({ x: a.x + (dx * i) / steps, y: a.y });
    if (phone) {
      const touch = (type, p) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
      // ADR-314 (N526): a finger drag that starts on a piece other than the selected one moves nothing: tap it first.
      await page.touchscreen.tap(a.x, a.y);
      await page.waitForTimeout(400);
      await fold(); // the selection raises the sheet again
      await touch('touchStart', a);
      for (let i = 1; i <= steps; i++) await touch('touchMove', at(i));
      await page.waitForTimeout(250);
      await shot(name);
      await touch('touchEnd');
    } else {
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      for (let i = 1; i <= steps; i++) await page.mouse.move(at(i).x, at(i).y);
      await page.waitForTimeout(250);
      await shot(name);
      await page.mouse.up();
    }
    await page.waitForTimeout(600);
  };

  // 1. Bare app → new project → two base cabinets, side by side.
  await page.goto(url);
  await click(page.getByRole('button', { name: 'Create a new project' }));
  await page.locator('dialog[open] input').fill(`Alone ${width}`);
  await page.locator('dialog[open]').getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);
  for (let i = 0; i < 2; i++) await addBase();
  await sheet(false);
  check(width, 'two "Base cabinet…" pieces on the plan', (await bases.count()) === 2);

  // 2. Select both (Select switch, the Pieces list) → "Connected" on → one tick on the plan.
  await showList();
  const sw = side.getByRole('checkbox', { name: 'Select' });
  if (!(await sw.isChecked())) await click(sw);
  const rows = side.getByRole('list', { name: 'Pieces' }).getByRole('button');
  for (let i = 0; i < (await rows.count()); i++)
    if ((await rows.nth(i).getAttribute('aria-pressed')) !== 'true') await click(rows.nth(i));
  const connected = side
    .getByRole('region', { name: /^2 pieces selected/ })
    .getByRole('checkbox', { name: 'Connected' });
  await click(connected);
  await page.waitForTimeout(200);
  check(width, '"Connected" is on for the pair', await connected.isChecked());
  if (await sw.isChecked()) await click(sw);
  await page.waitForTimeout(150);

  // 3. One piece selected: its Move to group shows a "Move alone" checkbox (N482).
  await showList();
  await click(side.getByRole('list', { name: 'Pieces' }).getByRole('button').first());
  await page.waitForTimeout(250);
  const position = side.locator('details.group > summary').filter({ hasText: /^Position$/ });
  if ((await position.count()) && !(await position.first().evaluate((s) => s.parentElement.open)))
    await click(position.first());
  const moveToAlone = side
    .getByRole('group', { name: 'Move to' })
    .getByRole('checkbox', { name: 'Move alone' });
  await moveToAlone
    .first()
    .scrollIntoViewIfNeeded()
    .catch(() => {});
  check(
    width,
    'the Move to group shows a "Move alone" checkbox for a connected piece',
    await moveToAlone
      .first()
      .isVisible()
      .catch(() => false),
  );
  await shot('move-to');
  const x0 = await lefts();
  check(width, 'connected: one tick across the seam', (await ticks.count()) === 1);

  // 4. 3D view → Move on → "Move alone" beside it, not pressed.
  await show3d();
  // The Simple/Realistic look switch is gone: the 3D view always draws the simple look (user 2026-12-07, N490).
  await page.waitForTimeout(1200);
  check(width, 'no "Move alone" while Move is off', (await alone.count()) === 0);
  if ((await move.getAttribute('aria-pressed')) !== 'true') await click(move);
  check(width, '3D: "Move" is pressed', (await move.getAttribute('aria-pressed')) === 'true');
  check(
    width,
    '3D: a "Move alone" button shows next to Move, not pressed',
    (await alone.isVisible().catch(() => false)) &&
      (await alone.getAttribute('aria-pressed')) === 'false',
  );
  const order = await tools3d
    .getByRole('button')
    .evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
  const im = order.indexOf('Move');
  check(
    width,
    '"Move alone" comes right after "Move" in the 3D toolbar',
    im >= 0 && order.slice(im + 1).find((n) => n !== '?' && n !== '') === 'Move alone',
    order.join(' | '),
  );
  // The control: without Move alone a 3D drag moves the connected pair together.
  await drag3d(phone ? 60 : 100, 'together');
  const xt = await lefts();
  const dt = xt.map((v, i) => v - x0[i]);
  check(
    width,
    'without Move alone a 3D drag moves both connected pieces by the same mm',
    dt[0] !== 0 && dt[0] === dt[1],
    JSON.stringify(dt),
  );
  x0.splice(0, x0.length, ...xt);
  await show3d();
  if ((await move.getAttribute('aria-pressed')) !== 'true') await click(move);
  await click(alone);
  await page.waitForTimeout(200);
  check(
    width,
    'pressing "Move alone" turns it on',
    (await alone.getAttribute('aria-pressed')) === 'true',
  );
  await shot('alone-on');

  // 5. Drag a piece in the 3D view: only that piece moves, and Move alone turns itself off.
  await drag3d(phone ? 90 : 160, 'drag');
  const offAfter = (await alone.getAttribute('aria-pressed').catch(() => null)) === 'false';
  const x1 = await lefts();
  const moved = x1.map((v, i) => v !== x0[i]);
  check(
    width,
    '3D drag with Move alone moves one piece; the other stays',
    moved.filter(Boolean).length === 1,
    `before ${JSON.stringify(x0)}, after ${JSON.stringify(x1)}`,
  );
  check(width, 'after the move "Move alone" turns back off (aria-pressed false)', offAfter);
  check(
    width,
    'moved alone, the pieces are no longer joined (no tick)',
    (await ticks.count()) === 0,
    `${await ticks.count()}`,
  );

  // 6. Move off hides the button.
  await show3d();
  if ((await move.getAttribute('aria-pressed')) === 'true') await click(move);
  await page.waitForTimeout(200);
  check(width, 'Move off: "Move alone" is gone', (await alone.count()) === 0);
  await shot('move-off');

  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await finish(browser, results);
