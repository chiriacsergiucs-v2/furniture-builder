// Find-it acceptance for the UI critique fixes (backlog N82, 2026-10-26), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/ui-critique/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by visible text. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goBuild, goCompose } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

/** Visible controls smaller than 44 × 44 px (checkboxes, radios and inline text links aside). */
const smallTargets = (page) =>
  page.evaluate(() => {
    const out = [];
    const sel =
      'button, a[href], summary, select, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden])';
    for (const e of document.querySelectorAll(sel)) {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (
        !r.width ||
        !r.height ||
        s.visibility === 'hidden' ||
        e.closest('details:not([open]) > :not(summary)')
      )
        continue;
      if (
        r.bottom < 0 ||
        r.top > innerHeight ||
        e.closest('svg, .link, .btn.link, .danger-link, p, li > span')
      )
        continue;
      // The quick-count card is smaller on phones by the user's choice (N121, overrides the 44 px rule for it).
      if (e.closest('.count-stepper')) continue;
      // And the View row (View and Fronts over the stage) is slim by the user's choice (G-682, user 2026-12-07: keep 32 px everywhere).
      if (e.closest('.stage-tools .segmented')) continue;
      if (e.matches('input') && e.closest('.mm, .search')) continue; // the field box is the target
      if (r.width < 43.5 || r.height < 43.5)
        out.push(
          `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 24)}" ${Math.round(r.width)}×${Math.round(r.height)}`,
        );
    }
    return out;
  });
/** Visible text set smaller than 13 px (drawings aside). */
const tinyText = (page) =>
  page.evaluate(() => {
    const out = new Set();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const el = w.currentNode.parentElement;
      // The quick-count card's 11 px text is the user's choice on phones (N121).
      if (
        !el ||
        !w.currentNode.textContent.trim() ||
        el.closest('svg, canvas, .print-sheet, .count-stepper')
      )
        continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 12.9) out.add(`"${w.currentNode.textContent.trim().slice(0, 20)}" ${fs}px`);
    }
    return [...out];
  });
const tabsInSight = (page) =>
  page.evaluate(() => {
    const out = document.querySelector('.output').getBoundingClientRect();
    return [...document.querySelectorAll('.output .tabs button')].map((b) => {
      const r = b.getBoundingClientRect();
      return {
        t: b.innerText.replace(/\s+/g, ' ').trim(),
        ok: r.left >= out.left - 1 && r.right <= out.right + 1 && r.width > 0,
      };
    });
  });

for (const width of [390, 1280, 1600]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const shot = (name) => page.screenshot({ path: `${out}/ui-critique-${name}-${width}.png` });
  const dlg = page.locator('dialog[open]');
  const H = phone ? 844 : 900;

  await page.goto(url);
  await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
  if (phone) {
    check(
      width,
      'touch screen: (pointer: coarse) applies',
      await page.evaluate(() => matchMedia('(pointer: coarse)').matches),
    );
    const s = await smallTargets(page);
    check(width, 'Projects: every control ≥ 44 px', !s.length, s.join(', '));
  }
  const t0 = await tinyText(page);
  check(width, 'Projects: no text under 13 px', !t0.length, t0.join(', '));

  // A single piece from the bare app: New single piece → Wall cabinet.
  await page.getByRole('button', { name: 'New single piece' }).click();
  await dlg
    .getByRole('button', { name: /Wall cabinet/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await goCompose(page);
  await page.waitForTimeout(400);
  const front = page.locator('.view.front');
  const card = (where) => where.getByRole('group', { name: 'Quick counts' });

  if (phone) {
    // 1. A tap selects; the sheet stays closed, the drawing keeps its height, the card is right above the selection.
    // The upper part, clear of the card, which now lies in a lower corner of the drawing (ADR-112).
    // Aimed at the space, measured before each tap: the half-open sheet (60 %, ADR-314) shrinks the drawing, and a
    // fixed spot of the SVG box landed on the side panel.
    const space = front.getByRole('button', { name: / space, / }).first();
    for (let i = 0; i < 2; i++) {
      const b = await space.boundingBox();
      await page.touchscreen.tap(b.x + b.width * 0.3, b.y + b.height * 0.3);
      await page.waitForTimeout(500);
    }
    const peek = page.locator('.sheet-peek');
    check(
      width,
      'peek row reads "Selected: Interior"',
      (await peek.innerText()).includes('Selected: Interior'),
    );
    // User 2026-11-14 (replaces the 2026-11-09 peek-only rule): choosing a space opens the sheet to half; the peek row
    // folds it again, and then the drawing and its card are as the earlier rule asked.
    check(
      width,
      'tapping a space opens the sheet to half',
      (await peek.getAttribute('aria-expanded')) === 'true',
    );
    await peek.click();
    await page.waitForTimeout(500);
    check(
      width,
      'the peek row folds the sheet',
      (await peek.getAttribute('aria-expanded')) === 'false',
    );
    const stage = await page.locator('.work .stage').boundingBox();
    check(
      width,
      'drawing area ≥ 40 % of the screen',
      stage.height >= 0.4 * H,
      `${Math.round(stage.height)} px`,
    );
    check(width, '"Quick counts" card shown in the drawing', await card(front).isVisible());
    await shot('compose-selected');
    // The peek row opens the editor: at most 60 % of the screen (ADR-314); the card steps aside.
    await peek.click();
    await page.waitForTimeout(500);
    const side = await page.locator('.work .side').boundingBox();
    check(
      width,
      'peek opens the editor sheet',
      (await peek.getAttribute('aria-expanded')) === 'true',
    );
    check(
      width,
      'open sheet ≤ 60 % of the screen',
      side.height <= 0.6 * H + 1,
      `${Math.round(side.height)} px`,
    );
    const stage2 = await page.locator('.work .stage').boundingBox();
    const svg2 = await front.locator('svg').first().boundingBox();
    check(
      width,
      'drawing keeps ≥ 200 px with the sheet open',
      stage2.height >= 200 && svg2.height >= 150,
      `stage ${Math.round(stage2.height)}, drawing ${Math.round(svg2.height)} px`,
    );
    check(width, 'card hidden while the sheet is open', !(await card(front).isVisible()));
    check(
      width,
      'sheet shows "Shelves" to edit',
      await page
        .locator('.work .side')
        .getByText('Shelves')
        .filter({ visible: true })
        .first()
        .isVisible(),
    );
    const s = await smallTargets(page);
    check(width, 'Compose with sheet: every control ≥ 44 px', !s.length, s.join(', '));
    await shot('compose-sheet');
    await peek.click();
  }

  // 2. Build & Preview: one toolbar row on a phone, the rest under "Options".
  await goBuild(page);
  // The View switch keeps its choice across modes and starts at 2D below 1500 px (ADR-144, G-266), so 3D is chosen
  // here for the 3D toolbar checks.
  const three3d = page.getByRole('radio', { name: '3D', exact: true });
  if ((await three3d.isVisible()) && !(await three3d.isChecked())) await three3d.click();
  await page.locator('.view.three canvas').waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(1500);
  const tools = page.locator('.stage-tools');
  const options = page.getByText('Options', { exact: true });
  if (phone) {
    // One row: every control overlaps the same horizontal band.
    const rows = await tools.evaluate((t) =>
      [...t.children].map((c) => [c.getBoundingClientRect().top, c.getBoundingClientRect().bottom]),
    );
    const oneRow = Math.max(...rows.map((r) => r[0])) < Math.min(...rows.map((r) => r[1]));
    check(width, 'Build: view toolbar is one row', oneRow, JSON.stringify(rows));
    check(width, 'Build: "Options" visible', await options.isVisible());
    check(
      width,
      'Build: View switch "3D" visible',
      await page.getByRole('radio', { name: '3D' }).isVisible(),
    );
    const three = await page.locator('.view.three').boundingBox();
    check(
      width,
      // With a results tab open the stage is 28vh (min 180 px), so the list starts higher (F16, N519).
      'Build: 3D view ≥ 150 px tall',
      three.height >= 150,
      `${Math.round(three.height)} px`,
    );
    // Doors and fronts stays in the toolbar row on a phone, as the short "Fronts" button (G-269, ADR-144; a pressed
    // button since user 2026-12-07, N490).
    check(
      width,
      'Build: "Fronts" stays in the toolbar row',
      await tools.getByRole('button', { name: 'Doors and fronts', exact: true }).isVisible(),
    );
    await options.click();
    // The Look (Simple, Realistic) is gone and Render moved to the Parts output (user 2026-12-07, N490).
    for (const t of ['Exploded 3D', 'Reset view'])
      check(
        width,
        `Options shows "${t}"`,
        await page.locator('.view-options-panel').getByText(t, { exact: true }).isVisible(),
      );
    const s = await smallTargets(page);
    check(width, 'Build with Options open: every control ≥ 44 px', !s.length, s.join(', '));
    check(width, 'no sideways scroll (Options open)', await noSideScroll());
    await shot('build-options');
    await page.keyboard.press('Escape');
    check(width, 'Escape closes Options', !(await page.locator('.view-options-panel').isVisible()));
  } else {
    check(width, 'Build: no "Options" menu on a wide screen', !(await options.isVisible()));
    // Render moved to the Parts output (user 2026-12-07, N490).
    for (const t of ['Exploded 3D', 'Reset view'])
      check(
        width,
        `Build: "${t}" visible in the toolbar`,
        await tools.getByText(t, { exact: true }).isVisible(),
      );
  }

  // 3. Every result tab, Checks included, inside the results column.
  for (const t of await tabsInSight(page)) check(width, `tab "${t.t}" in sight`, t.ok);
  const t1 = await tinyText(page);
  check(width, 'Build: no text under 13 px', !t1.length, t1.join(', '));
  check(width, 'no sideways scroll (Build)', await noSideScroll());
  await shot('build');

  // 4. Catalog: chips, badges and tags at 13 px or more; touch targets.
  await page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('link', { name: /Catalog/ })
    .click();
  await page.getByRole('heading', { name: 'Catalog', level: 1 }).waitFor();
  await page.waitForTimeout(500);
  const t2 = await tinyText(page);
  check(width, 'Catalog: no text under 13 px', !t2.length, t2.join(', '));
  if (phone) {
    const s = await smallTargets(page);
    check(width, 'Catalog: every control ≥ 44 px', !s.length, s.join(', '));
  }
  check(width, 'no sideways scroll (Catalog)', await noSideScroll());
  await shot('catalog');

  check(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
