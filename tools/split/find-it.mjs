// Find-it for splitting a piece (N494, G-687, G-688): bare app → new project → a sideboard (three bays, two dividers)
// → its card → More: clearance, merge → "Split at divider 2: 2 left, 1 right" → confirm → two pieces, the left one
// with two bays. Opens the production preview, or the URL given as the first argument (the live site).
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { showPieces, strictClick } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [1440, 375]) {
  const phone = width < 500;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 812 : 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const shot = (name) =>
    page.screenshot({ path: `${out}/split-${name}-${width}.png`, fullPage: true });
  const pieces = page.locator('ul.pieces > li');
  const openSheet = async () => {
    const peek = page.locator('.sheet-peek');
    if ((await peek.isVisible()) && (await peek.getAttribute('aria-expanded')) === 'false')
      await peek.click();
  };
  const openGroup = async (title) => {
    const s = page
      .locator('details.group > summary')
      .filter({ hasText: new RegExp(`^${title}$`) })
      .first();
    if ((await s.isVisible()) && !(await s.evaluate((el) => el.parentElement.open)))
      await s.click({ timeout: 5000 });
  };

  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project' }).click();
  await page.locator('dialog[open] input').fill('Split test');
  await page.locator('dialog[open]').getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await openSheet();
  await page.getByRole('button', { name: 'Add a piece' }).filter({ visible: true }).first().click();
  const dlg = page.locator('dialog[open]');
  await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Sideboard');
  await dlg
    .getByRole('button', { name: /^Sideboard/ })
    .first()
    .click();
  await page.waitForTimeout(300);
  await openSheet();
  await showPieces(page);
  check(width, 'one sideboard in the project', (await pieces.count()) === 1);
  await pieces.nth(0).getByRole('button').click();
  await openGroup('More: clearance, merge');
  const btn = page.getByRole('button', { name: 'Split at divider 2: 2 left, 1 right' });
  await btn.scrollIntoViewIfNeeded();
  check(
    width,
    '"Split at divider 2: 2 left, 1 right" enabled',
    (await btn.isVisible()) && (await btn.isEnabled()),
  );
  check(
    width,
    '"Split at divider 1: 1 left, 2 right" shown',
    await page.getByRole('button', { name: 'Split at divider 1: 1 left, 2 right' }).isVisible(),
  );
  check(width, 'no sideways scroll (before)', await noSideScroll());
  await shot('before');

  await strictClick(btn);
  await page.locator('dialog[open]').getByRole('button', { name: 'Split', exact: true }).click();
  await page.waitForTimeout(300);
  await openSheet();
  await showPieces(page);
  const rowText = (await pieces.allInnerTexts()).join(' | ');
  check(width, 'two pieces after splitting', (await pieces.count()) === 2, rowText);
  check(
    width,
    'named A and B',
    /Sideboard A/.test(rowText) && /Sideboard B/.test(rowText),
    rowText,
  );
  check(width, 'no sideways scroll (after)', await noSideScroll());
  await shot('after');
  check(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
