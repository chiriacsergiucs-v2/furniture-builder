// Find-it acceptance for the Gaps page (ADR-101, CLAUDE.md R3), run against a production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/gaps/find-it.mjs http://localhost:4173/furniture-builder/
// Starts from the bare app at each width and finds everything by visible text. Not part of `pnpm test`.
import { launchBrowser, previewUrl, finish, trackErrors } from '../lib/harness.mjs';

const url = previewUrl();
const browser = await launchBrowser();
const results = [];
const check = (width, name, ok, detail = '') => {
  results.push({ width, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${width}px ${name}${detail ? ` — ${detail}` : ''}`);
};

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 800 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  const noSideScroll = async () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  await page.goto(url);
  // "Back to the editor" (checked at the end) shows only with a design open (ADR-120, ADR-211), so one is made first.
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('list', { name: 'Start from' })
    .getByRole('button')
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  if (await page.getByRole('dialog', { name: 'Getting started' }).isVisible())
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
  // The Gaps page is reached from the Information page since the More menu was trimmed (backlog N463,
  // src/ui/shell/MoreMenu.tsx: "The Gaps page (ADR-101) is reached from the Information page").
  await page.locator('summary[aria-label="More"]').click();
  await page.getByRole('button', { name: /^Information and guides/ }).click();
  const item = page
    .getByRole('main', { name: 'Information and guides' })
    .getByRole('button', { name: /^Gaps/ });
  await item.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  check(
    width,
    'visible "Gaps" on the Information page (⋯ More › Information and guides)',
    await item.isVisible(),
  );
  await item.click();
  const heading = page.getByRole('heading', { name: 'Gaps', exact: true });
  await heading.waitFor();
  check(width, 'page heading "Gaps"', await heading.isVisible());
  check(width, 'address is #gaps', page.url().endsWith('#gaps'));

  const totals = page.getByRole('region', { name: 'Totals' });
  check(
    width,
    'status counts: Open, Acknowledged, Moved to an ADR, Done, Marked by you',
    (await totals.getByText('Open', { exact: true }).isVisible()) &&
      (await totals.getByText('Acknowledged', { exact: true }).isVisible()) &&
      (await totals.getByText('Moved to an ADR', { exact: true }).isVisible()) &&
      (await totals.getByText('Done', { exact: true }).isVisible()) &&
      (await totals.getByText('Marked by you', { exact: true }).isVisible()),
  );
  check(width, 'no sideways scroll on the page', await noSideScroll());

  const openFilter = page.getByRole('button', { name: /^Open \(\d+\)$/ });
  check(
    width,
    'Open filter on by default',
    (await openFilter.getAttribute('aria-pressed')) === 'true',
  );
  // Done gaps move to docs/adr/GAPS-archive.md (N170) and are not on this page: the Done filter is a toggle that counts
  // none and lists no gap (tests/find-it/feature-gaps-sync.test.tsx holds the same "Done (0)").
  const doneFilter = page.getByRole('button', { name: /^Done \(\d+\)$/ });
  const doneCount = Number(/\((\d+)\)/.exec(await doneFilter.innerText())[1]);
  const openRows = await page.locator('li.gap').count();
  await doneFilter.click();
  check(
    width,
    'Done filter is on and adds no gap (done gaps are archived)',
    (await doneFilter.getAttribute('aria-pressed')) === 'true' &&
      (await page.locator('li.gap').count()) === openRows + doneCount,
    `Done (${doneCount}), ${openRows} rows`,
  );
  await doneFilter.click();

  // A gap that is on the page now (the ledger changes), found by the id of its first row.
  const gapId = /G-\d+/.exec(await page.locator('li.gap').first().innerText())[0];
  const search = page.getByRole('searchbox', { name: 'Search the gaps' });
  await search.fill(gapId);
  const row = page.locator('li.gap').filter({ hasText: gapId });
  check(width, `search finds a gap by id (${gapId})`, (await row.count()) === 1);
  check(
    width,
    '"1 of" shown after the search',
    await page.getByText(/^1 of \d+ shown$/).isVisible(),
  );
  await row.locator('summary').click();
  check(
    width,
    'expanded gap shows "Suggested pick"',
    await row.getByText('Suggested pick').isVisible(),
  );
  check(
    width,
    'expanded gap shows "Missing"',
    await row.getByText('Missing', { exact: true }).isVisible(),
  );
  check(width, 'no sideways scroll with a gap open', await noSideScroll());

  const ack = row.getByRole('button', { name: 'Acknowledge' });
  await ack.click();
  check(width, 'Acknowledge is pressed', (await ack.getAttribute('aria-pressed')) === 'true');
  const note = row.getByLabel('Your note');
  await note.fill(`checked at ${width}`);

  await page.getByRole('button', { name: /^Copy decisions \(1\)$/ }).click();
  const box = page
    .getByRole('region', { name: 'Decisions to paste to Claude' })
    .locator('textarea');
  const text = await box.inputValue();
  check(
    width,
    `Copy decisions shows "acknowledge ${gapId}" with the note`,
    text.includes(`acknowledge ${gapId}`) && text.includes(`checked at ${width}`),
    text.split('\n')[1] ?? '',
  );

  // The note is saved while typing (no blur needed); give the short save delay time before reloading.
  await page.waitForTimeout(800);
  await page.reload();
  await heading.waitFor();
  await page.getByRole('searchbox', { name: 'Search the gaps' }).fill(gapId);
  const again = page.locator('li.gap').filter({ hasText: gapId });
  check(
    width,
    'mark survives a reload ("You: acknowledge")',
    await again.getByText('You: acknowledge').isVisible(),
  );
  await again.locator('summary').click();
  check(
    width,
    'typed note survives a reload without leaving the box',
    (await again.getByLabel('Your note').inputValue()) === `checked at ${width}`,
  );
  await again.locator('summary').click();
  check(
    width,
    '"Marked by you" counts 1 after the reload',
    (
      await page.getByRole('region', { name: 'Totals' }).locator('.tile').last().innerText()
    ).startsWith('1'),
  );
  await again.locator('summary').click();
  await again.getByRole('button', { name: 'Acknowledge' }).click();
  check(
    width,
    'tapping Acknowledge again clears it',
    (await again.getByRole('button', { name: 'Acknowledge' }).getAttribute('aria-pressed')) ===
      'false',
  );

  await page.getByRole('button', { name: 'Back to the editor' }).click();
  check(width, 'Back to the editor leaves #gaps', !page.url().endsWith('#gaps'));
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await finish(browser, results);
