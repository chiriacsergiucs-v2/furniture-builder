// Find-it acceptance for a project's room drawings at short landscape (G-601), run against a production build:
//   bash tools/mobile-middle/with-preview.sh 'node tools/mobile-middle/find-it-short-landscape.mjs "$URL" out'
//   node tools/mobile-middle/find-it-short-landscape.mjs [url] [out dir] [--json measured.json] [--baseline main.json]
// From the bare app it creates a project, adds two base cabinets and the room and measures, at 844 × 390, the plan and front view
// drawings (each at least 120 px high), the plan's tool row against the result tabs (no overlap) and the page width
// (no sideways scroll). At 390 × 844 it measures the same boxes and compares them with main: `--baseline` reads a file
// this script wrote with `--json` on main; without it the main values below are used (measured 2027-01-01: above the
// half-open sheet the two drawings sit side by side, G-735).
// Writes screenshots `<out dir>/sl-<w>x<h>.png`. Exit 1 when any check fails; a failing step is a FAIL, never a crash.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { addRoom, pickCatalogRow, roomMode } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const jsonPath = arg('--json');
const baselinePath = arg('--baseline');
mkdirSync(out, { recursive: true });
const results = [];
const { check } = makeChecker(results);
const TIMEOUT = 10_000;
const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const MIN_DRAWING = 120;
// The 390 × 844 boxes on main (0e22243b), in px; replaced by `--baseline`.
const MAIN_PORTRAIT = baselinePath
  ? JSON.parse(readFileSync(baselinePath, 'utf8'))['390x844']
  : { plan: 115, front: 133, stage: 226, output: 0 };

const tag = (vp) => `${vp.width}x${vp.height}`;
const msg = (e) => String(e?.message ?? e).split('\n')[0];
const browser = await launchBrowser();
const measured = {};

// A project with a room and two base cabinets, from the bare app.
const openProject = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  const dlg = page.locator('dialog[open]');
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project', exact: true }).click();
  await dlg.locator('input').fill('Short landscape');
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  const hints = page.getByRole('dialog', { name: 'Getting started' });
  if (await hints.isVisible().catch(() => false))
    await hints.getByRole('button', { name: 'Skip' }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Add a piece', exact: true }).first().click();
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Base cabinet');
    await pickCatalogRow(dlg);
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    await page.waitForTimeout(400);
  }
  // The room's tools sit behind the Compose panel's Room switch (N474); off again, the pieces and their tools.
  await addRoom(page);
  await roomMode(page, false);
  await page.waitForTimeout(300);
  return { ctx, page };
};

// The boxes, in page coordinates (scroll included), so boxes below the fold compare correctly.
const measure = (page) =>
  page.evaluate(() => {
    const cw = document.documentElement.clientWidth;
    const rect = (e) => {
      if (!e) return null;
      const b = e.getBoundingClientRect();
      if (b.width === 0 && b.height === 0) return null;
      return {
        left: Math.round(b.left),
        right: Math.round(b.right),
        top: Math.round(b.top + scrollY),
        bottom: Math.round(b.bottom + scrollY),
        height: Math.round(b.height),
      };
    };
    const svgHeight = (label) => {
      const e = document.querySelector(`[aria-label="${label}"]`);
      if (!e) return 0;
      // The drawing itself: the tallest svg in the figure (the others are info icons).
      return Math.round(
        Math.max(0, ...[...e.querySelectorAll('svg')].map((s) => s.getBoundingClientRect().height)),
      );
    };
    // The work column may scroll inside itself: compare boxes in its own coordinates too.
    const work = document.querySelector('main.work');
    const inWork = (b) =>
      b && work ? { ...b, top: b.top + work.scrollTop, bottom: b.bottom + work.scrollTop } : b;
    const tools = inWork(rect(document.querySelector('.plan-views .plan-tools')));
    const tabs = inWork(rect(document.querySelector('.output .tabs')));
    return {
      plan: svgHeight('Room plan, seen from above. Select a piece.'),
      front: svgHeight('Room seen from the front. Select a piece.'),
      stage: rect(document.querySelector('.stage'))?.height ?? 0,
      output: rect(document.querySelector('.output'))?.height ?? 0,
      walls: document.querySelectorAll('.plan-views .wall').length,
      tools,
      tabs,
      pageScroll: document.documentElement.scrollWidth,
      cw,
    };
  });

const overlap = (a, b) =>
  !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const run = async (vp) => {
  const w = tag(vp);
  let ctx;
  try {
    const opened = await openProject(vp);
    ctx = opened.ctx;
    const { page } = opened;
    const m = await measure(page);
    measured[w] = { plan: m.plan, front: m.front, stage: m.stage, output: m.output };
    console.log(`     ${w} measured ${JSON.stringify(m)}`);
    check(w, 'the room is drawn on the plan', m.walls > 0, `${m.walls} walls`);
    check(w, 'no horizontal page scroll', m.pageScroll <= m.cw + 1, `page ${m.pageScroll} px wide`);
    if (vp === LANDSCAPE) {
      check(
        w,
        `room plan drawing is at least ${MIN_DRAWING} px high`,
        m.plan >= MIN_DRAWING,
        `${m.plan} px`,
      );
      check(
        w,
        `room front drawing is at least ${MIN_DRAWING} px high`,
        m.front >= MIN_DRAWING,
        `${m.front} px`,
      );
      check(w, "the plan's tool row is shown", !!m.tools, JSON.stringify(m.tools));
      check(w, 'the result tabs are shown', !!m.tabs, JSON.stringify(m.tabs));
      check(
        w,
        "the plan's tool row does not overlap the result tabs",
        !overlap(m.tools, m.tabs),
        `tools ${JSON.stringify(m.tools)} tabs ${JSON.stringify(m.tabs)}`,
      );
      // The result tabs stay reachable: scrolling the work column brings them into the screen.
      const tabs = page.locator('.output .tabs');
      await tabs.scrollIntoViewIfNeeded().catch(() => {});
      const tb = await tabs.boundingBox().catch(() => null);
      check(
        w,
        'the result tabs scroll into the screen',
        !!tb && tb.y >= 0 && tb.y + tb.height <= vp.height + 1,
        JSON.stringify(tb),
      );
    } else {
      for (const k of ['plan', 'front', 'stage', 'output'])
        check(
          w,
          `${k} height unchanged from main`,
          Math.abs(m[k] - MAIN_PORTRAIT[k]) <= 1,
          `${m[k]} px, main ${MAIN_PORTRAIT[k]} px`,
        );
    }
    await page.screenshot({ path: `${out}/sl-${w}.png` }).catch(() => {});
    check(w, 'no script errors', page.errors.length === 0, page.errors.join(' | '));
  } catch (e) {
    check(w, 'room drawings (script error)', false, msg(e));
  } finally {
    await ctx?.close();
  }
};

await run(LANDSCAPE);
await run(PORTRAIT);
await browser.close();
if (jsonPath) writeFileSync(jsonPath, JSON.stringify(measured, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks pass`);
process.exit(failed.length ? 1 : 0);
