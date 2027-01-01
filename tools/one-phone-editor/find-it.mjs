// Find-it acceptance for the one phone editor (ADR-312, G-671), on a production build:
//   pnpm build && pnpm preview &  node tools/one-phone-editor/find-it.mjs [url] [out dir]
// What jsdom cannot see, at 360 and 390 px with touch: from the bare app (New single piece › Chest of drawers) a tap on
// a space opens the sheet at Half; the drawing re-frames into the stage above it (--lens-h); the handle (a slider) goes
// to Full screen by a touch drag, which covers the drawing, and to Collapsed by its keys, which shows the drawing whole;
// every button on the peek row is at least 44 × 44 px; no sideways scroll at any stop; the handle shows a focus outline
// when focused by keyboard. In a project (two overlapping pieces, so the Checks chip shows) the peek row with the
// project actions and the chip fits without sideways scroll. The in-space picks over an empty space have their own
// script (tools/space-picks/find-it.mjs). Not part of `pnpm test`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl, finish } from '../lib/harness.mjs';
import { sheetHandle, sheetStop, sheetTo, skipHints, tapTo } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [360, 390]) {
  const height = 844;
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/one-phone-editor-${name}-${width}.png` });
  // Against the screen width, not innerWidth: on a mobile viewport content wider than the screen widens the layout
  // viewport itself (tools/connections/find-it.mjs).
  const noSideScroll = () =>
    page.evaluate((w) => document.documentElement.scrollWidth <= w + 1, width);
  const sheet = page.locator('main.work aside.side');
  const row = page.locator('main.work .sheet-peek-row');
  const drawing = page.locator('main.work figure.elevation > svg').first();
  const box = async (loc) => loc.boundingBox();
  /** Every button (and the handle) on the peek row, ≥ 44 × 44 px; returns the ones that are smaller. */
  const smallTargets = () =>
    row.evaluate((r) =>
      [...r.querySelectorAll('button, [role="slider"]')]
        .filter((b) => b.checkVisibility())
        .map((b) => ({
          name: b.getAttribute('aria-label') || b.textContent.trim(),
          r: b.getBoundingClientRect(),
        }))
        .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
        .map(({ name, r }) => `${name} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
  /** Drag the handle by touch (CDP) to `toY`, in steps, and let go. */
  const dragHandle = async (toY) => {
    const b = await box(sheetHandle(page));
    const a = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const touch = (type, p) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await touch('touchStart', a);
    for (let i = 1; i <= 10; i++)
      await touch('touchMove', { x: a.x, y: a.y + ((toY - a.y) * i) / 10 });
    await touch('touchEnd');
    await page.waitForTimeout(350);
  };

  // 1. Bare app → New single piece → Chest of drawers; nothing selected, the sheet collapsed.
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);
  // A piece just made starts with the sheet at Half (flow cost audit 2026-12-08, P1).
  check(width, 'the handle reads Half before a tap', (await sheetStop(page)) === 'Half');

  // 2. A tap on a space opens the sheet at Half (60 % of the height, ADR-314); the drawing re-frames above it.
  await tapTo(page, page.locator('.el-space').first(), 2);
  await page.waitForTimeout(400);
  check(
    width,
    'a space tap opens the sheet: the handle reads Half',
    (await sheetStop(page)) === 'Half',
  );
  let s = await box(sheet);
  let d = await box(drawing);
  check(
    width,
    'the half sheet is about 60 % of the height',
    Math.abs(s.height - height * 0.6) <= 4,
    `${Math.round(s.height)} px`,
  );
  check(
    width,
    'the drawing re-frames above the half sheet (svg bottom ≤ sheet top, height > 0)',
    !!d && d.height > 0 && d.y + d.height <= s.y + 0.5,
    d
      ? `svg ${Math.round(d.y)}–${Math.round(d.y + d.height)}, sheet top ${Math.round(s.y)}`
      : 'no svg',
  );
  const smallHalf = await smallTargets();
  check(
    width,
    'peek row targets ≥ 44 × 44 px (Half)',
    smallHalf.length === 0,
    smallHalf.join(', '),
  );
  check(width, 'no sideways scroll at Half', await noSideScroll());
  await shot('half');

  // 3. Drag the handle to the top: Full screen, the sheet covers the drawing.
  await dragHandle(60);
  check(width, 'a handle drag up reads Full screen', (await sheetStop(page)) === 'Full screen');
  s = await box(sheet);
  d = await box(drawing);
  check(
    width,
    'the full sheet covers the drawing',
    !!d && s.y <= d.y + 0.5 && s.y + s.height >= d.y + d.height - 0.5,
    d
      ? `sheet ${Math.round(s.y)}–${Math.round(s.y + s.height)}, svg ${Math.round(d.y)}–${Math.round(d.y + d.height)}`
      : '',
  );
  check(width, 'no sideways scroll at Full screen', await noSideScroll());
  await shot('full');

  // 4. The handle's keys: Home → Collapsed, the drawing whole above the peek row; ArrowUp → Half again.
  await sheetTo(page, 'Collapsed');
  check(width, 'Home on the handle reads Collapsed', (await sheetStop(page)) === 'Collapsed');
  s = await box(sheet);
  d = await box(drawing);
  check(
    width,
    'collapsed, the drawing shows whole above the peek row',
    !!d && d.height > 0 && d.y >= 0 && d.y + d.height <= s.y + 0.5,
    d ? `svg ${Math.round(d.y)}–${Math.round(d.y + d.height)}, sheet top ${Math.round(s.y)}` : '',
  );
  check(width, 'no sideways scroll at Collapsed', await noSideScroll());
  const smallPeek = await smallTargets();
  check(
    width,
    'peek row targets ≥ 44 × 44 px (Collapsed)',
    smallPeek.length === 0,
    smallPeek.join(', '),
  );
  // The handle was focused by its keys (sheetTo): the focus outline shows.
  const outline = await sheetHandle(page).evaluate((el) => ({
    focused: document.activeElement === el,
    visible: el.matches(':focus-visible'),
    style: getComputedStyle(el).outlineStyle,
  }));
  check(
    width,
    'the handle focused by keyboard shows an outline',
    outline.focused && outline.visible && outline.style !== 'none',
    JSON.stringify(outline),
  );
  await shot('collapsed');
  // A touch drag down from Half also collapses it.
  await sheetTo(page, 'Half');
  await dragHandle(height - 10);
  check(width, 'a handle drag down reads Collapsed', (await sheetStop(page)) === 'Collapsed');

  // 5. A project with two overlapping pieces: the peek row holds the project actions and "Checks: 1 problem".
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project' }).click();
  await page.locator('dialog[open] input').fill(`Phone ${width}`);
  await page.locator('dialog[open]').getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);
  const plan = page.getByRole('figure', { name: /Room plan, seen from above/ });
  const addChest = async () => {
    // With a piece selected the peek row holds only Edit and Duplicate (user 2026-12-07, N490): Esc clears the
    // selection, which brings back "Add a piece to the project".
    const add = row.getByRole('button', { name: 'Add a piece to the project' });
    // An open sheet shows the panel's own Add a piece instead (one Add control at a time): collapse it first.
    if (!(await add.isVisible().catch(() => false))) {
      await page.keyboard.press('Escape');
      await sheetTo(page, 'Collapsed');
    }
    await add.click();
    const dlg = page.getByRole('dialog', { name: 'Add a piece' });
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Chest of drawers');
    await dlg
      .getByRole('button', { name: /^Chest of drawers/ })
      .first()
      .click();
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    await page.waitForTimeout(300);
  };
  await addChest();
  await addChest();
  // The second chest is placed right away beside the first (P4): its From left set to 0 puts it on the first, an
  // overlap (an error) (G-697).
  await row.getByRole('button', { name: 'Edit Chest of drawers' }).click();
  await page.waitForTimeout(400);
  const posGroup = page.getByRole('button', { name: 'Position', exact: true });
  if (await posGroup.isVisible().catch(() => false)) await posGroup.click();
  const posFold = page
    .locator('details.group > summary')
    .filter({ hasText: /^Position$/ })
    .first();
  if (
    (await posFold.isVisible().catch(() => false)) &&
    !(await posFold.evaluate((el) => el.parentElement.open))
  )
    await posFold.click();
  const fromLeft = page.getByLabel('From left', { exact: true }).first();
  await fromLeft.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await fromLeft.fill('0');
  await fromLeft.press('Enter');
  await page.waitForTimeout(300);
  await sheetTo(page, 'Collapsed');
  const first = await box(plan.getByRole('button', { name: /^Chest of drawers/ }).first());
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
  await page.waitForTimeout(500);
  const names = await row
    .getByRole('button')
    .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.textContent.trim()));
  check(
    width,
    'the peek row has the Checks chip and the piece actions Edit and Duplicate only (no Add, no Turn, N490)',
    names.some((n) => /^Checks: 1 problem/.test(n)) &&
      ['Edit Chest of drawers', 'Duplicate Chest of drawers'].every((n) => names.includes(n)) &&
      !names.includes('Add a piece to the project') &&
      !names.some((n) => /^Turn Chest of drawers/.test(n)),
    names.join(' | '),
  );
  const rowFits = await row.evaluate((r) => {
    const b = r.getBoundingClientRect();
    return (
      r.scrollWidth <= r.clientWidth + 1 &&
      [...r.querySelectorAll('button, [role="slider"]')].every(
        (x) => x.getBoundingClientRect().right <= b.right + 0.5,
      )
    );
  });
  check(width, 'the project peek row fits: nothing past its edge', rowFits);
  check(width, 'no sideways scroll in the project', await noSideScroll());
  const smallProject = await smallTargets();
  check(
    width,
    'project peek row targets ≥ 44 × 44 px',
    smallProject.length === 0,
    smallProject.join(', '),
  );
  await shot('project');

  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await finish(browser, results);
