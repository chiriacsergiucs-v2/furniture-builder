// Browser find-it for the main-pages and all-pages critique fixes (N466, N468; burst debt of 2026-11-30), from the bare
// app at 390 and 1280 px: page names in the bar, the empty Projects page framed with its heading hidden, the Catalog's
// group chips in its sticky toolbar as one row that scrolls itself, the editor's name field on its own row on a phone,
// the results tabs on one row with "Checks" in it, the estimate chip with its chevron. Opens the production preview, or
// the URL given as the first argument.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goBuild } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [390, 1280]) {
  const phone = width < 500;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  // Projects (the bare app): page names in the bar; the empty state framed, its heading hidden while empty.
  await page.goto(url);
  const places = page.getByRole('navigation', { name: 'Places' });
  await page.getByRole('button', { name: 'Create a new project' }).waitFor();
  await page.locator('.empty.first-run').waitFor({ timeout: 10000 });
  for (const n of ['Projects', 'Catalog', 'Editor'])
    check(
      width,
      `bar names the page "${n}"`,
      await places.getByRole('link', { name: new RegExp(`^${n}`) }).isVisible(),
    );
  check(
    width,
    'empty Projects page: the first-run note shown, "Choose a project" for screen readers only',
    (await page.locator('.empty.first-run').isVisible()) &&
      /\bsr-only\b/.test(
        (await page.getByRole('heading', { name: 'Choose a project' }).getAttribute('class')) ?? '',
      ),
  );
  check(width, 'no sideways scroll (Projects)', await noSideScroll());

  // Catalog: the group chips sit in the sticky toolbar, one row that scrolls itself. They belong to the classic list,
  // which the Catalog finder (on by default, More switch) replaces, so the finder is turned off as the switch would.
  await page.evaluate(() => localStorage.setItem('fb:catalogFinder', 'off'));
  await page.reload();
  await page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('link', { name: /^Catalog/ })
    .click();
  const chips = page.getByRole('navigation', { name: 'Jump to a group' });
  await chips.waitFor({ timeout: 10000 });
  const chipInfo = await chips.evaluate((el) => {
    let sticky = false;
    for (let e = el; e && e !== document.body; e = e.parentElement)
      if (getComputedStyle(e).position === 'sticky') sticky = true;
    const tops = new Set(
      [...el.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().top)),
    );
    const ox = getComputedStyle(el).overflowX;
    return {
      sticky,
      rows: tops.size,
      scrolls: el.scrollWidth <= el.clientWidth + 1 || /auto|scroll/.test(ox),
    };
  });
  check(width, 'group chips in a sticky toolbar', chipInfo.sticky);
  check(width, 'group chips on one row', chipInfo.rows === 1, `${chipInfo.rows} rows`);
  check(width, 'group chips fit or scroll themselves', chipInfo.scrolls);
  check(width, 'no sideways scroll (Catalog)', await noSideScroll());

  // Editor: a single piece; the name field on its own row on a phone; the estimate chip's chevron.
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  const name = page.getByRole('textbox', { name: 'Name of this piece' });
  check(width, 'editor name field shown and named', await name.isVisible());
  if (phone) {
    const own = await name.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const bar = el.closest('header') ?? document.body;
      return [...bar.querySelectorAll('button, a')].every((b) => {
        const q = b.getBoundingClientRect();
        if (!q.width || !q.height) return true;
        return (
          q.bottom <= r.top + 1 || q.top >= r.bottom - 1 || q.right <= r.left || q.left >= r.right
        );
      });
    });
    check(width, 'name field on its own row (no control beside it)', own);
  }
  const chip = page.locator('.estimate-chip').first();
  if (await chip.isVisible())
    check(width, 'estimate chip has a chevron', (await chip.locator('svg').count()) > 0);

  // Results: the tabs on one row, "Checks" in it.
  await goBuild(page);
  const tabs = page.getByRole('tablist', { name: 'Results' }).first();
  // The one tab row is the desktop fix (the results column beside the drawing); a phone's tabs may wrap.
  if (!phone && (await tabs.isVisible())) {
    const t = await tabs.evaluate((el) => ({
      rows: new Set(
        [...el.querySelectorAll('[role=tab]')].map((x) =>
          Math.round(x.getBoundingClientRect().top),
        ),
      ).size,
      names: [...el.querySelectorAll('[role=tab]')].map((x) => x.textContent.trim()),
    }));
    check(width, 'results tabs on one row', t.rows === 1, `${t.rows} rows: ${t.names.join(', ')}`);
    check(
      width,
      '"Checks" among the results tabs',
      t.names.some((n) => /^Checks/.test(n)),
      t.names.join(', '),
    );
  } else if (!phone) check(width, 'results tabs shown', false);
  check(width, 'no sideways scroll (Editor)', await noSideScroll());
  await page.screenshot({ path: `${out}/critique-fixes-${width}.png` });
  check(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
