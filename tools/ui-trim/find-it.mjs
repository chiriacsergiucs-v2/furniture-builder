// Find-it acceptance for the UI trim (backlog N490, user 2026-12-07; gap G-681) and the 3D-first View switch (N501), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/ui-trim/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at 390 and 1280 px and finds everything by role and visible text: the ⋯ More menu holds
// Settings, Material and the theme switch (the bar no longer does); the project name in the bar is the smaller size (16 px on touch, the iOS
// focus-zoom floor for fields, N648);
// the View row is slim (G-682: 32 px kept everywhere) with "Doors" as a pressed button beside it; Render sits beside
// "Client sheet" in the Parts output; the "What to change" buttons are rectangular like the View row. The account
// item needs a backend build and is checked by tools/catch-up; "View in AR" needs WebXR and is checked by tools/ar.
// Drawer groups are on here (the app default, ADR-313). Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker, finish } from '../lib/harness.mjs';
import {
  goCompose,
  moreItemLocator,
  closeMore,
  partsRenderButton,
  sheetTo,
  skipHints,
} from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });

const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [390, 1280]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  await ctx.addInitScript(() => localStorage.setItem('fb:drawerGroups', 'on'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/ui-trim-${name}-${width}.png` });

  // Bare app → New single piece → Sideboard → the editor.
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Sideboard/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  if (phone) await skipHints(page);
  await goCompose(page);

  // 0. The View switch is Front · 3D, no Both, and the editor opens on 3D (user 2026-12-08, N501). The harness picks
  // the drawing for older scripts; this context asks for the app's own default.
  {
    const own = await browser.newContext({
      viewport: { width, height: phone ? 844 : 900 },
      hasTouch: phone,
      isMobile: phone,
    });
    await own.addInitScript(() => localStorage.setItem('fb:scriptView', 'app'));
    const p2 = await own.newPage();
    await p2.goto(url);
    await p2.getByRole('button', { name: 'New single piece' }).click();
    await p2
      .locator('dialog[open]')
      .getByRole('button', { name: /Sideboard/ })
      .first()
      .click();
    const v2 = p2.getByRole('radiogroup', { name: 'View' }).first();
    await v2.waitFor();
    const labels = await v2.getByRole('radio').allInnerTexts();
    check(
      width,
      'View reads Front · 3D (no Both)',
      labels.join(' · ') === 'Front · 3D',
      labels.join(' · '),
    );
    // A single piece on a phone opens on Front (G-708).
    check(
      width,
      phone ? 'a piece opens on Front on a phone' : 'the editor opens on 3D',
      (await v2
        .getByRole('radio', { name: phone ? 'Front' : '3D', exact: true })
        .getAttribute('aria-checked')) === 'true',
    );
    await own.close();
  }

  // 1. The bar: no Settings, Material or theme buttons; the project name is the smaller size (0.875rem, 14 px).
  const bar = page.locator('header.bar, .bar').first();
  for (const name of [/^Settings$/, /^Material$/, /^Switch to the (light|dark) theme$/])
    check(
      width,
      `bar has no ${name.source} button`,
      (await bar.getByRole('button', { name }).count()) === 0 ||
        !(await bar.getByRole('button', { name }).first().isVisible()),
    );
  const nameSize = await page
    .locator('.bar .name')
    .first()
    .evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    .catch(() => 0);
  // The name is a text field: on a touch screen every field is 16 px, so iOS does not zoom on focus (N648, B9).
  check(
    width,
    phone
      ? 'project name field in the bar is 16 px on touch (no iOS focus zoom)'
      : 'project name in the bar is 14 px or smaller',
    phone ? nameSize === 16 : nameSize > 0 && nameSize <= 14.5,
    `${nameSize} px`,
  );

  // 2. The ⋯ More menu: Settings, Material and the theme switch, and the theme switch works.
  // While the drawer's group row offers Construction or Material, More does not repeat them (D16, G-710).
  for (const [name, tab] of [
    ['Settings', 'Construction'],
    ['Material', 'Material'],
  ]) {
    const item = await moreItemLocator(page, name);
    const inRow = await page
      .locator('.drawer-groups')
      .getByRole('button', { name: tab, exact: true })
      .first()
      .isVisible()
      .catch(() => false);
    check(
      width,
      `"${name}" is in the More menu or the drawer's "${tab}" tab`,
      (await item.isVisible()) || inRow,
    );
  }
  const theme = await moreItemLocator(page, /^Switch to the (light|dark) theme$/);
  check(width, 'More menu shows the theme switch', await theme.isVisible());
  const before = await page.evaluate(() => document.documentElement.dataset.theme ?? '');
  await shot('more');
  await theme.click();
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => document.documentElement.dataset.theme ?? '');
  check(
    width,
    'theme switch changes the theme',
    before !== after && !!after,
    `${before || '(system)'} → ${after}`,
  );
  await closeMore(page);
  // Settings from the menu (or its Construction tab, when the drawer row has it) opens something (ADR-313, G-710).
  const settingsItem = await moreItemLocator(page, 'Settings');
  if (await settingsItem.isVisible()) await settingsItem.click();
  else {
    await closeMore(page);
    await page
      .locator('.drawer-groups')
      .getByRole('button', { name: 'Construction', exact: true })
      .first()
      .click();
  }
  await page.waitForTimeout(300);
  const opened =
    (await page.locator('dialog[open]').count()) > 0 ||
    (await page
      .getByRole('toolbar', { name: 'What to change' })
      .getByRole('button', { pressed: true })
      .count()) > 0 ||
    (await page.locator('.drawer-groups button.on').count()) > 0;
  check(width, 'Settings (More menu or Construction tab) opens settings', opened);
  if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
  // On a phone the group opens the sheet over the stage; fold it to reach the View row.
  if (phone) await sheetTo(page, 'Collapsed');

  // 3. The View row: slim, with Doors as a pressed button (no checkbox) beside the View radios.
  const view = page.getByRole('radiogroup', { name: 'View' }).first();
  const vh = (await view.getByRole('radio').first().boundingBox())?.height ?? 0;
  check(width, 'View row buttons are slim (≤ 32 px)', vh > 0 && vh <= 32.5, `${Math.round(vh)} px`);
  const fronts = page.locator('.stage-tools').getByRole('button', { name: 'Doors and fronts' });
  check(width, 'Doors is a button in the view row', await fronts.isVisible());
  check(
    width,
    'the button reads "Doors"',
    ((await fronts.innerText().catch(() => '')) ?? '').trim() === 'Doors',
  );
  check(
    width,
    'no Doors checkbox in the view row',
    (await page.locator('.stage-tools').getByRole('checkbox').count()) === 0,
  );
  const p0 = await fronts.getAttribute('aria-pressed');
  await fronts.click();
  const p1 = await fronts.getAttribute('aria-pressed');
  check(width, 'Doors button toggles', p0 !== p1, `${p0} → ${p1}`);
  await fronts.click();
  for (const gone of ['Simple', 'Realistic', 'Render'])
    check(
      width,
      `no "${gone}" in the view row`,
      (await page
        .locator('.stage-tools')
        .getByRole('button', { name: gone, exact: true })
        .count()) +
        (await page
          .locator('.stage-tools')
          .getByRole('radio', { name: gone, exact: true })
          .count()) ===
        0,
    );
  await shot('view-row');

  // 4. The "What to change" group buttons: rectangular, the same corner as the View row's buttons.
  // On a phone the toolbar heads the open sheet.
  if (phone) await sheetTo(page, 'Half');
  const groups = page.getByRole('toolbar', { name: 'What to change' }).first();
  if (await groups.count()) {
    const r = (loc) => loc.evaluate((e) => getComputedStyle(e).borderTopLeftRadius);
    const g = await r(groups.getByRole('button').first());
    const v = await r(view.getByRole('radio').first());
    check(width, '"What to change" buttons have the View row corner', g === v, `${g} vs ${v}`);
  } else check(width, '"What to change" toolbar shown (drawer groups on)', false);

  // 5. Render beside Client sheet in the Parts output.
  const render = await partsRenderButton(page);
  check(width, 'Render button in the Parts output', await render.isVisible());
  const sibling = await render.evaluate((e) => {
    const box = e.parentElement;
    return [...box.querySelectorAll('button')].map((b) => b.innerText.trim());
  });
  check(
    width,
    'Render sits beside "Client sheet"',
    sibling.includes('Client sheet'),
    sibling.join(' | '),
  );
  await shot('parts');

  check(width, 'no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await finish(browser, results);
