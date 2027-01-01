// Find-it for "Stacked in the edit panel does nothing" (Android report 2026-11-22), on a production build:
//   pnpm build && pnpm preview &  node tools/divide-lens/find-it.mjs [url] [out dir]
// In the one phone editor (the sheet, ADR-312), a project piece opened with "Edit Bookcase" fills the sheet; tapping
// Divide this space › Stacked split the space, but the editor fell back to Overview and covered the drawing (when this
// was the canvas editor's card). Now the sheet follows to Division (Stacked chosen) and drops to Half, so the drawing
// shows the split.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl, finish } from '../lib/harness.mjs';
import { sheetStop, sheetTo } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
// The app's real phone default (no preset from the harness): since ADR-312 that is the sheet.
const browser = await launchBrowser({ appDefault: true });
const results = [];
const { check } = makeChecker(results);

for (const width of [360, 412]) {
  const ctx = await browser.newContext({
    viewport: { width, height: 839 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const wait = (ms = 400) => page.waitForTimeout(ms);
  // The sheet's peek row names the selection ("Selected: Bookcase › Interior", ADR-312).
  const pill = page.locator('.sheet-peek');
  const block = (name) => page.locator('aside.side').getByRole('region', { name });

  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project' }).tap();
  await page.getByRole('button', { name: 'Create project' }).tap();
  await wait(800);
  if (await page.getByRole('dialog', { name: 'Getting started' }).isVisible())
    await page.getByRole('button', { name: 'Skip', exact: true }).tap();
  // The new project opens with the sheet up, which shows the panel's own Add a piece; the peek row's
  // "Add a piece to the project" shows only with the sheet closed (`PeekActions`, one Add control at a time).
  await page.locator('aside.side').getByRole('button', { name: 'Add a piece', exact: true }).tap();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Bookcase/ })
    .first()
    .tap();
  await wait(800);
  await page.getByRole('button', { name: 'Edit Bookcase' }).tap();
  await wait(800);

  // "Edit Bookcase" opens the sheet full, over the drawing; collapse it (the front view lies under the Half sheet,
  // ADR-314) to pick the interior on the front view: the piece is already selected, so one tap goes one space down.
  check(width, '"Edit Bookcase" opens the sheet full', (await sheetStop(page)) === 'Full screen');
  await sheetTo(page, 'Collapsed');
  await wait();
  const front = page
    .getByRole('figure', { name: /Room seen from the front/ })
    .getByRole('button', { name: /^Bookcase, \d+ wide/ });
  await front.scrollIntoViewIfNeeded();
  const hit = await front.boundingBox();
  const at = hit && { x: hit.x + hit.width / 2, y: hit.y + hit.height / 4 };
  if (at) await page.touchscreen.tap(at.x, at.y);
  await wait();
  check(width, 'pill reads "Interior"', (await pill.innerText()).includes('Interior'));

  // Full sheet, as "Edit Bookcase" left it, so the drop to half is shown.
  await sheetTo(page, 'Full screen');
  await wait();
  // Drawer groups are on by default (ADR-313, 2026-12-06): the drawer's "What to change" row shows one group at a
  // time, and Divide this space sits in its Divide group. Open it as a user would (the row is absent with groups off).
  const groups = page.locator('aside.side').getByRole('toolbar', { name: 'What to change' });
  const divideGroup = groups.getByRole('button', { name: 'Divide', exact: true });
  if (await divideGroup.isVisible().catch(() => false)) {
    if ((await divideGroup.getAttribute('aria-pressed')) !== 'true') await divideGroup.tap();
    await wait();
  }
  await block('Divide this space').getByRole('button', { name: 'Stacked', exact: true }).tap();
  await wait(600);

  // The card shows Division with Stacked chosen, not the overview.
  const stacked = page.getByRole('radio', { name: 'Stacked', exact: true });
  check(
    width,
    'after Stacked the sheet shows Division with "Stacked" chosen',
    (await stacked.isVisible()) && (await stacked.getAttribute('aria-checked')) === 'true',
  );
  // ADR-312 removed the card's lens filtering: the overview ("Edit this piece") is always in the sheet, so the check
  // that it is hidden is gone. In its place: the sheet is scrolled to Division, so "Stacked" shows inside it.
  const sb = await page.locator('aside.side .side-body').boundingBox();
  const rb = await stacked.boundingBox();
  check(
    width,
    'the sheet is scrolled to Division ("Stacked" inside the sheet)',
    !!sb && !!rb && rb.y >= sb.y - 1 && rb.y + rb.height <= sb.y + sb.height + 1,
    `sheet ${Math.round(sb?.y ?? 0)}–${Math.round((sb?.y ?? 0) + (sb?.height ?? 0))}, Stacked at ${Math.round(rb?.y ?? 0)}`,
  );
  // The sheet is half, not full: its handle reads Half.
  check(
    width,
    'the sheet dropped to Half',
    (await sheetStop(page)) === 'Half',
    await sheetStop(page),
  );
  await page.screenshot({ path: `${out}/divide-lens-${width}.png` });
  check(width, 'no script errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await finish(browser, results);
