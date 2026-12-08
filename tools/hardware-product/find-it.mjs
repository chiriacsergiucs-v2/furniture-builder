// Find-it acceptance for choosing a product from the Hardware tab (backlog N502, user 2026-12-08; gap G-691), against
// a production build or the live site:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/hardware-product/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// From the bare app at 390 and 1280 px, by role and visible text: a single Chest of drawers → Hardware → tap the runner
// line → the seller product picker → Use this, no question, the product under the line; then a project with two chests
// → select one → the same pick asks "All pieces" or "Only this piece". Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goBuild, goCompose, openTab, pickCatalogRow, skipHints } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);
const LINE = /^Choose a product for Ball-bearing side runner pair/;

for (const width of [390, 1280]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/hardware-product-${name}-${width}.png` });
  const dlg = page.locator('dialog[open]');
  const btn = (name, exact = true) => page.getByRole('button', { name, exact });
  const sheet = async (open) => {
    const peek = page.locator('.sheet-peek');
    if (!(await peek.isVisible().catch(() => false))) return;
    if (((await peek.getAttribute('aria-expanded')) === 'true') !== open) await peek.click();
    await page.waitForTimeout(250);
  };
  // Hardware tab → the runner line → the picker → the first product's Use this. Returns the line.
  const pickRunner = async () => {
    await goBuild(page);
    await openTab(page, /Hardware/);
    const line = page.getByRole('button', { name: LINE }).first();
    await line.waitFor({ state: 'visible', timeout: 10000 });
    await line.scrollIntoViewIfNeeded();
    await line.click();
    const picker = page.getByRole('dialog', { name: /^Product for Ball-bearing side runner pair/ });
    await picker.waitFor({ state: 'visible', timeout: 10000 });
    const use = picker.getByRole('button', { name: 'Use this' }).first();
    await use.waitFor({ state: 'visible', timeout: 15000 });
    await use.click();
    return line;
  };

  // 1. A single piece: no question, the product shows under the line.
  await page.goto(url);
  await btn('New single piece').click();
  await dlg
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  if (phone) await skipHints(page);
  const line = await pickRunner();
  await page.waitForTimeout(300);
  check(
    width,
    'single piece: no "All pieces" question',
    !(await btn('All pieces')
      .isVisible()
      .catch(() => false)),
  );
  const product = await line
    .locator('.hw-product')
    .innerText()
    .catch(() => '');
  check(
    width,
    'single piece: the product shows under the line',
    product.trim().length > 0,
    product,
  );
  await shot('single');

  // 2. A project with two chests, one selected: the pick asks All pieces / Only this piece.
  await page.goto(url);
  await btn('Create a new project').click();
  await page.locator('dialog[open] input').fill(`Hardware ${width}`);
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  if (phone) await skipHints(page);
  await goCompose(page); // the phone remembers the Cut list place from step 1
  for (let i = 0; i < 2; i++) {
    await sheet(true);
    await btn('Add a piece')
      .click({ timeout: 8000 })
      .catch(async (e) => {
        await shot('no-add');
        console.log((await page.getByRole('button').allInnerTexts()).join(' | ').slice(0, 1500));
        throw e;
      });
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Chest of drawers');
    await pickCatalogRow(dlg);
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    const place = btn('Place to the right');
    await place.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (await place.isVisible()) await place.click();
    await page.waitForTimeout(200);
  }
  await sheet(false);
  const planRadio = page.getByRole('radio', { name: /^(Front|Plan)$/ });
  if (await planRadio.isVisible().catch(() => false)) await planRadio.click();
  const piece = page
    .getByRole('figure', { name: /Room plan, seen from above/ })
    .locator('g.plan-piece')
    .first();
  const box = await piece.locator('rect').boundingBox();
  if (phone) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  check(
    width,
    'project: a piece is selected',
    (await piece.getAttribute('aria-pressed')) === 'true',
  );
  await pickRunner();
  const all = btn('All pieces');
  const only = btn('Only this piece');
  await only.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  const asks =
    (await all.isVisible().catch(() => false)) && (await only.isVisible().catch(() => false));
  const text = asks
    ? await dlg
        .last()
        .innerText()
        .catch(() => '')
    : '';
  check(width, 'project: asks "All pieces" or "Only this piece"', asks, text.slice(0, 160));
  await shot('question');
  if (asks) await only.click();

  if (phone)
    check(
      width,
      'No horizontal scroll',
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    );
  check(width, 'No page errors', errors.length === 0, errors.join('; '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
