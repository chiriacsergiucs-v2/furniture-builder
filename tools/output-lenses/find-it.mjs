// Find-it acceptance for output lenses (ADR-288, backlog N371), run against a production build:
//   pnpm build && pnpm preview &  node tools/output-lenses/find-it.mjs [url] [out dir]
// Starts from the bare app at 360 and 390 px in the one phone editor (the sheet, ADR-312), and opens each output from
// the sheet's Results fold as a card over the drawing.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { sheetStop, sheetTo, skipHints } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);
const OUTPUTS = ['Parts', 'Sheets', 'Hardware', 'Assembly', 'Shopping'];

for (const width of [360, 390]) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The sheet's peek row (ADR-312; the edit bar before it).
  const rail = page.locator('.sheet-peek-row');
  // The output card.
  const results_ = page.locator('section.output');
  const closeCard = () => page.getByRole('button', { name: 'Close the card' }).click();

  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);

  // The outputs sit in the sheet's last fold, Results (ADR-312): the sheet opens to Half, the fold opens if closed.
  const resultsFold = page.locator('aside.side details.group', {
    has: page.locator('summary', { hasText: /^Results$/ }),
  });
  const resultsBlock = resultsFold.locator('.results-block');
  const openResults = async () => {
    if ((await sheetStop(page)) === 'Collapsed') await sheetTo(page, 'Half');
    if (!(await resultsFold.evaluate((d) => d.open))) await resultsFold.locator('summary').click();
    await page.waitForTimeout(150);
  };
  // 1. Every output has a button in the Results block.
  await openResults();
  for (const name of OUTPUTS)
    check(
      width,
      `Results button "${name}"`,
      (await resultsBlock.getByRole('button', { name, exact: true }).count()) === 1,
    );

  // 2. Each chip opens that output as a card over the drawing; the drawing stays above it.
  for (const name of OUTPUTS) {
    if (await page.getByRole('button', { name: 'Close the card' }).isVisible()) await closeCard();
    await openResults();
    await resultsBlock.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(300);
    const tab = results_.getByRole('tab', { selected: true });
    const panel = results_.getByRole('tabpanel');
    const card = await results_.boundingBox();
    const stage = await page.locator('section.stage').boundingBox();
    check(
      width,
      `"${name}" opens as a card with its panel`,
      (await results_.isVisible()) &&
        (await tab.innerText()).includes(name.slice(0, 4)) &&
        (await panel.isVisible()),
    );
    check(
      width,
      `the drawing sits above the "${name}" card`,
      !!card && !!stage && stage.y + stage.height <= card.y + 1,
      `stage bottom ${Math.round((stage?.y ?? 0) + (stage?.height ?? 0))}, card top ${Math.round(card?.y ?? 0)}`,
    );
    if (name === 'Parts') {
      check(
        width,
        'Parts labels the fronts with their cut sizes',
        (await page.locator('.part-size').count()) > 0,
      );
      await page.screenshot({ path: `${out}/output-parts-${width}.png` });
    }
  }

  // 3. Close: the sheet's peek row comes back and the sizes go.
  await closeCard();
  check(
    width,
    'closing brings the peek row back',
    (await rail.isVisible()) && (await page.locator('.part-size').count()) === 0,
  );

  // ADR-312 removed the canvas editor switch: the Results fold is always in the phone sheet, so no "flag off" check.
  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
