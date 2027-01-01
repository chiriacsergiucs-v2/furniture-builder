// Find-it acceptance for the plan label floor (G-700, N527; mobile review F4), run against a production build:
//   bash tools/mobile-middle/with-preview.sh 'node tools/plan-labels/find-it.mjs "$URL" out'
// From the bare app it creates a project, adds two base cabinets and a desk, opens the plan and checks, at 1280 and 390 px,
// that every piece label drawn on the plan is at least 11 CSS px high (the live site drew 3 px at 390 px), and at 1280 px
// that "Desk with pedestal" is on the plan, at 390 px too (G-709, the taller phone plan, with the phone sheet closed: above
// the half-open sheet the plan is half as wide, G-735), with no horizontal page scroll.
// A 600 mm cabinet's name cannot fit at 11 px on a 390 px plan of a 2.6 m run whatever its height (G-712). A label that does not fit its piece at 11 px is not drawn (user pick
// 2026-12-09, "Floor + hide overflow"). Writes `<out dir>/plan-labels-<w>.png`. Exit 1 when any check fails.
import { mkdirSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { setSheet } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const results = [];
const { check } = makeChecker(results);
const FLOOR = 11;
const browser = await launchBrowser();

for (const w of [1280, 390]) {
  const page = await browser.newPage({ viewport: { width: w, height: 844 } });
  page.setDefaultTimeout(10_000);
  try {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Create a new project' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
    await page
      .getByRole('button', { name: 'Skip' })
      .click({ timeout: 3000 })
      .catch(() => {});
    const panel = page.getByRole('complementary', { name: 'Compose' });
    for (const [q, name] of [
      ['Base', /Base cabinet, doors: 1 door/],
      ['Base', /Base cabinet, doors: 1 door/],
      ['Desk', /Desk/],
    ]) {
      const all = panel.getByRole('button', { name: /^All pieces/ }).filter({ visible: true });
      if (await all.count()) await all.first().click();
      await panel
        .getByRole('button', { name: 'Add a piece' })
        .filter({ visible: true })
        .first()
        .click();
      const list = page.getByRole('dialog', { name: 'Add a piece' });
      await list.getByRole('searchbox', { name: 'Search the items' }).fill(q);
      await list.getByRole('button', { name }).first().click();
      await list.waitFor({ state: 'detached' });
    }
    await page
      .getByRole('button', { name: 'Plan', exact: true })
      .filter({ visible: true })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(800);
    if (w === 390) {
      // G-735: above the half-open sheet the plan and the front view sit side by side, so the plan is half as wide and
      // a name that does not fit at the floor is hidden; what is drawn there still meets the floor.
      const heights = await page
        .locator('figure.plan svg .plan-piece text')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      check(
        w,
        `every plan label above the half-open sheet at least ${FLOOR} px high`,
        heights.every((h) => h >= FLOOR),
        JSON.stringify(heights),
      );
      // G-709's taller stacked plan is what shows with the sheet closed.
      await setSheet(page, false, 800);
    }
    const labels = await page
      .locator('figure.plan svg .plan-piece text')
      .evaluateAll((els) =>
        els.map((e) => ({ text: e.textContent, h: e.getBoundingClientRect().height })),
      );
    const small = labels.filter((l) => l.h < FLOOR);
    check(
      w,
      `every plan label at least ${FLOOR} px high`,
      small.length === 0,
      JSON.stringify(labels),
    );
    const svgBox = await page
      .locator('figure.plan > svg')
      .first()
      .evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      });
    console.log(
      `${w}px: plan svg ${svgBox.w}x${svgBox.h}; labels ${labels.map((l) => `${l.text} ${l.h.toFixed(1)}px`).join(', ') || 'none'}`,
    );
    if (w === 1280)
      check(
        w,
        'finds "Desk with pedestal" on the plan',
        labels.some((l) => l.text === 'Desk with pedestal'),
      );
    if (w === 390) {
      // G-709 (user pick 2026-12-09, "Taller phone plan"): the plan is tall enough for the desk's name.
      check(
        w,
        'finds "Desk with pedestal" on the plan',
        labels.some((l) => l.text === 'Desk with pedestal'),
      );
      const scroll = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      }));
      check(w, 'no horizontal page scroll', scroll.sw <= scroll.iw, JSON.stringify(scroll));
    }
    await page
      .locator('figure.plan')
      .first()
      .screenshot({ path: `${out}/plan-labels-${w}.png` });
  } catch (e) {
    check(w, 'plan labels (script error)', false, String(e).split('\n')[0]);
  } finally {
    await page.close();
  }
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks pass`);
process.exit(failed.length ? 1 : 0);
