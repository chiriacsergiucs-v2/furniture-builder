// Find-it acceptance for problem pins and the Checks chip (ADR-287, backlog N370), on a production build:
//   pnpm build && pnpm preview &  node tools/problem-pins/find-it.mjs [url] [out dir]
// Starts from the bare app at 360 and 390 px in the one phone editor (the sheet, ADR-312), makes a drawer too low with
// the quick counts and finds the pin, its callout and the Checks chip (on the sheet's peek row) by role and text.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { sheetTo, skipHints, tapTo } from '../lib/steps.mjs';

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
  // The Checks chip sits on the sheet's peek row (ADR-312; it was on the edit bar).
  const rail = page.locator('.sheet-peek-row');
  const pin = page.locator('figure svg').getByRole('button', { name: /^Problem: / });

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
  check(width, 'no pin while nothing is wrong', (await pin.count()) === 0);
  // Too many drawers for the height: a drawer box gets too low (an error on the space). The quick counts on the
  // drawing step aside while the sheet is open (it has the same counters), so the sheet is lowered first.
  await sheetTo(page, 'Collapsed');
  const more = page
    .getByRole('group', { name: 'Quick counts' })
    .getByRole('button', { name: 'More drawers' });
  for (let i = 0; i < 8 && (await pin.count()) === 0; i++) await more.click();
  await page.waitForTimeout(300);

  // 1. The pin and the chip.
  const b = await pin.first().boundingBox();
  check(
    width,
    'a "Problem: …" pin on the space, ≥ 44 px',
    !!b && b.width >= 43.5 && b.height >= 43.5,
  );
  const chip = rail.getByRole('button', { name: /^Checks: \d+ problem/ });
  check(width, 'the peek row shows "Checks: n problem(s)"', (await chip.count()) === 1);

  // 2. The callout names the problem; Select it selects the space.
  await pin.first().click();
  const callout = page.getByRole('dialog', { name: 'Problem and repairs' });
  check(width, 'tapping the pin opens the callout', await callout.isVisible());
  check(width, 'the callout names the problem', /Problem/.test(await callout.innerText()));
  await page.screenshot({ path: `${out}/problem-pin-${width}.png` });
  await callout.getByRole('button', { name: 'Select it' }).click();
  check(width, 'Select it closes the callout', !(await callout.isVisible()));

  // ADR-312 removed the canvas editor switch: the pins are always on the phone drawing, so no "flag off" check.

  // 4. Open Checks from the chip: the Checks list shows.
  await chip.click();
  await page.waitForTimeout(400);
  check(
    width,
    'the chip opens Checks',
    await page.getByRole('tab', { name: /Checks/, selected: true }).isVisible(),
  );

  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
