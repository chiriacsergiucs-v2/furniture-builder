// Find-it acceptance for the New-piece wizard (CLAUDE.md R3, ADR-044–046), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/wizard/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by visible text. The wizard is one form (ADR-310; the
// stepper was deleted, N637): sections instead of steps, a jump list instead of Next, the commit button in the footer.
// Not part of `pnpm test`.
import {
  launchBrowser,
  previewUrl,
  outDir,
  makeChecker,
  finish,
  trackErrors,
  noSideScroll,
} from '../lib/harness.mjs';
import { mkdirSync } from 'node:fs';
import { moreItem } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

const TYPES = [
  { label: 'Cabinet (closed box)', width: 1000 },
  { label: 'Open shelving', width: 900 },
  { label: 'Table (leg frame)', width: 1400 },
  { label: 'Bench (leg frame)', width: 1100 },
  { label: 'Desk', width: 1500 },
  { label: 'Wardrobe', width: 1200 },
  { label: 'Bed', width: 1600 },
];

for (const width of [1440, 375]) {
  const phone = width < 500;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 812 : 900 } });
  // The grouped catalog page, whose header holds "New piece"; the finder (the default since ADR-291) has its own scripts.
  await ctx.addInitScript(() => localStorage.setItem('fb:catalogFinder', 'off'));
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  const wizard = page.locator('dialog[open]');
  const cardLabels = () => wizard.locator('.wz-card-label').allInnerTexts();
  /** A section in the wizard's jump list, by its visible label. */
  const rail = (label) => wizard.locator('.steps .lbl').getByText(label, { exact: true });
  /** A section of the form, by its heading. */
  const section = (name) => wizard.getByRole('region', { name, exact: true });
  /** The section the jump list marks as the current one. */
  const current = () => wizard.locator('.steps [aria-current="step"] .lbl').innerText();
  const shot = (name) => page.screenshot({ path: `${out}/wizard-${name}-${width}.png` });
  await page.goto(url);
  // The app starts on Home (N38); the editor is one visible tab away.
  await page.getByRole('link', { name: 'Editor' }).click();

  // Since the shell rebuild (ADR-078) "New…" is in the ⋯ More menu, not a top-bar button.
  const newItem = () => page.getByRole('button', { name: /^New…/ });
  const openNew = async () => {
    await page.locator('summary[aria-label="More"]').click();
    await newItem().click();
  };

  /** Open the wizard by visible text: desktop through More › New… → "New piece, step by step"; phones through the Catalog tab → "New piece". */
  const openWizard = async (via) => {
    if (via === 'new') {
      await openNew();
      await page.getByText('New piece, step by step').click();
    } else {
      await page.getByRole('link', { name: /Catalog/ }).click();
      await page.getByRole('button', { name: 'New piece', exact: true }).click();
    }
    // The wizard loads on demand the first time: wait for it before reading it.
    const heading = wizard.getByRole('heading', { name: 'New piece' });
    return heading.waitFor({ timeout: 10000 }).then(
      () => true,
      () => false,
    );
  };

  for (const [n, t] of TYPES.entries()) {
    const via = phone || n % 2 ? 'catalog' : 'new';
    if (!phone && via === 'new')
      check(
        width,
        'visible "New…" in the More menu',
        await (async () => {
          await page.locator('summary[aria-label="More"]').click();
          const ok = await newItem().isVisible();
          await page.keyboard.press('Escape');
          return ok;
        })(),
      );
    if (via === 'catalog')
      check(
        width,
        'visible "Catalog" tab and "New piece" on the Catalog page',
        await page.getByRole('link', { name: /Catalog/ }).isVisible(),
      );
    check(
      width,
      `${t.label}: wizard opens (${via === 'new' ? 'New → New piece, step by step' : 'Catalog → New piece'})`,
      await openWizard(via),
    );
    // The type comes first (G-059, 2026-10-26), then the size; the suggestion cards sit in the Type section.
    const headings = await wizard.locator('.wz-section h3').allInnerTexts();
    check(
      width,
      `${t.label}: the wizard opens on the Type section`,
      headings.join(' · ') === 'Type · Checks',
      headings.join(' · '),
    );
    await wizard.getByRole('radio', { name: new RegExp(t.label.replace(/[()]/g, '\\$&')) }).click();
    await rail('Size').click();
    const name = `Find-it ${t.label.split(' ')[0]} ${width}`;
    await wizard.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    if (t.label === 'Bed')
      // A bed is sized from its mattress (in the Bed section): with the type chosen first, Size asks no width.
      check(
        width,
        'Bed: Size asks the headboard height, not a width',
        (await wizard.getByLabel(/^Headboard height/).isVisible()) &&
          (await wizard.getByLabel(/^Width/).count()) === 0,
      );
    else {
      await wizard.getByLabel(/^Width/).fill(String(t.width));
      await wizard.getByLabel(/^Width/).blur();
    }
    if (n === 0) await shot('1-size');
    await rail('Type').click();
    await page.waitForTimeout(150);
    const cards = await cardLabels();
    check(
      width,
      `${t.label}: suggestion cards after choosing the type`,
      cards.length >= 4,
      `${cards.length} cards: ${cards.slice(0, 6).join(' / ')}`,
    );
    if (n === 0) await shot('2-type-cards');

    if (n === 0 || n === 2) {
      // U7: cards vary, and sizes change which cards are offered.
      const more = async () => {
        while (await wizard.getByRole('button', { name: /Show more/ }).isVisible())
          await wizard.getByRole('button', { name: /Show more/ }).click();
      };
      await more();
      const before = new Set(await cardLabels());
      const all = cards.join(' / ');
      if (n === 0)
        check(
          width,
          'cabinet cards mix shelves / drawers / doors / no doors',
          ['shel', 'drawer', 'door', 'no doors'].every((w) => all.includes(w)),
        );
      else
        check(
          width,
          'table cards mix tops / stretchers / lower shelf',
          ['panel top', 'slatted top', 'stretchers', 'lower shelf'].every((w) => all.includes(w)),
        );
      await rail('Size').click();
      await wizard.getByLabel(/^Height/).fill(n === 0 ? '350' : '300');
      await wizard.getByLabel(/^Height/).blur();
      await rail('Type').click();
      await page.waitForTimeout(150);
      await more();
      const lowAll = await cardLabels();
      const gone = [...before].filter((l) => !lowAll.includes(l));
      check(
        width,
        `${t.label}: changing the height changes the cards`,
        gone.length > 0 || lowAll.some((l) => !before.has(l)),
        `${before.size} cards → ${lowAll.length}; no longer offered e.g. "${gone[0] ?? '—'}"`,
      );
      if (n === 0)
        check(
          width,
          'cabinet 350 mm high offers no 5- or 6-drawer card',
          !lowAll.some((l) => /\b[56] drawers/.test(l)),
        );
      await rail('Size').click();
      await wizard.getByLabel(/^Height/).fill(n === 0 ? '900' : '750');
      await wizard.getByLabel(/^Height/).blur();
      await rail('Type').click();
      await page.waitForTimeout(150);
      // "Use this: <label>" (ADR-194) fills the wizard.
      const pick = wizard
        .locator('.wz-card')
        .filter({ hasText: n === 0 ? /drawer/ : /slatted top/ })
        .first();
      const picked = await pick.locator('.wz-card-label').innerText();
      await pick.getByRole('button', { name: /^Use this: / }).click();
      await page.waitForTimeout(150);
      const at = await current();
      check(
        width,
        `${t.label}: "Use this" moves on to the next open section`,
        at !== 'Type',
        `"${picked}" → ${at}`,
      );
      if (n === 0) {
        await rail('Contents').click();
        const kinds = await wizard.locator('select').evaluateAll((s) => s.map((x) => x.value));
        check(
          width,
          'cabinet card filled the contents step',
          kinds.some((k) => k.includes('drawers')),
          kinds.join(', '),
        );
        await shot('3-contents');
        await rail('Doors').click();
        // A later section's cards open on request (ADR-310).
        const doors = section('Doors');
        await doors.getByRole('button', { name: 'Suggestions for this step' }).click();
        await doors.locator('.wz-card-label').first().waitFor();
        const later = await doors.locator('.wz-card-label').allInnerTexts();
        check(
          width,
          'cards on a later section (Doors)',
          later.length >= 2,
          later.slice(0, 4).join(' / '),
        );
        await shot('4-doors-cards');
      } else {
        await rail('Frame').click();
        check(
          width,
          'table card filled the frame step',
          (await wizard
            .getByRole('radio', { name: 'Slats', exact: true })
            .getAttribute('aria-checked')) === 'true',
        );
      }
    } else {
      await wizard.getByRole('button', { name: 'Continue by hand' }).click();
    }

    // The Checks section, last in the form, holds the answers, problems and parts.
    await rail('Checks').click();
    check(
      width,
      `${t.label}: the Checks section shows parts and checks`,
      (await wizard.getByRole('region', { name: 'Parts' }).isVisible()) &&
        (await wizard.getByRole('region', { name: 'Checks' }).isVisible()),
    );
    check(width, `${t.label}: no sideways scroll in the wizard`, await noSideScroll(page));
    if (n === 0) {
      await shot('5-review');
      // Validation: an impossible size blocks "Create piece" with a visible problem.
      await rail('Size').click();
      await wizard.getByLabel(/^Depth/).fill('50');
      await wizard.getByLabel(/^Depth/).blur();
      check(
        width,
        'out-of-range depth shows a problem in its section',
        await section('Size')
          .getByText(/Depth must be a whole number from 150 to 900 mm/)
          .first()
          .isVisible(),
      );
      await rail('Checks').click();
      check(
        width,
        'error blocks "Create piece"',
        await wizard.getByRole('button', { name: 'Create piece' }).isDisabled(),
      );
      await rail('Size').click();
      await wizard.getByLabel(/^Depth/).fill('450');
      await wizard.getByLabel(/^Depth/).blur();
      await rail('Checks').click();
    }
    await wizard.getByRole('button', { name: 'Create piece' }).click();
    await page.waitForTimeout(400);
    check(
      width,
      `${t.label}: created and opened in the editor`,
      (await page.getByLabel('Name of this piece').inputValue()) === name &&
        !(await wizard.count()),
    );

    // In the catalog, and it opens in the editor.
    await page.getByRole('link', { name: /Catalog/ }).click();
    await page.getByRole('tab', { name: 'Saved on this device' }).click();
    const item = page.getByRole('button', { name: new RegExp(name) });
    check(
      width,
      `${t.label}: listed in Catalog → Saved on this device`,
      await item.waitFor({ timeout: 5000 }).then(
        () => true,
        () => false,
      ),
    );
    if (n === 0) await shot('6-catalog-saved');
    await item.click();
    check(
      width,
      `${t.label}: opens from the catalog in the editor`,
      (await page.getByLabel('Name of this piece').inputValue()) === name,
    );
    if (n === 0) await shot('7-editor');
  }
  // N35: reopen a wizard piece; an editor change is announced and replaced; the piece is updated in place.
  const cabName = `Find-it Cabinet ${width}`;
  await page.getByRole('link', { name: /Catalog/ }).click();
  await page.getByRole('tab', { name: 'Saved on this device' }).click();
  await page.getByRole('button', { name: new RegExp(cabName) }).click();
  // Size and "Open in wizard" are in the Settings dialog since ADR-080.
  const settings = page.locator('dialog[open]');
  const settingsWidth = () => settings.getByLabel('Width', { exact: true }).first();
  await moreItem(page, 'Settings');
  await settingsWidth().fill('1100');
  await settingsWidth().press('Enter');
  await page.waitForTimeout(600);
  const reopen = settings.getByRole('button', { name: 'Open in wizard' });
  check(width, 'visible "Open in wizard" on a wizard piece', await reopen.isVisible());
  await reopen.click();
  check(
    width,
    'wizard reopens with the piece name in its title',
    await wizard.getByRole('heading', { name: `Wizard: ${cabName}` }).isVisible(),
  );
  check(
    width,
    'reopened wizard warns that editor changes will be replaced',
    await wizard.getByText(/changed in the editor since/).isVisible(),
  );
  // The wizard reopens on its first step, Type (G-059); the stored width is on Size.
  await rail('Size').click();
  await page.waitForTimeout(150);
  check(
    width,
    'reopened wizard holds the stored answers (width 1000)',
    (await wizard.getByLabel(/^Width/).inputValue()) === '1000',
  );
  if (width > 500) await shot('8-reopen');
  await rail('Dividers').click();
  await wizard.getByRole('button', { name: 'More vertical dividers' }).click();
  await rail('Checks').click();
  await wizard.getByRole('button', { name: 'Update piece' }).click();
  await page.waitForTimeout(500);
  check(
    width,
    '"Update piece" keeps the piece and its name',
    (await page.getByLabel('Name of this piece').inputValue()) === cabName &&
      (await (async () => {
        await moreItem(page, 'Settings');
        const w = await settingsWidth().inputValue();
        await settings.getByRole('button', { name: 'Done' }).click();
        return w;
      })()) === '1000',
  );
  await page.getByRole('link', { name: /Catalog/ }).click();
  await page.getByRole('tab', { name: 'Saved on this device' }).click();
  await page
    .getByRole('button', { name: new RegExp(cabName) })
    .first()
    .waitFor({ timeout: 5000 })
    .catch(() => {});
  check(
    width,
    'updated in place, not duplicated in the catalog',
    (await page.getByRole('button', { name: new RegExp(cabName) }).count()) === 1,
  );

  // N36: pictures in Start from, and drawn in the browser for an edited family.
  await page.getByRole('link', { name: /Editor/ }).click();
  await openNew();
  const thumbs = page.locator('dialog[open] .start-from img.snap');
  await page.waitForTimeout(500);
  const loaded = await thumbs.evaluateAll(
    (imgs) => imgs.slice(0, 6).filter((i) => i.complete && i.naturalWidth > 0).length,
  );
  check(
    width,
    'pictures on the Start from rows',
    (await thumbs.count()) >= 90 && loaded >= 4,
    `${await thumbs.count()} rows with a picture, first 6: ${loaded} loaded`,
  );
  if (width > 500) await shot('9-start-from');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: /Catalog/ }).click();
  await page.getByRole('tab', { name: 'Templates' }).click();
  const fam = page.locator('article.family').first();
  const famName = await fam.locator('h3').evaluate((h) => h.firstChild.textContent.trim());
  await fam.getByRole('button', { name: 'Edit template' }).click();
  await page.getByRole('button', { name: 'Save template' }).click();
  await page.waitForTimeout(500);
  const edited = page
    .locator('article.family')
    .filter({ has: page.locator('.chip.edited') })
    .first();
  const src = await edited.locator('img.snap').first().getAttribute('src');
  check(
    width,
    `edited family "${famName}" shows a picture drawn in the browser`,
    !!src && src.startsWith('data:image/svg+xml'),
  );
  if (width > 500) await edited.screenshot({ path: `${out}/wizard-10-edited-family-${width}.png` });
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await finish(browser, results);
