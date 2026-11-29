// Find-it acceptance for typed room walls and wall editing (CLAUDE.md R3, ADR-308, backlog N455), run against a
// production build:
//   pnpm build && pnpm exec vite preview --port 4173 &  node tools/room-edit/find-it.mjs http://localhost:4173/furniture-builder/ <out dir>
// Starts from the bare app at each width and finds everything by role and visible text: a project with one base
// cabinet; Room › "Type the walls" makes a closed room ("Wall 4 closes the room: 3000 mm"); the wall list's "Edit wall 1"
// › "Move in" shortens Wall 2 on the plan ("Wall 2 · 2900") and Undo puts it back; "Split the wall" adds a wall and
// "Join with the next wall" removes it again; a split across a window says why it refused; dragging the plan handle
// "Move wall 1" moves the wall and one Undo reverts the whole drag; no sideways scroll at 390 px. Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir, makeChecker } from '../lib/harness.mjs';
import { goBuild, goCompose } from '../lib/steps.mjs';
import { mkdirSync } from 'node:fs';

const url = previewUrl();
const out = outDir();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const results = [];
const { check } = makeChecker(results);

for (const width of [1280, 390]) {
  const phone = width < 500;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    hasTouch: phone,
    isMobile: phone,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const noSideScroll = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  const shot = (name) =>
    page.screenshot({ path: `${out}/room-edit-${name}-${width}.png`, fullPage: true });
  const dlg = page.locator('dialog[open]');
  const btn = (name, exact = true) => page.getByRole('button', { name, exact });
  const click = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    await loc.click({ timeout: 3000 }).catch(() => loc.dispatchEvent('click'));
  };
  const openSheet = async () => {
    const peek = page.locator('.sheet-peek');
    if ((await peek.isVisible()) && (await peek.getAttribute('aria-expanded')) === 'false')
      await peek.click();
  };
  const room = page.getByRole('region', { name: 'Room', exact: true });
  const openRoom = async () => {
    const fold = room.locator('details.room-fold');
    if ((await fold.count()) && (await fold.getAttribute('open')) === null)
      await click(fold.locator(':scope > summary'));
  };
  const plan = page.getByRole('figure', { name: /Room plan, seen from above/ });
  const planText = () => plan.first().locator('text.wall-label').allTextContents();
  const label = async (n) => (await planText()).find((s) => s.startsWith(`Wall ${n} ·`));
  const undo = async () => {
    await click(page.getByRole('button', { name: /^Undo/ }).first());
  };

  // 1. Bare app → new project → one base cabinet.
  await page.goto(url);
  await click(btn('Create a new project'));
  await dlg.locator('input').fill(`Room edit ${width}`);
  await dlg.getByRole('button', { name: 'Create project' }).click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  await openSheet();
  await click(btn('Add a piece'));
  await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Base cabinet');
  await dlg
    .getByRole('button', { name: /Base cabinet, doors: 1 door \+ shelf/ })
    .first()
    .click();
  await dlg.waitFor({ state: 'detached' }).catch(() => {});
  if (await btn('Place to the right').isVisible()) await click(btn('Place to the right'));
  await openSheet();

  // 2. Creation: "Type the walls" → three rows, the closing wall shown, "Make the room".
  const typeBtn = room.getByRole('button', { name: 'Type the walls' });
  await typeBtn.scrollIntoViewIfNeeded();
  check(width, '"Type the walls" is in the Room panel', await typeBtn.isVisible());
  await click(typeBtn);
  const walk = page.getByRole('region', { name: 'Type the walls' });
  check(
    width,
    'the form says each wall turns left or right',
    await walk.getByText('Then turn').first().isVisible(),
  );
  const fill = async (n, v) => {
    const f = walk.getByLabel(`Wall ${n}`, { exact: true });
    await f.fill(String(v));
    await f.press('Enter');
  };
  await fill(1, 4000);
  await fill(3, 4000);
  check(
    width,
    '"Wall 4 closes the room: 3000 mm" is shown',
    await walk.getByText('Wall 4 closes the room: 3000 mm').isVisible(),
  );
  await fill(2, 1500.5).catch(() => {});
  await shot('walk');
  await fill(2, 3000);
  await click(walk.getByRole('button', { name: 'Make the room' }));
  await walk.waitFor({ state: 'detached' });
  await openRoom();
  check(
    width,
    'the made room is named "Drawn wall by wall"',
    await room
      .getByText(/Drawn wall by wall/)
      .first()
      .isVisible(),
  );
  check(
    width,
    'Wall 1 is 4000 on the plan',
    (await label(1))?.endsWith('4000') === true,
    String(await label(1)),
  );

  // 3. Window on wall 1 (for the refused split), then Edit wall 1 › Move in.
  await click(room.getByRole('button', { name: 'Add window' }));
  const before2 = await label(2);
  await click(room.getByRole('button', { name: 'Edit wall 1' }));
  const tools = room.getByRole('group', { name: 'Edit wall 1' });
  check(
    width,
    '"Move in" is under Edit wall 1',
    await tools.getByRole('button', { name: 'Move in' }).isVisible(),
  );
  await click(tools.getByRole('button', { name: 'Move in' }));
  const after2 = await label(2);
  check(
    width,
    'Move in shortens Wall 2 by 100 mm on the plan',
    before2?.endsWith('3000') && after2?.endsWith('2900'),
    `${before2} → ${after2}`,
  );
  await undo();
  check(width, 'Undo puts Wall 2 back', (await label(2)) === before2, String(await label(2)));

  // 4. Split across the window refuses with a reason; split elsewhere adds a wall; Join removes it.
  const openTools = room.getByRole('button', { name: 'Edit wall 1', exact: true });
  if (await openTools.isVisible().catch(() => false)) await click(openTools);
  const walls = () => room.locator('ul.wall-list > li').count();
  const n0 = await walls();
  const splitAt = tools.getByRole('textbox', { name: 'Split at (mm from the start)' });
  await splitAt.fill('600');
  await splitAt.press('Enter');
  await click(tools.getByRole('button', { name: 'Split the wall' }));
  check(
    width,
    'a split across the window says why it refused',
    await tools.getByRole('alert').first().isVisible(),
  );
  check(width, 'a refused split adds no wall', (await walls()) === n0);
  await splitAt.fill('3500');
  await splitAt.press('Enter');
  await click(tools.getByRole('button', { name: 'Split the wall' }));
  check(width, 'Split the wall adds a wall', (await walls()) === n0 + 1);
  await undo();
  check(width, 'one Undo removes the split', (await walls()) === n0);
  await click(tools.getByRole('button', { name: 'Split the wall' }));
  check(width, 'Split the wall adds a wall again', (await walls()) === n0 + 1);
  await click(tools.getByRole('button', { name: 'Join with the next wall' }));
  check(width, 'Join with the next wall removes it again', (await walls()) === n0);
  await undo();
  check(width, 'one Undo brings the joined wall back', (await walls()) === n0 + 1);
  await undo();
  check(width, 'a second Undo removes the split again', (await walls()) === n0);

  // 5. The plan handle: drag "Move wall 1" down; one Undo reverts the whole drag.
  const handle = plan.first().getByRole('slider', { name: 'Move wall 1' });
  await handle.scrollIntoViewIfNeeded();
  check(width, '"Move wall 1" handle is on the plan', await handle.isVisible());
  const box = await handle.boundingBox();
  const w2 = await label(2);
  if (box) {
    const cx = box.x + box.width / 2,
      cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(cx, cy + k * 6, { steps: 2 });
    await page.mouse.up();
  }
  const w2After = await label(2);
  check(
    width,
    'dragging the handle shortens Wall 2',
    !!w2After && w2After !== w2,
    `${w2} → ${w2After}`,
  );
  await undo();
  check(width, 'one Undo reverts the whole drag', (await label(2)) === w2, String(await label(2)));

  // 6. 3D: "Move walls" on, tap a wall, drag it (one finger on the wall does not orbit), Undo reverts it.
  const planBefore = (await planText()).join('|');
  const done = room.getByRole('button', { name: 'Done editing wall 1', exact: true });
  if (await done.isVisible().catch(() => false)) await click(done);
  await goBuild(page);
  await page.getByRole('radio', { name: '3D', exact: true }).click();
  await page.waitForTimeout(2500);
  const toggle = btn('Move walls');
  await toggle.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
  check(
    width,
    '"Move walls" is in the 3D toolbar, off at first',
    (await toggle.getAttribute('aria-pressed')) === 'false',
  );
  await click(toggle);
  const note = page.locator('.three-drag-note').first();
  check(
    width,
    'Move walls on: "Tap a wall to choose it, then drag it."',
    /Tap a wall to choose it/.test((await note.textContent()) ?? ''),
    (await note.textContent()) ?? '',
  );
  const canvas = page.locator('canvas').first();
  const cb = await canvas.boundingBox();
  const text = async () => (await note.textContent()) ?? '';
  let hit = null;
  // Tap points over the scene until a wall is chosen (the note then names it).
  for (const [fx, fy] of [
    [0.5, 0.25],
    [0.85, 0.32],
    [0.5, 0.4],
    [0.3, 0.3],
    [0.7, 0.45],
    [0.15, 0.5],
    [0.85, 0.55],
  ]) {
    const x = cb.x + cb.width * fx,
      y = cb.y + cb.height * fy;
    if (phone) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await page.waitForTimeout(500);
    if (/Wall \d+: length/.test(await text())) {
      hit = { x, y };
      break;
    }
  }
  check(width, 'tapping a wall chooses it: its length is shown', !!hit, await text());
  if (hit) {
    await page.mouse.move(hit.x, hit.y);
    await page.mouse.down();
    await page.mouse.move(hit.x, hit.y + 40, { steps: 8 });
    await page.mouse.move(hit.x + 30, hit.y + 70, { steps: 8 });
    const live = await text();
    check(
      width,
      'dragging shows "moved … mm" and does not orbit',
      /moved -?\d+ mm/.test(live),
      live,
    );
    await page.mouse.up();
    await page.waitForTimeout(500);
    await goCompose(page);
    await page.getByRole('radio', { name: '2D', exact: true }).click();
    await page.waitForTimeout(1200);
    await openSheet();
    const planMoved = (await planText()).join('|');
    check(width, 'the plan is shown again after 3D', planMoved.length > 0);
    check(
      width,
      'the wall moved in the room plan',
      planMoved !== planBefore,
      `${planBefore} → ${planMoved}`,
    );
    await undo();
    check(
      width,
      'one Undo reverts the 3D drag',
      (await planText()).join('|') === planBefore,
      (await planText()).join('|'),
    );
  }
  await shot('edit');
  if (phone) check(width, 'no sideways scroll at 390 px', await noSideScroll());
  check(width, 'no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
