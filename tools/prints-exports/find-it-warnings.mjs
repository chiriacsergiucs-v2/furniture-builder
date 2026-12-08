// Find-it acceptance for G-693 (backlog N324, N359), run against a production build or the live site:
//   pnpm build && pnpm preview --port 4306 &  node tools/prints-exports/find-it-warnings.mjs http://localhost:4306/furniture-builder/ <out dir>
// Starts from the bare app at 1280 and 390 px and finds everything by role and visible text:
//   a. a Sideboard whose "Widest single door" warning limit (Settings › Checks) is lowered below its doors gets the
//      door warning under Checks; Parts › Print shows it on the cut sheet under "De verificat", in Romanian;
//   b. a project with a Sideboard and a room whose Wall 1 has a picture from the device: Shopping › Shopping list CSV
//      downloads a non-empty CSV with the piece's board, and the picture does not break it.
// window.print is replaced by a counter so the print sheet stays on screen for checks. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { addRoom, goBuild, moreItem, openTab, pickCatalogRow } from '../lib/steps.mjs';
import { mkdirSync, readFileSync } from 'node:fs';

const url = previewUrl('http://localhost:4306/furniture-builder/');
const out = outDir('dist-acceptance/prints-exports-warnings');
mkdirSync(out, { recursive: true });

const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

/** A tiny PNG made in the page: the wall picture "from the device". */
const makePng = async (page) =>
  Buffer.from(
    (
      await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d');
        x.fillStyle = '#f0ece4';
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = '#4682a0';
        x.fillRect(2, 2, 60, 60);
        return c.toDataURL('image/png');
      })
    ).split(',')[1],
    'base64',
  );

// Each part starts in a fresh context on the bare app (empty storage).
/** The cells of one CSV line (`;`, double quotes around a cell, `""` inside one). */
const cells = (line) => {
  const outCells = [''];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted && c === '"' && line[i + 1] === '"') ((outCells[outCells.length - 1] += '"'), i++);
    else if (c === '"') quoted = !quoted;
    else if (c === ';' && !quoted) outCells.push('');
    else outCells[outCells.length - 1] += c;
  }
  return outCells;
};

for (const [width, part] of [1280, 390].flatMap((w) => [
  [w, 'a'],
  [w, 'b'],
])) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  // The print dialog would block the page: count the calls instead, and keep the sheet on screen until afterprint.
  await ctx.addInitScript(() => {
    window.__prints = 0;
    window.print = () => {
      window.__prints++;
    };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const dlg = page.locator('dialog[open]');
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const click = async (loc) => {
    await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await loc.click({ timeout: 5000 }).catch(() => loc.dispatchEvent('click'));
  };
  const panelOf = async (name) => {
    const tab = page.getByRole('tab', { name }).first();
    const id = await tab.getAttribute('aria-controls');
    return id ? page.locator(`[id="${id}"]`) : page.getByRole('tabpanel');
  };
  const sheet = async (open) => {
    const peek = page.locator('.sheet-peek');
    if (phone) await peek.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    if (phone && (await peek.isVisible().catch(() => false)))
      if ((await peek.getAttribute('aria-expanded')) === String(!open)) await peek.click();
    await page.waitForTimeout(200);
  };
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      check(width, name, false, `step failed: ${String(e.message).split('\n')[0]}`);
      await page.screenshot({ path: `${out}/failed-${name.replace(/\W+/g, '_')}-${width}.png` });
    }
  };

  // -------------------------------------------------------------------------------------------------------------
  // a. A cut-sheet warning on the printed sheet.
  // -------------------------------------------------------------------------------------------------------------
  if (part === 'a')
    await step('a. cut-sheet warning', async () => {
      await page.goto(url);
      await click(btn('New single piece'));
      await click(dlg.getByRole('button', { name: /Sideboard/ }).first());
      await page.getByRole('region', { name: 'Drawing' }).waitFor({ timeout: 15000 });
      await moreItem(page, 'Settings');
      await dlg.getByRole('heading', { name: /^Settings: / }).waitFor();
      // The guidance thresholds sit in the "Checks" fold ("Warning limits" with groups on); open it while it is closed.
      const fold = dlg
        .locator('details', {
          has: page.locator('summary', { hasText: /^(Checks|Warning limits)$/ }),
        })
        .first();
      if (!(await fold.evaluate((d) => d.open))) await click(fold.locator('summary').first());
      const limit = dlg.getByLabel('Widest single door', { exact: true });
      check(width, 'Settings › Checks shows "Widest single door"', await limit.isVisible());
      await limit.fill('200');
      await limit.press('Enter');
      await click(dlg.getByRole('button', { name: 'Done' }));
      await dlg.waitFor({ state: 'detached' }).catch(() => {});

      await goBuild(page);
      await openTab(page, /^Checks/);
      const checks = await panelOf(/^Checks/);
      // Each line reads "Check" and the message (Output.tsx Checks).
      const appWarn = checks
        .getByRole('listitem')
        .filter({ hasText: /Door \d+ mm wide; over ~200 mm \(typical\) consider two doors\./ });
      await appWarn
        .first()
        .waitFor({ timeout: 10000 })
        .catch(() => {});
      const tabName = page.getByRole('tab', { name: /^Checks: \d+ to check$/ });
      check(width, 'the Checks tab is named "Checks: N to check"', (await tabName.count()) > 0);
      // Counted now: the Checks list is gone once another tab opens.
      const shownWarnings = await appWarn.count();
      check(
        width,
        'Checks lists "Door … mm wide; over ~200 mm (typical) consider two doors."',
        (await appWarn.count()) > 0,
        `${await appWarn.count()} warning(s)`,
      );

      await openTab(page, /^Parts/);
      const parts = await panelOf(/^Parts/);
      const print = parts.getByRole('button', { name: 'Print', exact: true });
      check(width, 'Parts has "Print", enabled with a warning', await print.isEnabled());
      await click(print);
      await page.locator('.print-root').waitFor({ state: 'attached', timeout: 30000 });
      await page.waitForFunction(() => window.__prints > 0, null, { timeout: 30000 });
      const sheetText = await page.evaluate(() => {
        const r = document.querySelector('.print-root');
        return {
          headings: [...(r?.querySelectorAll('h2') ?? [])].map((h) => h.textContent?.trim()),
          warns: [...(r?.querySelectorAll('.pr-warn li') ?? [])].map((li) => li.textContent ?? ''),
          parts: r?.querySelectorAll('table tbody tr').length ?? 0,
        };
      });
      check(width, 'the print window opened (window.print called)', true);
      check(
        width,
        'the printed cut sheet has its "De verificat" section',
        sheetText.headings.includes('De verificat'),
        sheetText.headings.join(' | '),
      );
      const ro = sheetText.warns.filter((w) =>
        /^Ușă de \d+ mm lățime; peste ~200 mm \(obișnuit\) luați în calcul două uși\.$/.test(w),
      );
      check(
        width,
        'the door warning prints in Romanian ("Ușă de … mm lățime; peste ~200 mm …")',
        ro.length > 0 && ro.length === shownWarnings,
        sheetText.warns.join(' / ') || 'no warnings on the sheet',
      );
      check(
        width,
        'the cut sheet still lists the parts',
        sheetText.parts > 0,
        `${sheetText.parts}`,
      );
      await page.pdf({
        format: 'A4',
        printBackground: true,
        path: `${out}/warning-sheet-${width}.pdf`,
      });
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      await page.locator('.print-root').waitFor({ state: 'detached' });
    });

  // -------------------------------------------------------------------------------------------------------------
  // b. A project with a wall picture: Shopping list CSV.
  // -------------------------------------------------------------------------------------------------------------
  if (part === 'b')
    await step('b. wall-picture Shopping CSV', async () => {
      await page.goto(url);
      await click(btn('Create a new project'));
      await click(btn('Create project'));
      await sheet(true);
      await click(btn('Add a piece'));
      await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Sideboard');
      await pickCatalogRow(dlg);
      await dlg.waitFor({ state: 'detached' }).catch(() => {});
      if (await btn('Place to the right').isVisible()) await click(btn('Place to the right'));
      await sheet(true);
      await addRoom(page);
      await sheet(true);
      const roomFold = page.locator('details.room-fold');
      if ((await roomFold.count()) && !(await roomFold.evaluate((el) => el.open)))
        await roomFold.locator('> summary').click();
      const bg1 = page.getByLabel('Wall 1 background', { exact: true });
      await bg1.scrollIntoViewIfNeeded();
      await bg1.selectOption({ label: 'Picture' });
      await page
        .getByLabel('Add a picture for Wall 1')
        .setInputFiles({ name: 'tiles.png', mimeType: 'image/png', buffer: await makePng(page) });
      const thumb = page.getByRole('img', { name: 'Picture on Wall 1' });
      await thumb.waitFor({ timeout: 8000 }).catch(() => {});
      check(width, 'Wall 1 shows its picture ("Picture on Wall 1")', await thumb.isVisible());
      await sheet(false);

      await goBuild(page);
      await openTab(page, /^Shopping/);
      const shop = await panelOf(/^Shopping/);
      const csvBtn = shop.getByRole('button', { name: /Shopping list CSV/ });
      await csvBtn.first().waitFor({ timeout: 10000 });
      check(width, 'Shopping list CSV is enabled with the wall picture', await csvBtn.isEnabled());
      const boardRow = shop.getByRole('row').filter({ hasText: /PAL 18/ });
      const shopBoard = (await boardRow.count()) > 0;
      const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        click(csvBtn),
      ]);
      const file = `${out}/${dl.suggestedFilename()}`;
      await dl.saveAs(file);
      const csv = readFileSync(file, 'utf8');
      const lines = csv
        .replace(/^﻿/, '')
        .split(/\r?\n/)
        .filter((l) => l.trim());
      check(
        width,
        'the download is a .csv',
        /\.csv$/.test(dl.suggestedFilename()),
        dl.suggestedFilename(),
      );
      check(
        width,
        'the CSV has its header and rows',
        /^Secțiune;Articol;Cantitate;UM;Detalii/.test(lines[0] ?? '') && lines.length > 1,
        `${lines.length - 1} row(s); ${lines[0] ?? ''}`,
      );
      check(
        width,
        "the CSV lists the piece's board (PAL 18), as the Shopping tab does",
        shopBoard && lines.slice(1).some((l) => /PAL 18/.test(l)),
        lines.slice(1, 4).join(' / '),
      );
      check(
        width,
        'the wall picture does not leak into the CSV (no data:, blob: or file name)',
        !/data:image|blob:|tiles\.png/.test(csv),
      );
      check(
        width,
        'every CSV line has the header’s columns, or is the one quoted note at the end',
        lines.every(
          (l, i) =>
            cells(l).length === cells(lines[0]).length ||
            (i === lines.length - 1 && cells(l).length === 1),
        ),
        lines.map((l) => cells(l).length).join(','),
      );
    });

  check(width, `${part}. no page errors`, errors.length === 0, errors.slice(0, 3).join(' / '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
