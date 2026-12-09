// Find-it acceptance for a front on a divided space (backlog N501, user 2026-12-08; gap G-690), against a production
// build or the live site:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/section-fronts/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// From the bare app at 390 and 1280 px, by role and visible text: Sideboard → Compose → Structure → Interior → Flap puts
// one flap across the whole space at once, with Undo and "Put one on each section" in the notice (ADR-314); Put one on
// each section says each section has its own front; Door puts one door across and shows its handles. The View switch (Front · 3D, opens on 3D) is checked by tools/ui-trim. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goCompose, skipHints } from '../lib/steps.mjs';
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
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/section-fronts-${name}-${width}.png` });
  const btn = (name) => page.getByRole('button', { name, exact: true });

  await page.goto(url);
  await btn('New single piece').click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Sideboard/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  if (phone) await skipHints(page);
  await goCompose(page);
  const peek = page.locator('.sheet-peek');
  if (
    (await peek.isVisible().catch(() => false)) &&
    (await peek.getAttribute('aria-expanded')) === 'false'
  )
    await peek.click();
  const interior = page.getByRole('treeitem', { name: /^Interior/ }).first();
  if (!(await interior.isVisible().catch(() => false)))
    await page.getByText('Structure', { exact: true }).first().click();
  await interior.click();
  const front = page.getByRole('radiogroup', { name: 'Front' }).first();
  await front.getByRole('radio', { name: 'Flap' }).click();
  const notice = page.getByText(/^One front across the whole space \(\d+ sections\)/);
  await notice.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  check(
    width,
    'Flap on a divided space: one across at once, with Undo and Put one on each section',
    (await notice.isVisible()) &&
      (await page.locator('.notice').getByRole('button', { name: 'Undo' }).isVisible()) &&
      (await btn('Put one on each section').isVisible()),
  );
  await shot('notice');
  await btn('Put one on each section').click();
  const hint = page.getByText('Each section has its own front: select a section to change it.');
  await hint.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  check(
    width,
    'Each section: the space says each section has its own front',
    await hint.isVisible(),
  );

  await front.getByRole('radio', { name: 'Door' }).click();
  const handles = page.getByRole('radiogroup', { name: 'Handles on the doors' }).first();
  await handles.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  check(width, 'Door: one door across, its handles offered', await handles.isVisible());
  check(width, 'Door across: the each-section note is gone', !(await hint.isVisible()));
  await shot('whole');

  if (phone)
    check(
      width,
      'No horizontal scroll',
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    );
  check(width, 'No page errors', errors.length === 0, errors.join('; '));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
