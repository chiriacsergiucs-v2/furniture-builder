// Find-it acceptance for four editor complaints in a real browser (backlog N498, user 2026-12-07 "verify complaints
// live"), on a production build or the live site:
//   pnpm build && pnpm preview --port 4193 &  node tools/editor-complaints/find-it.mjs [url] [out dir]
// Until now these were pinned only in jsdom or unit tests (tests/find-it/editor-ux-complaints.test.tsx,
// tests/align-wall-bound.test.ts); this script finds each one by role and visible text from the bare app.
// 1. 390 px, touch (ADR-312): New single piece › Chest of drawers. No "Find an action", no "Editor bar", no "Selection
//    path" and no "Jump to section" in the editor. A tap on a space opens the sheet at Half with Contents first and the
//    peek row naming the space; the path and Up one level are gone (user 2026-12-07, N490, which replaced ADR-312's "one
//    breadcrumb"), and a third tap on the same spot goes back to the whole piece.
// 2. 1280 px (N496, PR #427): in a project the plan toolbar's Options menu (`details.view-options`) holds Move alone,
//    and Fronts, Select and Options sit on one row.
// 3. 1280 px (G-674, N484): a room, a base cabinet flush to the left wall and a wider sideboard to its right; both
//    selected, Align right leaves the sideboard where it was and says "… would go into wall …"; Align left lines both
//    left edges up.
// 4. Both widths: no page errors; no sideways scroll at 390 px.
// Not part of `pnpm test`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import {
  addRoom,
  pickCatalogRow,
  roomMode,
  sheetStop,
  skipHints,
  tapTo,
  sheetTo,
} from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

/** A page at `width` (a phone gets touch), collecting page errors. */
async function open(width) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors };
}

// ---- 1. The phone editor at 390 px ------------------------------------------------------------------------------
{
  const width = 390;
  const { ctx, page, errors } = await open(width);
  const shot = (name) => page.screenshot({ path: `${out}/editor-complaints-${name}-${width}.png` });
  const noSideScroll = () =>
    page.evaluate((w) => document.documentElement.scrollWidth <= w + 1, width);
  const panel = page.getByRole('complementary', { name: 'Compose' });
  const peek = page.locator('main.work .sheet-peek');
  const peekText = async () => ((await peek.innerText().catch(() => '')) ?? '').trim();

  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);

  const absent = async (loc) => (await loc.count()) === 0;
  check(
    width,
    'no "Find an action" button or dialog',
    (await absent(page.getByRole('button', { name: 'Find an action' }))) &&
      (await absent(page.getByRole('dialog', { name: 'Find an action' }))),
  );
  check(
    width,
    'no "Editor bar" toolbar',
    await absent(page.getByRole('toolbar', { name: 'Editor bar' })),
  );
  check(
    width,
    'no "Selection path" navigation',
    await absent(page.getByRole('navigation', { name: 'Selection path' })),
  );
  check(
    width,
    'no "Jump to section" box',
    await absent(page.getByRole('combobox', { name: 'Jump to section' })),
  );
  check(
    width,
    'the drawing has the View choice',
    await page
      .getByRole('region', { name: 'Drawing' })
      .getByRole('radiogroup', { name: 'View' })
      .isVisible(),
  );
  // N509 (user pick): a design just opened starts at Half. Fold it, so the taps are read from Collapsed.
  check(width, 'a new design starts with the sheet at Half', (await sheetStop(page)) === 'Half');
  await sheetTo(page, 'Collapsed');

  // A tap on a space: first the whole piece (the sheet stays down), then the space (the sheet opens at Half).
  const space = page.locator('.el-space').first();
  await tapTo(page, space, 1);
  const whole = await peekText();
  check(
    width,
    'tap 1 selects the whole piece; the sheet stays Collapsed',
    /^Selected: /.test(whole) && (await sheetStop(page)) === 'Collapsed',
    `${whole} · ${await sheetStop(page)}`,
  );
  await tapTo(page, space, 2);
  await page.waitForTimeout(300);
  const level = await peekText();
  check(
    width,
    'tap 2 selects the space: the peek row names it and differs from the whole piece',
    /^Selected: /.test(level) && level !== whole,
    level,
  );
  check(width, 'the sheet opened at Half', (await sheetStop(page)) === 'Half');
  const firstRegion = await panel
    .getByRole('region')
    .first()
    .getAttribute('aria-label')
    .catch(() => null);
  check(width, 'Contents is the first block in the sheet', firstRegion === 'Contents', firstRegion);
  check(
    width,
    'Contents › "What goes here" shows',
    await panel.getByRole('radiogroup', { name: 'What goes here' }).isVisible(),
  );
  check(
    width,
    'the path and Up one level are gone (N490): no "Where this space sits", no "Up one level"',
    (await absent(page.getByRole('navigation', { name: /Where this space sits/ }))) &&
      (await absent(page.getByRole('button', { name: 'Up one level' }))),
  );
  check(width, 'no sideways scroll with the sheet at Half', await noSideScroll());
  await shot('space');

  // A third tap on the same spot stays on the innermost space (ADR-314, N526; it went back to the whole piece before).
  await space.click({ force: true });
  await page.waitForTimeout(300);
  check(
    width,
    'a third tap on the same spot stays on the space',
    (await peekText()) === level,
    await peekText(),
  );
  check(width, 'no sideways scroll at the end', await noSideScroll());
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- 2 and 3. The plan toolbar and Align at 1280 px -------------------------------------------------------------
{
  const width = 1280;
  const { ctx, page, errors } = await open(width);
  const shot = (name) => page.screenshot({ path: `${out}/editor-complaints-${name}-${width}.png` });
  const dlg = page.locator('dialog[open]');
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const plan = page.getByRole('figure', { name: /^Room plan, seen from above/ });
  const pieces = plan.locator('g.plan-piece');
  /** Each plan piece's left edge and width in mm, in project order. */
  const rects = () =>
    pieces.evaluateAll((gs) =>
      gs.map((g) => {
        const r = g.querySelector('rect');
        return { x: Number(r.getAttribute('x')), w: Number(r.getAttribute('width')) };
      }),
    );
  const addPiece = async (query) => {
    await btn('Add a piece').click();
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill(query);
    await pickCatalogRow(dlg);
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    const place = btn('Place to the right');
    await place.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (await place.isVisible()) await place.click();
    await page.waitForTimeout(200);
  };
  const tapPiece = async (i, shift = false) => {
    const b = await pieces.nth(i).locator('rect').boundingBox();
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    if (shift) await page.keyboard.up('Shift');
    await page.waitForTimeout(250);
  };

  // Bare app → a new project → Base cabinet, then Sideboard placed to its right → the room.
  await page.goto(url);
  await btn('Create a new project').click();
  await dlg.locator('input').fill(`Complaints ${width}`);
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page);
  await addPiece('Base cabinet');
  await addPiece('Sideboard');
  await addRoom(page);
  await roomMode(page, false);
  const planRadio = page.getByRole('radio', { name: 'Plan', exact: true });
  if (await planRadio.isVisible().catch(() => false)) await planRadio.click();
  await plan.waitFor({ state: 'visible' });
  await page.waitForTimeout(300);

  // 2. The plan toolbar (N496): Fronts, Select and Options on one row; Move alone inside Options.
  const options = plan.locator('details.view-options');
  const optionsSummary = options.locator(':scope > summary');
  const row = [
    plan.getByText('Fronts', { exact: true }),
    plan.getByRole('checkbox', { name: 'Select', exact: true }),
    optionsSummary,
  ];
  const boxes = await Promise.all(row.map((l) => l.boundingBox().catch(() => null)));
  const mids = boxes.map((b) => (b ? b.y + b.height / 2 : NaN));
  check(
    width,
    'plan toolbar: "Fronts", "Select" and "Options" on one row',
    boxes.every((b) => b && b.width > 0) && Math.max(...mids) - Math.min(...mids) < 12,
    boxes.map((b) => (b ? `${Math.round(b.x)},${Math.round(b.y)}` : 'none')).join(' | '),
  );
  check(
    width,
    'Move alone is not on the row while Options is closed',
    !(await plan.getByRole('checkbox', { name: 'Move alone', exact: true }).isVisible()),
  );
  await optionsSummary.click();
  check(
    width,
    'the plan Options menu holds "Move alone"',
    await options.getByRole('checkbox', { name: 'Move alone', exact: true }).isVisible(),
  );
  await shot('plan-options');
  await optionsSummary.click();

  // 3. Align against the wall (G-674): the base cabinet flush to the left wall, the wider sideboard to its right.
  const before = await rects();
  check(
    width,
    'setup: two pieces, the base cabinet at x 0 (the left wall), the sideboard wider and to its right',
    before.length === 2 &&
      before[0].x === 0 &&
      before[1].w > before[0].w &&
      before[1].x >= before[0].x + before[0].w,
    JSON.stringify(before),
  );
  await page.keyboard.press('Escape');
  await tapPiece(0);
  await tapPiece(1, true);
  const pressed = await pieces.evaluateAll((gs) => gs.map((g) => g.getAttribute('aria-pressed')));
  check(
    width,
    'both pieces selected (base first)',
    pressed.every((v) => v === 'true'),
    JSON.stringify(pressed),
  );
  const said = page.locator('.selection-card [role="status"]');
  await btn('Align right').click();
  await page.waitForTimeout(300);
  const afterRight = await rects();
  const rightText = ((await said.textContent().catch(() => '')) ?? '').trim();
  check(
    width,
    'Align right: the wider sideboard does not move',
    afterRight[1].x === before[1].x && afterRight[1].w === before[1].w,
    `${JSON.stringify(before[1])} → ${JSON.stringify(afterRight[1])}`,
  );
  check(
    width,
    'Align right says the piece "would go into wall"',
    /would go into wall/.test(rightText),
    rightText,
  );
  check(
    width,
    'Align right: no piece left of the wall',
    afterRight.every((r) => r.x >= 0),
  );
  await shot('align-right');
  await btn('Align left').click();
  await page.waitForTimeout(300);
  const afterLeft = await rects();
  check(
    width,
    'Align left: both left edges equal',
    afterLeft[0].x === afterLeft[1].x,
    JSON.stringify(afterLeft),
  );
  await shot('align-left');

  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
for (const w of [390, 1280]) {
  const mine = results.filter((r) => r.width === w);
  console.log(`${w}px: ${mine.filter((r) => r.ok).length}/${mine.length} PASS`);
}
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length ? 1 : 0);
