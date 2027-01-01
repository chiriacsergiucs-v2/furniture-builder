// Browser find-it for picking a board from a seller (G-659, burst debt of 2026-12-05), from the bare app at 1280 and
// 390 px: a piece's Material › "Board from a seller" opens the seller product picker and a pick names the board; a
// project's Settings › "Choose a board for parts…" opens Material (empty project: it asks for a piece first). Opens the production preview, or the URL given.
import {
  launchBrowser,
  previewUrl,
  outDir,
  makeChecker,
  finish,
  noSideScroll,
} from '../lib/harness.mjs';
import { moreItem, skipHints, pickCatalogRow, closeMore } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [1280, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 850 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // 1. A piece: Material › Board from a seller → the picker → a pick.
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page).catch(() => {});
  await moreItem(page, 'Material');
  const seller = page.getByRole('button', { name: 'Board from a seller' }).first();
  await seller.waitFor({ timeout: 10000 });
  check(width, '"Board from a seller" shown in Material', await seller.isVisible());
  await seller.click();
  const picker = page.getByRole('dialog', { name: /Product from a seller for / });
  await picker.waitFor({ timeout: 15000 });
  check(width, 'seller product picker opens', await picker.isVisible());
  const offers = picker.getByRole('list', { name: 'Seller products' }).getByRole('button', {
    name: 'Use this',
  });
  await offers.first().waitFor({ timeout: 15000 });
  const n = await offers.count();
  check(width, 'picker lists products', n > 0, `${n} buttons`);
  check(width, 'no sideways scroll (picker)', await noSideScroll(page));
  await page.screenshot({ path: `${out}/seller-picker-${width}.png` });
  await offers.first().click();
  await page.waitForTimeout(800);
  check(width, 'picker closes after a pick', !(await picker.isVisible()));
  await page.keyboard.press('Escape');

  // 2. A project: Settings › Choose a board for parts… opens Material.
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project' }).click();
  await page.locator('dialog[open] input').fill('Seller test');
  await page.locator('dialog[open]').getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await moreItem(page, 'Settings');
  const choose = page.getByRole('button', { name: 'Choose a board for parts…' }).first();
  await choose.waitFor({ timeout: 10000 });
  check(width, '"Choose a board for parts…" in project Settings', await choose.isVisible());
  await choose.click();
  const material = page.getByRole('dialog', { name: 'Material' });
  await material.waitFor({ timeout: 10000 });
  check(
    width,
    'with no pieces yet, Material asks for a piece first',
    await material.getByText('No pieces yet. Add a piece to choose its board.').isVisible(),
  );
  await material.getByRole('button', { name: 'Add a piece' }).click();
  const add = page.getByRole('dialog', { name: 'Add a piece' });
  await pickCatalogRow(add);
  await add.waitFor({ state: 'detached' }).catch(() => {});
  await closeMore(page);
  await moreItem(page, 'Settings');
  await choose.click();
  await page.waitForTimeout(500);
  check(
    width,
    'it opens Material with "Board from a seller"',
    await page.getByRole('button', { name: 'Board from a seller' }).first().isVisible(),
  );
  check(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await finish(browser, results);
