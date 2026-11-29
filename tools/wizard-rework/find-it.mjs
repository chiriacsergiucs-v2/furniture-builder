// Browser acceptance for ADR-310 (CLAUDE.md R3, `- Acceptance: browser`): the New-piece wizard as one live form, on
// the production build, from the bare app at 360 and 390 px with the flag `fb:newWizard` on, and the step-by-step
// wizard with the flag off. Checks the sections, the phone strip staying in view after a scroll, no sideways scroll,
// 44 px targets and a piece created from the footer.
//   pnpm build && pnpm preview &
//   node tools/wizard-rework/find-it.mjs [url] [out dir]
// Prints `PASS 360`, `PASS 390` and `PASS flag-off` when each run passes; exits 1 on any failure. Not part of `pnpm test`.
import { mkdirSync } from 'node:fs';
import { launchBrowser, outDir, previewUrl } from '../lib/harness.mjs';

const url = previewUrl();
const out = outDir('/tmp/furniture-wizard-rework');
mkdirSync(out, { recursive: true });
const browser = await launchBrowser({
  args: process.env.CHROMIUM_PATH
    ? ['--disable-gpu', '--disable-software-rasterizer', '--use-gl=disabled']
    : [],
});
let failed = 0;

/** One run: a fresh context at `width` with the flag set to `flag`; `body` gets `check(name, ok, detail)`. */
async function run(label, width, flag, body) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await ctx.addInitScript((v) => localStorage.setItem('fb:newWizard', v), flag);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let ok = true;
  const check = (name, pass, detail = '') => {
    console.log(`${pass ? 'PASS' : 'FAIL'} ${label} ${name}${detail ? ` — ${detail}` : ''}`);
    if (!pass) ok = false;
  };
  try {
    await page.goto(url);
    await page.getByLabel('More', { exact: true }).click();
    await page.getByRole('button', { name: /New…/ }).click();
    const start = page.getByRole('dialog', { name: 'Start something new' });
    await start.getByRole('button', { name: /New piece, step by step/ }).click();
    const wiz = page.getByRole('dialog', { name: 'New piece' });
    await wiz.waitFor();
    await body({ page, wiz, check, width });
    check('no page errors', errors.length === 0, errors.join(' | '));
  } catch (e) {
    check('script ran', false, e instanceof Error ? e.message : String(e));
  } finally {
    await ctx.close();
  }
  if (ok) console.log(`PASS ${label}`);
  else failed++;
}

/** Nothing scrolls sideways: the page and the dialog body. */
const noSideScroll = (page) =>
  page.evaluate(() => {
    const body = document.querySelector('dialog[open] .dialog-body');
    return (
      document.documentElement.scrollWidth <= window.innerWidth &&
      (!body || body.scrollWidth <= body.clientWidth)
    );
  });

const box = async (loc) => {
  const b = await loc.boundingBox();
  if (!b) throw Error('not visible');
  return b;
};

try {
  for (const width of [360, 390]) {
    await run(String(width), width, 'on', async ({ page, wiz, check }) => {
      const strip = wiz.getByRole('complementary', { name: 'Preview' });
      const create = wiz.getByRole('button', { name: 'Create piece', exact: true });
      check(
        'the Type section by its heading',
        await wiz.getByRole('heading', { name: 'Type' }).isVisible(),
      );
      check('the commit button in the footer from the start, off', await create.isDisabled());
      check(
        'no Next button',
        (await wiz.getByRole('button', { name: 'Next', exact: true }).count()) === 0,
      );
      await wiz.getByRole('radio', { name: /^Cabinet \(closed box\)/ }).click();
      await wiz.getByRole('heading', { name: 'Size' }).waitFor();
      const stripCount = strip.getByRole('button', { name: /^(Checks: |No problems found)/ });
      const top = await box(strip);
      check('the strip sits at the top of the body', top.y < 260, `y=${Math.round(top.y)}`);
      check('the strip shows the size', await strip.getByText(/\d+ × \d+ × \d+ mm/).isVisible());
      check('the strip count is 44 px tall', (await box(stripCount)).height >= 44);
      check('no sideways scroll with the sections', await noSideScroll(page));
      await page.screenshot({ path: `${out}/1-form-${width}.png` });

      // A jump to Checks scrolls the body; the strip stays in view and the heading lands under it.
      await wiz
        .getByRole('list', { name: 'Jump to section' })
        .getByRole('button', { name: /Checks/ })
        .click();
      const checks = wiz.getByRole('heading', { name: 'Checks' });
      await checks.waitFor();
      await page.waitForTimeout(200);
      const scrolled = await page.evaluate(
        () => document.querySelector('dialog[open] .dialog-body')?.scrollTop ?? 0,
      );
      const after = await box(strip);
      const head = await box(checks);
      check('the body scrolled', scrolled > 200, `scrollTop=${scrolled}`);
      check(
        'the strip stays in view after the scroll',
        (await strip.isVisible()) && after.y >= 0 && after.y < 200,
        `y=${Math.round(after.y)}`,
      );
      check(
        'the jumped-to heading is not under the strip',
        head.y >= after.y + after.height - 1,
        `heading y=${Math.round(head.y)}, strip bottom=${Math.round(after.y + after.height)}`,
      );
      check(
        'the focus is on the Checks heading',
        (await page.evaluate(() => document.activeElement?.textContent)) === 'Checks',
      );
      check('no sideways scroll at Checks', await noSideScroll(page));
      await page.screenshot({ path: `${out}/2-checks-${width}.png` });

      // A later section's cards open on request.
      await wiz
        .getByRole('list', { name: 'Jump to section' })
        .getByRole('button', { name: /Dividers/ })
        .click();
      const dividers = wiz.getByRole('region', { name: 'Dividers' });
      const more = dividers.getByRole('button', { name: 'Suggestions for this step' });
      check('the disclosure is 44 px tall', (await box(more)).height >= 44);
      await more.click();
      const cards = dividers.getByRole('region', { name: 'Suggested combinations' });
      await cards.waitFor();
      check(
        'a later section’s cards open',
        (await cards.getByRole('button', { name: /^Use this: / }).count()) > 0,
      );
      check('no sideways scroll with the cards open', await noSideScroll(page));
      check('the strip stays in view with the cards open', (await box(strip)).y < 200);
      await page.screenshot({ path: `${out}/3-cards-${width}.png` });

      // The footer creates the piece.
      check('the commit button is 44 px tall', (await box(create)).height >= 44);
      check('the commit button is on', await create.isEnabled());
      await create.click();
      await wiz.waitFor({ state: 'detached' });
      check('the piece is created and the wizard closes', (await wiz.count()) === 0);
    });
  }

  await run('flag-off', 390, 'off', async ({ page, wiz, check }) => {
    check('the step rail', await wiz.getByRole('list', { name: 'Wizard steps' }).isVisible());
    check('Next', await wiz.getByRole('button', { name: 'Next', exact: true }).isVisible());
    check(
      'no jump index',
      (await wiz.getByRole('list', { name: 'Jump to section' }).count()) === 0,
    );
    check('no sideways scroll', await noSideScroll(page));
  });
} finally {
  await browser.close();
}
console.log(failed ? `${failed} run(s) failed` : 'all runs passed');
if (failed) process.exit(1);
