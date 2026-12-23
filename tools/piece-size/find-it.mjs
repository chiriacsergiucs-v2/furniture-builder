// Find-it acceptance for changing a whole piece's width and depth where it is selected (ADR-106, backlog N104), run
// against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/piece-size/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by visible text: a single Sideboard (Compose panel;
// since ADR-112 never the card over the drawing or over 3D), then a Sideboard from the catalog in a project (its Selected piece card, gone once a space inside is selected).
// Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goBuild, goCompose, pickCatalogRow } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const shot = (name) => page.screenshot({ path: `${out}/piece-size-${name}-${width}.png` });
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const dlg = page.locator('dialog[open]');
  const peek = page.locator('.sheet-peek');
  const sheet = async (open) => {
    if (phone && (await peek.getAttribute('aria-expanded')) !== String(open)) await peek.click();
    await page.waitForTimeout(250);
  };
  const front = page.locator('.view.front');
  const size = (where) => where.getByRole('group', { name: 'Size of the whole piece' });
  const card = (where) => where.getByRole('group', { name: 'Quick counts' });
  const type = async (field, v) => {
    await field.fill(String(v));
    await field.press('Enter');
    await page.waitForTimeout(300);
  };

  // 1. Bare app → New single piece → Sideboard → Compose; one tap selects the whole piece (ADR-083).
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await dlg
    .getByRole('button', { name: /Sideboard/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await goCompose(page);
  // N509: a design just opened starts with the phone sheet at Half, which hides the card over the drawing.
  await sheet(false);
  await front.getByRole('button', { name: /^3 drawers space/ }).click({ force: true });
  await page.waitForTimeout(300);

  // 2. The card over the drawing has counts only (ADR-112); Width typed in the Compose panel changes the drawing.
  check(
    width,
    'card over the drawing: no "Width" or "Depth"',
    (await card(front).isVisible()) &&
      (await card(front).getByLabel('Width').count()) === 0 &&
      (await card(front).getByLabel('Depth').count()) === 0,
  );
  await sheet(true);
  await type(size(page.locator('.compose-start')).getByLabel('Width', { exact: true }), 1500);
  await sheet(false);
  check(
    width,
    'typing Width 1500 in the Compose panel: the drawing says 1500',
    await front
      .locator('svg text', { hasText: /^1500$/ })
      .first()
      .isVisible(),
  );
  await shot('card-drawing');

  // 3. Compose panel: the same fields; Depth 420 shows in both.
  await sheet(true);
  const panel = page.locator('.compose-start');
  const inPanel = size(panel);
  check(
    width,
    'Compose panel, whole piece: "Width" 1500 and "Depth"',
    (await inPanel.getByLabel('Width', { exact: true }).inputValue()) === '1500' &&
      (await inPanel.getByLabel('Depth', { exact: true }).isVisible()),
  );
  await type(inPanel.getByLabel('Depth', { exact: true }), 420);
  check(
    width,
    'Compose panel: Depth 420 kept',
    (await inPanel.getByLabel('Depth', { exact: true }).inputValue()) === '420',
  );
  check(width, 'no sideways scroll', await noSideScroll());
  await shot('compose');
  await sheet(false);

  // 4. Undo takes the depth back (one step).
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(300);
  await sheet(true);
  const afterUndo = await size(panel).getByLabel('Depth', { exact: true }).inputValue();
  check(width, 'Undo: Depth back from 420', afterUndo !== '420', afterUndo);
  await sheet(false);

  // 5. 3D: the card over the view (docked under it on a phone, G-070) has no Width or Depth (ADR-112).
  await goBuild(page);
  // N145: the view stays when the mode changes (2D below 1500 px), so 3D is picked from the View row.
  const three = page.getByRole('radio', { name: '3D', exact: true });
  if (await three.isVisible().catch(() => false)) await three.click();
  await page.locator('.view.three canvas').waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(1500);
  const dock3 = phone ? page.locator('#count-dock') : page.locator('.view.three');
  check(
    width,
    'card over 3D: counts, no "Width" or "Depth"',
    (await card(dock3).isVisible()) &&
      (await card(dock3).getByLabel('Width').count()) === 0 &&
      (await card(dock3).getByLabel('Depth').count()) === 0,
  );
  await shot('card-3d');

  // 6. Bare app → a new project → Add a piece → Sideboard from the catalog; its Selected piece card has the fields.
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project', exact: true }).click();
  await dlg.locator('input').fill(`Sizes ${width}`);
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  // The editor remembers Build & Preview from step 5; pieces are added under Compose.
  await goCompose(page);
  await sheet(true);
  await page.getByRole('button', { name: 'Add a piece', exact: true }).click();
  await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Sideboard');
  await pickCatalogRow(dlg);
  await dlg.waitFor({ state: 'detached' }).catch(() => {});
  const place = page.getByRole('button', { name: 'Place to the right', exact: true });
  if (await place.isVisible()) await place.click();
  await sheet(true);
  const selected = page.getByRole('region', { name: /^Selected piece:/ });
  const inCard = size(selected);
  check(
    width,
    'project, catalog piece selected: "Width" and "Depth" in its card',
    (await inCard.getByLabel('Width', { exact: true }).isVisible()) &&
      (await inCard.getByLabel('Depth', { exact: true }).isVisible()),
  );
  check(
    width,
    'no piece editor section (#inside-piece) needed',
    // The section lost its "Inside this piece" title (user 2026-12-07, N490): found by its id.
    !(await page.locator('#inside-piece').isVisible()),
  );
  await sheet(false);
  const planRadio = page.getByRole('radio', { name: /^(Front|Plan)$/ });
  if (await planRadio.isVisible().catch(() => false)) await planRadio.click();
  const onPlan = page.locator('g.plan-piece', { hasText: 'Sideboard' }).first();
  const label0 = await onPlan.getAttribute('aria-label');
  await sheet(true);
  const d0 = Number(await inCard.getByLabel('Depth', { exact: true }).inputValue());
  const w0 = Number(await inCard.getByLabel('Width', { exact: true }).inputValue());
  await type(inCard.getByLabel('Depth', { exact: true }), d0 - 100);
  await type(inCard.getByLabel('Width', { exact: true }), w0 + 200);
  await shot('project');
  await sheet(false);
  const label1 = await onPlan.getAttribute('aria-label');
  const [, wa, da] = label0.match(/, (\d+) by (\d+) mm/) ?? [];
  const [, wb, db] = label1.match(/, (\d+) by (\d+) mm/) ?? [];
  check(
    width,
    'project: Depth −100 and Width +200 change the piece on the plan',
    Number(db) === Number(da) - 100 && Number(wb) === Number(wa) + 200,
    `${label0} → ${label1}`,
  );
  // 7. Drilled in: the whole piece keeps Width and Depth; a space inside it (2nd tap) shows none (user, 2026-10-27).
  const tapPlan = async () => {
    const p = await onPlan.boundingBox();
    await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
    await page.waitForTimeout(300);
  };
  const inside = page.locator('#inside-piece');
  await tapPlan();
  await sheet(true);
  check(
    width,
    'drilled, whole piece selected: "Width" in its card',
    (await inside.getByText('Selected: Whole cabinet').isVisible()) &&
      (await inCard.getByLabel('Width', { exact: true }).isVisible()),
  );
  await sheet(false);
  await tapPlan();
  await sheet(true);
  // ADR-160: the phone sheet hides the space's heading (`.side .insp-head`); the peek row names the level reached
  // ("Sideboard › Interior") now the path "Where this space sits" is gone (user 2026-12-07, N490).
  const spaceShown = phone
    ? page.locator('.sheet-peek', { hasText: /› Interior/ })
    : inside.getByRole('heading', { name: 'Divided space' });
  check(
    width,
    'drilled, a space inside selected: no "Width" or "Depth" in the card',
    (await spaceShown.isVisible()) && (await inCard.count()) === 0,
  );
  await shot('project-inside');
  await sheet(false);
  check(width, 'no sideways scroll (project)', await noSideScroll());
  check(width, 'no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
