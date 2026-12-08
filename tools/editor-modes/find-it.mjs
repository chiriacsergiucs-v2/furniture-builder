// Find-it acceptance for the editor modes (ADR-079, backlog N74; ADR-080: two modes, Compose · Build & Preview, and
// what was the Configure mode is now the Settings dialog from the app bar), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/editor-modes/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by visible text. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir } from '../lib/harness.mjs';
import { goBuild, goCompose, moreItem, moreItemLocator, closeMore } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const check = (width, name, ok, detail = '') => {
  results.push({ width, name, ok });
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${typeof width === 'number' ? `${width}px` : width} ${name}${detail ? ` — ${detail}` : ''}`,
  );
};

// Light at three widths, then dark (system setting) at phone and desktop widths.
for (const [width, scheme] of [
  [390, 'light'],
  [1280, 'light'],
  [360, 'light'],
  [390, 'dark'],
  [1280, 'dark'],
]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    colorScheme: scheme,
  });
  // The grouped catalog page this script searches and adds from (the finder is the default since G-582; N402 did the
  // same for shapes, critique-bugs and ui-polish).
  await ctx.addInitScript(() => localStorage.setItem('fb:catalogFinder', 'off'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const tag = scheme === 'dark' ? `${width}px dark` : `${width}px`;
  const ck = (w, name, ok, detail) => check(tag, name, ok, detail);
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const shot = (name) =>
    page.screenshot({
      path: `${out}/modes-${name}-${width}${scheme === 'dark' ? '-dark' : ''}.png`,
    });
  const mode = (name) => page.getByRole('radio', { name });
  const side = page.locator('aside.side');
  const peek = page.locator('.sheet-peek');
  const canvases = () => page.locator('canvas').count();
  const group = (name) => side.locator('details.group > summary', { hasText: name });
  // The Settings dialog (ADR-080) holds what was the Configure mode.
  const dlg = page.locator('dialog[open]');
  const dgroup = (name) => dlg.locator('details.group > summary', { hasText: name });
  const openSettings = async () => {
    await moreItem(page, 'Settings');
    await dlg.getByRole('heading', { name: /^Settings: / }).waitFor();
  };
  const closeSettings = async () => {
    await dlg.getByRole('button', { name: 'Done', exact: true }).click();
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
  };
  const box = async (l) => (await l.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  // ADR-241: a phone has no mode row; its Editor and Cut list places in the bottom nav are the two modes.
  const place = (name) =>
    page.getByRole('navigation', { name: 'Places' }).getByRole('link', { name });

  // 1. A new piece from the bare app; the two modes are there, Configure is gone and Settings is in the app bar.
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  ck(
    width,
    phone
      ? "places Editor · Cut List visible (the phone's two modes, ADR-241; renamed in 234f34d)"
      : 'modes Compose · Cut List visible (Build & Preview, renamed in 234f34d)',
    phone
      ? (await place('Editor').isVisible()) && (await place(/Cut list/i).isVisible())
      : (await mode('Compose').isVisible()) && (await mode(/Build & Preview|Cut List/).isVisible()),
  );
  ck(
    width,
    'no Configure mode; "Settings" in the More menu (moved from the app bar, user 2026-12-07, N490)',
    (await mode('Configure').count()) === 0 &&
      (await (await moreItemLocator(page, 'Settings')).isVisible()),
  );
  await closeMore(page);

  // 2. Compose: tap a space; its editor has contents, doors and divide, and no whole-piece settings.
  await goCompose(page);
  if (phone)
    check(
      width,
      'Compose peek says "Tap a space to edit it"',
      (await peek.innerText()).includes('Tap a space to edit it'),
    );
  // The first tap selects the whole piece, the next one at the same spot the space inside it (ADR-083).
  await page.locator('.el-space').first().click({ force: true });
  await page.waitForTimeout(200);
  await page.locator('.el-space').first().click({ force: true });
  await page.waitForTimeout(200);
  if (phone)
    check(
      width,
      'peek names the selection',
      /^Selected: /.test(await peek.innerText()),
      await peek.innerText(),
    );
  // On a phone a tapped space of a single piece leaves the sheet closed; the peek row opens the editor (N82).
  if (phone && (await peek.getAttribute('aria-expanded')) !== 'true') await peek.click();
  for (const t of [/^contents$/i, /^doors and handles$/i, /^divide this space$/i]) {
    const l = side.getByText(t).first();
    await l.scrollIntoViewIfNeeded();
    ck(width, `Compose shows ${t.source}`, await l.isVisible());
  }
  ck(
    width,
    'Compose has no Construction or Materials settings',
    (await group('Construction').count()) === 0 && (await group(/^Materials$/).count()) === 0,
  );
  if (phone) ck(width, 'no 3D canvas in Compose', (await canvases()) === 0);
  ck(width, 'no sideways scroll (Compose)', await noSideScroll());
  await shot('compose');

  // 3. Settings: size, construction, boards (with Add a material) and drawers; no Materials button or dialog.
  await openSettings();
  await page.waitForTimeout(200);
  ck(
    width,
    'Settings shows Width',
    await dlg.getByLabel('Width', { exact: true }).first().isVisible(),
  );
  // The boards (materials) live under "Boards, sheets and saw cut" with its "Add a material" (checked below); there is
  // no separate Materials group any more.
  for (const t of ['Construction', 'Drawers and runners', 'Boards, sheets and saw cut'])
    ck(width, `Settings shows "${t}"`, (await dgroup(t).count()) > 0);
  await dgroup('Boards, sheets and saw cut').click();
  const addMaterial = dlg.getByRole('button', { name: 'Add a material' });
  await addMaterial.scrollIntoViewIfNeeded();
  ck(width, 'Settings has "Add a material"', await addMaterial.isVisible());
  ck(
    width,
    'no Materials button or dialog anywhere',
    (await page.getByRole('button', { name: 'Materials', exact: true }).count()) === 0 &&
      (await page.getByRole('dialog', { name: 'Materials in this piece' }).count()) === 0,
  );
  if (phone) ck(width, 'no 3D canvas behind Settings (Compose)', (await canvases()) === 0);
  ck(
    width,
    'no sideways scroll (Settings)',
    await noSideScroll(),
    await page.evaluate(() =>
      [...document.querySelectorAll('main *, dialog[open] *')]
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
        .slice(0, 3)
        .map((e) => {
          const chain = [];
          for (let n = e; n && chain.length < 5; n = n.parentElement)
            chain.push(`${n.tagName}.${n.getAttribute('class') ?? ''}`);
          return `${chain.join(' < ')} ${Math.round(e.getBoundingClientRect().right)}`;
        })
        .join(', '),
    ),
  );
  await shot('settings');
  await closeSettings();

  // 4. Build & Preview: 3D and the parts with Download CSV and Print; an error blocks both.
  await goBuild(page);
  // Build & Preview opens in 2D (a phone since ADR-144): tap "3D" as a user would.
  {
    const three = page.getByRole('radio', { name: '3D', exact: true });
    if ((await three.getAttribute('aria-checked')) !== 'true') await three.click();
  }
  await page
    .locator('canvas')
    .first()
    .waitFor({ timeout: 15000 })
    .catch(() => {});
  ck(width, 'Build & Preview shows the 3D view', (await canvases()) > 0);
  const csv = page.getByRole('button', { name: 'Download CSV' });
  const print = page.getByRole('button', { name: 'Print', exact: true });
  // Phones keep the results collapsed until a tab is tapped (ADR-091).
  {
    const t = page.getByRole('tab', { name: /^Parts/ });
    if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
  }
  ck(
    width,
    'Parts tab has Download CSV and Print, enabled',
    (await csv.isVisible()) && (await csv.isEnabled()) && (await print.isEnabled()),
  );
  ck(width, 'no sideways scroll (Build & Preview)', await noSideScroll());
  await shot('build');
  await openSettings();
  const w = dlg.getByLabel('Width', { exact: true }).first();
  await w.fill('100');
  await w.press('Tab');
  await closeSettings();
  await goBuild(page);
  await page.waitForTimeout(300);
  ck(
    width,
    'the mode names the problem ("1 problem")',
    phone
      ? // The Cut list place carries a badge "1", named "problem" for a screen reader.
        (await place(/Cut list/i)
          .getByLabel('problem', { exact: true })
          .textContent()) === '1'
      : /1 problem/.test(await mode(/Build & Preview|Cut List/).textContent()),
  );
  ck(
    width,
    'Download CSV and Print disabled with an error',
    (await csv.isDisabled()) && (await print.isDisabled()),
  );
  // ADR-201 (G-016): the reason shows beside the disabled exports, and the Shopping list's exports are blocked too.
  ck(
    width,
    'the blocked reason shows ("Fix them before cutting.")',
    await page
      .getByText('This design has problems (see Checks). Fix them before cutting.')
      .isVisible(),
  );
  await page.getByRole('tab', { name: /^Shopping/ }).click();
  {
    const shopCsv = page.getByRole('button', { name: 'Shopping list CSV' });
    const shopPrint = page.getByRole('button', { name: 'Print shopping list' });
    await shopCsv.scrollIntoViewIfNeeded();
    ck(
      width,
      'Shopping list CSV and Print shopping list disabled with an error',
      (await shopCsv.isVisible()) && (await shopCsv.isDisabled()) && (await shopPrint.isDisabled()),
    );
    ck(
      width,
      'Shopping says "Fix the problems under Checks first"',
      await page.getByText(/^Fix the problems under Checks first;/).isVisible(),
    );
    await shot('blocked-shopping');
  }
  {
    const t = page.getByRole('tab', { name: /Checks/ });
    if ((await t.getAttribute('aria-selected')) !== 'true') await t.click();
  }
  ck(
    width,
    'Checks shows the error',
    await page
      .locator('#panel-checks')
      .getByText('Drawer box would be only 38 mm wide.')
      .isVisible(),
  );
  await shot('blocked');

  // 5. Desktop: Compose left, drawing centre, Build right.
  if (!phone) {
    await goCompose(page);
    const [a, b, c] = await Promise.all([
      box(side),
      box(page.locator('section.stage')),
      box(page.locator('section.output')),
    ]);
    ck(width, 'side left, drawing centre, Build right', a.x < b.x && b.x < c.x && c.width > 0);
  }

  // 6. A project opens in Compose with the plan; Settings holds the project settings; placing switches to Compose.
  await page.locator('summary[aria-label="More"]').click();
  await page.getByRole('button', { name: /New…/ }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Project with several pieces/ })
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await goCompose(page);
  // The 3D view chosen above is kept: back to the plan ("2D"), as a user would.
  await page.getByRole('radio', { name: /^(Front|Plan)$/ }).click();
  ck(
    width,
    'project shows its plan in Compose',
    await page.getByText('Add pieces to see them on the plan.').isVisible(),
  );
  await openSettings();
  ck(
    width,
    'Settings holds the project settings',
    // Titled by the dialog only since ADR-116 ("Settings: <project>", its ⓘ "About project settings").
    // The title's ⓘ (the Project settings group has its own, folded below it).
    (await dlg.getByRole('button', { name: 'About project settings' }).first().isVisible()) &&
      (await dlg.getByLabel('Saw cut (kerf) for this project', { exact: true }).isVisible()),
  );
  await closeSettings();
  await page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('link', { name: /Catalog/ })
    .click();
  await page.getByRole('searchbox', { name: 'Search the catalog' }).fill('Base cabinet');
  await page.getByRole('button', { name: /^Add / }).first().click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  ck(
    width,
    'adding a piece switches to Compose and places it (no banner, P4)',
    (phone
      ? (await place('Editor').getAttribute('aria-current')) === 'page'
      : (await mode('Compose').getAttribute('aria-checked')) === 'true') &&
      !(await page.getByText('Tap the plan to place').isVisible()),
  );
  ck(width, 'no sideways scroll (project)', await noSideScroll());
  await shot('placing');
  if (scheme === 'dark') {
    // Every new surface follows the dark tokens: dark ground, light text (ADR-030).
    const lum = (rgb) => {
      const [r, g, b] = rgb.match(/\d+/g).map(Number);
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    };
    const colours = async (sel) =>
      page
        .locator(sel)
        .first()
        .evaluate((el) => {
          const cs = getComputedStyle(el);
          return [cs.backgroundColor, cs.color];
        });
    const parts = ['header.bar', 'nav.places', '.modes', 'aside.side', 'section.output'];
    if (phone) parts.push('.sheet-peek');
    for (const sel of parts) {
      if (!(await page.locator(sel).first().isVisible())) continue;
      const [bg, fg] = await colours(sel);
      ck(
        width,
        `dark: ${sel} is dark with light text`,
        lum(bg) < 0.25 && lum(fg) > 0.6,
        `${bg} / ${fg}`,
      );
    }
    await page.locator('summary[aria-label="More"]').click();
    const [mbg, mfg] = await colours('details.more .menu-items');
    ck(
      width,
      'dark: ⋯ menu is dark with light text',
      lum(mbg) < 0.25 && lum(mfg) > 0.6,
      `${mbg} / ${mfg}`,
    );
    await shot('more');
    await page.keyboard.press('Escape');
  }
  ck(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
