// Browser acceptance for ADR-294 (Room divider and the rear elevation) from the bare app, by role and visible text, at
// 360 × 800 and 1280 × 900, against the production build:
//   pnpm build && pnpm preview --port 4394 --strictPort &
//   node tools/room-divider/find-it.mjs http://localhost:4394/furniture-builder/ <out dir>
// Catalog › "room divider" › the family › Add asks for the Closed panels pattern › Elevation › Rear. Not part of
// `pnpm test`. Every check prints PASS or FAIL; the script exits 1 when any check fails.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { sheetTo, skipHints } from '../lib/steps.mjs';

const url = previewUrl('http://localhost:4394/furniture-builder/');
const out = outDir();
mkdirSync(out, { recursive: true });
const results = [];
const { check } = makeChecker(results);
const browser = await launchBrowser();

try {
  for (const width of [360, 1280]) {
    const phone = width < 500;
    const ctx = await browser.newContext({
      viewport: { width, height: phone ? 800 : 900 },
      isMobile: phone,
      hasTouch: phone,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = (name) => page.screenshot({ path: `${out}/room-divider-${name}-${width}.png` });
    const noSideScroll = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

    await page.goto(url);
    await page
      .getByRole('link', { name: /^Catalog/ })
      .first()
      .click();
    await page.getByRole('heading', { name: 'Catalog', level: 1 }).waitFor();
    await page.getByRole('searchbox', { name: 'Search the catalog' }).fill('room divider');
    const family = page
      .getByRole('list', { name: 'Families' })
      .getByRole('button', { name: /Room divider/ })
      .first();
    await family.waitFor({ timeout: 5000 }).catch(() => {});
    check(width, 'Catalog search "room divider" shows the family', await family.isVisible());
    await family.click();
    const add = page.getByRole('button', { name: /^(Add|Open) Open both sides, staggered/ });
    await add.click();

    const ask = page.getByRole('radiogroup', { name: 'Closed panels' });
    await ask.waitFor({ timeout: 5000 }).catch(() => {});
    const labels = await ask
      .getByRole('radio')
      .evaluateAll((l) => l.map((r) => r.closest('label').textContent.trim()));
    check(
      width,
      'Add asks which side the closed panels face, Alternate first and picked',
      labels.join('|') === 'Alternate front and rear|All front|All rear|Both faces' &&
        (await ask.getByRole('radio', { name: 'Alternate front and rear' }).isChecked()),
      labels.join('|'),
    );
    await shot('ask');
    const confirm = page.getByRole('dialog', { name: 'Confirm' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    check(width, 'Cancel adds nothing: the catalog stays', await add.isVisible());
    await add.click();
    await confirm.getByRole('button', { name: 'Add', exact: true }).click();
    await page.locator('main.work').waitFor({ state: 'visible' });
    if (phone) await skipHints(page);

    // Elevation: the View switch's Front, then Front / Rear.
    await page
      .getByRole('radiogroup', { name: 'View' })
      .getByRole('radio', { name: 'Front' })
      .click();
    const side = page.getByRole('radiogroup', { name: 'Side drawn' });
    await side.waitFor({ timeout: 5000 }).catch(() => {});
    check(
      width,
      'the elevation offers Front and Rear, Front first',
      (await side.getByRole('radio', { name: 'Front' }).getAttribute('aria-checked')) === 'true',
    );
    const inView = await side.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth;
    });
    check(width, 'Front and Rear are on screen', inView);

    // What is drawn: each closed cell's own outline, dashed (far side) or solid (near side), left to right on screen.
    const drawn = () =>
      page.locator('figure.elevation svg').evaluate((svg) => {
        const box = (el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, w: r.width, h: r.height };
        };
        const all = [...svg.querySelectorAll('polygon.el-panel')].map(box);
        const cells = [...svg.querySelectorAll('.el-space')]
          .filter((g) => /^Closed panel/.test(g.getAttribute('aria-label')))
          .map((g) => box(g.querySelector('rect')));
        const near = (a, b) => ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 1.5);
        const far = [...svg.querySelectorAll('polygon.el-infill-far')];
        const farBoxes = far.map(box);
        const piece = [Math.min(...all.map((r) => r.x)), Math.max(...all.map((r) => r.x + r.w))];
        return {
          dash: far.every((el) => getComputedStyle(el).strokeDasharray !== 'none'),
          solidDash: [...svg.querySelectorAll('polygon.el-panel')].some(
            (el) => getComputedStyle(el).strokeDasharray !== 'none',
          ),
          rows: cells
            .sort((a, b) => a.y - b.y)
            .map((c) => ({
              // The cell's middle, as a share of the piece's width from its left edge.
              at: (c.x + c.w / 2 - piece[0]) / (piece[1] - piece[0]),
              solid: all.some((r) => near(r, c)),
              dashed: farBoxes.some((r) => near(r, c)),
            })),
        };
      });
    const kinds = (d) => d.rows.map((r) => (r.solid ? 'solid' : r.dashed ? 'dashed' : 'none'));
    const front = await drawn();
    check(
      width,
      'Front: six closed cells, front ones solid, rear ones dashed',
      kinds(front).join() === 'solid,dashed,solid,dashed,solid,dashed',
      kinds(front).join(),
    );
    await shot('front');
    await side.getByRole('radio', { name: 'Rear' }).click();
    const fig = page.getByRole('figure', { name: 'Rear view. Select a space to edit it.' });
    await fig.waitFor({ timeout: 5000 }).catch(() => {});
    check(width, 'Rear: the drawing says it is the rear view', await fig.isVisible());
    const rear = await drawn();
    check(
      width,
      'Rear: rear closed cells solid, front ones dashed',
      kinds(rear).join() === 'dashed,solid,dashed,solid,dashed,solid' &&
        rear.dash &&
        !rear.solidDash,
      kinds(rear).join(),
    );
    check(
      width,
      'Rear is mirrored left to right',
      rear.rows.every((r, i) => Math.abs(r.at + front.rows[i].at - 1) < 0.01) &&
        front.rows.some((r) => Math.abs(r.at - 0.5) > 0.1),
      rear.rows.map((r, i) => `${front.rows[i].at.toFixed(2)}→${r.at.toFixed(2)}`).join(' '),
    );

    // A tap in the rear drawing selects the cell under the finger, one level per tap (ADR-083). On a phone the sheet
    // rises over the drawing at each selection, so it is put away before the next tap.
    if (phone) await sheetTo(page, 'Collapsed');
    await shot('rear');
    const cell = fig.getByRole('button', { name: /^Closed panel space/ }).nth(2);
    for (let n = 0; n < 5 && (await cell.getAttribute('aria-pressed')) !== 'true'; n++) {
      const now = await cell.boundingBox();
      await page.mouse.click(now.x + now.width / 2, now.y + now.height / 2);
      await page.waitForTimeout(400);
      if (phone) await sheetTo(page, 'Collapsed');
    }
    check(
      width,
      'Rear: a tap selects the cell drawn there',
      (await cell.getAttribute('aria-pressed')) === 'true',
    );
    check(width, 'no sideways scroll', await noSideScroll());
    check(width, 'no page errors', errors.length === 0, errors.join('; '));
    await ctx.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
