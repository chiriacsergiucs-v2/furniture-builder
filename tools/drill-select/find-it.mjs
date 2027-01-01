// Find-it acceptance for outside-in selection (ADR-083, backlog N78), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/drill-select/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by visible text. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker, finish } from '../lib/harness.mjs';
import { goBuild, goCompose, pickCatalogRow, selectionDepth } from '../lib/steps.mjs';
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
  const ck = (name, ok, detail) => check(width, name, ok, detail);
  // What is selected, by visible text: the phone sheet's peek row, or the side inspector on a desktop.
  const said = () => (phone ? page.locator('.sheet-peek') : page.locator('aside.side')).innerText();
  // A desktop's drawer names the space in its title; the path "Where this space sits" that also showed its level is
  // gone (user 2026-12-07, N490), so the level comes from the Structure tree (`selectionDepth`: Whole cabinet 1,
  // Interior 2, a bay 3, a space in it 4).
  const deskSel = async (name, depth) =>
    (await page.locator('aside.side').getByRole('heading', { name, exact: true }).isVisible()) &&
    (await selectionDepth(page)) === depth;

  // 1. Bare app → New single piece → Wardrobe (two bays; the left bay divided into a top and a hanging space).
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Wardrobe/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await goCompose(page);
  ck('front view shown', await page.locator('figure.elevation').isVisible());

  // 2. Three taps at one spot in the hanging space, then a fourth.
  // The spot is measured before each tap: on a phone the sheet opening on a selection moves the drawing.
  const hanging = page.getByRole('button', { name: /^Hanging space, / });
  const tap = async () => {
    const b = await hanging.boundingBox();
    // The middle: with the half sheet at 60 % (ADR-314) the drawing is small and a selected space's "+" split
    // handles cover its upper quarter.
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.5);
    await page.waitForTimeout(250);
  };
  await tap();
  let t = await said();
  ck('1st tap: whole piece', t.includes('Selected: Whole cabinet'), t.slice(0, 80));
  ck('whole piece outlined', (await page.locator('.el-selection').count()) === 1);
  await page.screenshot({ path: `${out}/drill-1-${width}.png` });
  await tap();
  t = await said();
  ck(
    '2nd tap: the left bay',
    phone ? t.includes('Selected: Left: Divided space') : await deskSel('Left: Divided space', 3),
    t.replace(/\n/g, ' | ').slice(0, 160),
  );
  await tap();
  t = await said();
  ck(
    '3rd tap: the hanging space',
    phone ? t.includes('Selected: Bottom: Hanging') : await deskSel('Bottom: Hanging', 4),
    t.slice(0, 80),
  );
  ck('hanging space marked selected', (await hanging.getAttribute('aria-pressed')) === 'true');
  await page.screenshot({ path: `${out}/drill-3-${width}.png` });
  await tap();
  t = await said();
  // The innermost space stays (ADR-314; it wrapped back to the whole piece before, G-051).
  ck(
    '4th tap: the hanging space stays',
    phone ? t.includes('Selected: Bottom: Hanging') : await deskSel('Bottom: Hanging', 4),
    t.slice(0, 80),
  );

  // 3. A tap in the right bay after the left bay is selected selects the right bay.
  await tap();
  const right = page.getByRole('button', { name: /shelves space, / });
  const r = await right.boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height * 0.25);
  await page.waitForTimeout(150);
  ck(
    'tap in the other bay selects that bay',
    (await right.getAttribute('aria-pressed')) === 'true',
  );

  // 3b. The same taps in 3D (phone, Build & Preview): the peek row names the selection.
  if (phone) {
    await goBuild(page);
    // A phone opens Build & Preview in 2D (ADR-144): tap "3D" as a user would.
    const three3d = page.getByRole('radio', { name: '3D', exact: true });
    if ((await three3d.getAttribute('aria-checked')) !== 'true') await three3d.click();
    await page.waitForTimeout(2500);
    const c = await page.locator('canvas').first().boundingBox();
    const seen = [];
    // ADR-238: pixels in the selection colour (#2d5b4c, edges and tint) on the canvas, per tap.
    const green = [];
    const greenPixels = async () => {
      // Only what the 3D view draws: the tools floating over the canvas (Measure, Hide board, Show only this board,
      // turn) would cover the top of the outline and count their own borders (G-751).
      const style = '.three-tools, .view-turn { visibility: hidden !important; }';
      const png = (await page.screenshot({ clip: c, style })).toString('base64');
      return page.evaluate(async (b64) => {
        // A data: picture (the page's CSP allows data: images, not a fetch of one).
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const cv = new OffscreenCanvas(img.width, img.height);
        const g = cv.getContext('2d');
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4)
          if (
            Math.abs(d[i] - 45) < 30 &&
            Math.abs(d[i + 1] - 91) < 30 &&
            Math.abs(d[i + 2] - 76) < 30
          )
            n++;
        return n;
      }, png);
    };
    for (let i = 0; i < 4; i++) {
      await page.mouse.click(c.x + c.width * 0.4, c.y + c.height * 0.6);
      await page.waitForTimeout(500);
      seen.push((await said()).split('\n')[0].replace('Selected: ', ''));
      green.push(await greenPixels());
    }
    // The hanging space (2nd tap) marks only its own panels: fewer selection pixels than its bay (1st), and some.
    ck(
      '3D: selecting one space highlights only its panels',
      green[1] > 0 && green[1] < green[0],
      green.join(' / '),
    );
    // Names carry their path ("Left: Divided space", "Bottom: Hanging"). The tap before these left the right bay selected; the 1st 3D tap lands in the left bay.
    ck(
      // The innermost space stays (ADR-314; it wrapped back to the whole piece before).
      '3D: taps at one spot drill in and stay on the innermost space',
      seen.join(' › ') ===
        'Left: Divided space › Bottom: Hanging › Bottom: Hanging › Bottom: Hanging',
      seen.join(' › '),
    );
    await goCompose(page);
  }

  // 4. A project (ADR-083, ADR-088): a tap on the selected piece selects the whole piece; the project stays open.
  const dlg = page.locator('dialog[open]');
  const peek = page.locator('.sheet-peek');
  const sheet = async (open) => {
    if (phone && (await peek.getAttribute('aria-expanded')) !== String(open)) await peek.click();
    await page.waitForTimeout(200);
  };
  await page.goto(url);
  await page.getByRole('button', { name: 'Create a new project', exact: true }).click();
  await dlg.locator('input').fill(`Drill ${width}`);
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await sheet(true);
  await page.getByRole('button', { name: 'Add a piece', exact: true }).first().click();
  await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Wardrobe');
  await pickCatalogRow(dlg);
  await dlg.waitFor({ state: 'detached' }).catch(() => {});
  const place = page.getByRole('button', { name: 'Place to the right', exact: true });
  if (await place.isVisible()) await place.click();
  await sheet(false);
  const planRadio = page.getByRole('radio', { name: /^(Front|Plan)$/ });
  if (await planRadio.isVisible().catch(() => false)) await planRadio.click();
  const onPlan = page.locator('g.plan-piece', { hasText: 'Wardrobe' }).first();
  const tapPlan = async () => {
    const p = await onPlan.boundingBox();
    await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
    await page.waitForTimeout(250);
  };
  // A piece just added is already selected; one more tap selects the whole piece inside the project editor, which
  // stays open (ADR-088 replaced "a 2nd tap opens it"; the full steps are in tools/project-drill/find-it.mjs).
  ck(
    'project: the added piece is selected',
    (await onPlan.getAttribute('aria-pressed')) === 'true',
  );
  await tapPlan();
  await sheet(true);
  // textContent: the phone sheet may skip rendering the region off screen, so innerText holds only its title. The
  // phone has no "Project" heading (ADR-241); the project's Add a piece button shows the project is still open.
  // The section lost its "Inside this piece" title (user 2026-12-07, N490): found by its id.
  t = await page.locator('#inside-piece').textContent();
  ck(
    'project: a tap on the selected piece selects the whole piece, project still open',
    t.includes('Selected: Whole cabinet') &&
      (await page.getByRole('button', { name: 'Add a piece', exact: true }).count()) > 0,
    t.slice(0, 80),
  );
  await page.screenshot({ path: `${out}/drill-project-${width}.png` });

  ck(
    'no horizontal scroll',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
  );
  ck('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await finish(browser, results);
