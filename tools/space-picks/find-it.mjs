// Find-it acceptance for in-space picks (ADR-286, backlog N369), run against a production build:
//   pnpm build && pnpm preview &  node tools/space-picks/find-it.mjs [url] [out dir]
// Starts from the bare app at 360 and 390 px in the one phone editor (the sheet, ADR-312), divides a space so one part
// is empty, and fills it from the picks laid over it.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { skipHints, tapTo } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [360, 390]) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The sheet's peek row names the selection ("Selected: …", ADR-312).
  const pill = page.locator('.sheet-peek');
  const picks = page.getByRole('group', { name: 'Fill this space' });

  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);
  await tapTo(page, page.locator('.el-space').first(), 2);
  await page
    .locator('svg')
    .getByRole('button', { name: 'Divide side by side', exact: true })
    .click();
  await page.waitForTimeout(300);
  // The new right part is empty: tap it until it is the selection.
  const empty = page.locator('.el-space').last();
  for (let n = 0; n < 4 && !/Right/.test(await pill.innerText()); n++)
    await empty.click({ force: true });

  // 1. Picks over the empty space, each at least 44 px.
  check(
    width,
    'an empty selected space shows "Fill this space"',
    await picks.isVisible(),
    await pill.innerText(),
  );
  for (const name of ['Shelves', 'Drawers', 'Hanging', 'Door']) {
    const b = await picks.getByRole('button', { name, exact: true }).boundingBox();
    check(width, `pick "${name}" ≥ 44 px`, !!b && b.height >= 43.5 && b.width >= 43.5);
  }
  await page.screenshot({ path: `${out}/space-picks-${width}.png` });

  // 2. Door adds a door (pressed); a second tap takes it off.
  await picks.getByRole('button', { name: 'Door', exact: true }).click();
  await page.waitForTimeout(200);
  check(
    width,
    'Door adds a door',
    (await picks
      .getByRole('button', { name: 'Door', exact: true })
      .getAttribute('aria-pressed')) === 'true',
  );
  await picks.getByRole('button', { name: 'Door', exact: true }).click();
  await page.waitForTimeout(200);

  // 3. Shelves fills the space: the picks go and the drawing names shelves.
  await picks.getByRole('button', { name: 'Shelves', exact: true }).click();
  await page.waitForTimeout(300);
  check(width, 'Shelves fills the space and the picks go', !(await picks.isVisible()));
  check(
    width,
    'the drawing names the shelves',
    /shel/i.test(await page.locator('figure.elevation').innerText()),
  );

  // ADR-312 removed the canvas editor switch: the picks are always on the phone drawing, so no "flag off" check.
  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
