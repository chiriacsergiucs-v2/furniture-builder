// Browser find-it for drawer groups (ADR-313, G-676): what jsdom cannot see. From the bare app at 360 and 390 px,
// with More › Drawer groups turned on: the "What to change" row stays at the top of the drawer while it scrolls
// (sticky), scrolls sideways itself when its buttons do not fit while the page never does, its buttons are 44 px
// tall, and More does not repeat Construction while the row offers it (drawer audit 2026-12-08, D16).
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { moreItem, moreItemLocator, closeMore, sheetTo, skipHints } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
// The app's own default (groups on, first-run hints shown), not the harness's full drawer for older scripts.
const browser = await launchBrowser({ appDefault: true });
const results = [];
const { check } = makeChecker(results);

for (const width of [360, 390]) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await skipHints(page).catch(() => {});
  // Groups are on by default; turn them on if this device chose off.
  const sw = await moreItemLocator(page, /Drawer groups/);
  if (/off/.test(await sw.innerText())) await sw.click();
  else await closeMore(page);
  await page.waitForTimeout(300);
  // The phone sheet opens half way so the drawer (and its row) is on screen.
  await sheetTo(page, 'Half');
  check(
    width,
    'groups on by default',
    await page.getByRole('toolbar', { name: 'What to change' }).isVisible(),
  );
  await page.screenshot({ path: `${out}/drawer-groups-open-${width}.png` });

  const bar = page.getByRole('toolbar', { name: 'What to change' });
  check(width, '"What to change" row shown', await bar.isVisible());
  const buttons = bar.getByRole('button');
  const names = await buttons.allInnerTexts();
  check(
    width,
    'Sizing, Material, Construction and Results offered, in that order',
    names.join() === 'Sizing,Material,Construction,Results',
    names.join(', '),
  );
  const heights = await buttons.evaluateAll((bs) =>
    bs.map((b) => Math.round(b.getBoundingClientRect().height)),
  );
  check(
    width,
    'group buttons at least 44 px tall',
    heights.every((h) => h >= 44),
    heights.join(' '),
  );
  const sticky = await bar.evaluate((el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement)
      if (getComputedStyle(e).position === 'sticky') return true;
    return false;
  });
  check(width, 'row is sticky', sticky);
  const sideways = await bar.evaluate((el) => {
    const ox = getComputedStyle(el).overflowX;
    return el.scrollWidth <= el.clientWidth + 1 || ox === 'auto' || ox === 'scroll';
  });
  check(width, 'row fits or scrolls sideways itself', sideways);
  check(width, 'no sideways page scroll', await noSideScroll());

  // Sticky in use: open the biggest group and scroll the drawer; the row keeps its place.
  await bar.getByRole('button', { name: 'Construction' }).click();
  await page.waitForTimeout(300);
  const before = (await bar.boundingBox())?.y ?? -1;
  const scroller = await bar.evaluateHandle((el) => {
    for (let e = el.parentElement; e; e = e.parentElement)
      if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))
        return e;
    return null;
  });
  const scrolled = await page.evaluate((s) => {
    if (!s) return false;
    s.scrollTop = 400;
    return s.scrollTop > 0;
  }, scroller);
  await page.waitForTimeout(200);
  const after = (await bar.boundingBox())?.y ?? -2;
  check(
    width,
    'row keeps its place while the drawer scrolls',
    !scrolled || Math.abs(after - before) <= 1,
    `scrolled ${scrolled}, y ${before} → ${after}`,
  );

  // More does not repeat Construction while the row offers it (drawer audit 2026-12-08, D16).
  check(
    width,
    'no Settings in More while the row offers Construction',
    (await (await moreItemLocator(page, 'Settings')).count()) === 0,
  );
  await closeMore(page);
  await page.screenshot({ path: `${out}/drawer-groups-${width}.png` });

  // A project offers Room as a group (G-677): picking it turns Room mode on and keeps the pieces list
  // (flow cost audit 2026-12-08, P3).
  await moreItem(page, /New…/);
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /^Project with several pieces/ })
    .click();
  await page.waitForTimeout(800);
  await sheetTo(page, 'Half');
  const room = bar.getByRole('button', { name: 'Room' });
  check(width, 'a project offers the Room group', await room.isVisible());
  await room.click();
  await page.waitForTimeout(300);
  check(width, 'Room picked (pressed)', (await room.getAttribute('aria-pressed')) === 'true');
  check(
    width,
    'Room keeps the pieces list',
    await page.getByRole('heading', { name: 'Pieces' }).isVisible(),
  );
  check(width, 'no page errors', errors.length === 0, errors.join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
