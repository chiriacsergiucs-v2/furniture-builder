// Flow cost audit (user 2026-12-08, N506, G-694): plays the 30 flows of docs/research/2026-12-08-flow-components.md in
// Chromium, the way a new user would, and scores every step by how hard its control is to reach. Asserts nothing: it
// measures, and writes `<out>/flow-cost.json` plus a screenshot at every dead end.
//
//   pnpm build && pnpm preview &
//   node tools/flow-cost/run.mjs http://localhost:4173/furniture-builder/ <out dir>
//
// Env: FLOWS=1,12,25 runs only those flows; WIDTHS=390 runs one width; ROOM_GLB=<file> is the room model for flow 13.
//
// Cost scale (the defaults of the audit prompt; change them here):
const COST = {
  act: 1, // a click or a typed value on a control that is already on screen
  scroll: 1, // the control is on the page but scrolled away
  sheet: 1, // a phone: the sheet has to be opened or raised first
  group: 2, // a switch of drawer group (the "What to change" row) or results tab place
  hidden: 3, // the control is inside a closed fold or the ⋯ More menu
  dead: 5, // the control is not reachable from where the flow needs it
};
import { launchBrowser, previewUrl, outDir } from '../lib/harness.mjs';
import { goBuild, sheetTo, skipHints } from '../lib/steps.mjs';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const url = previewUrl();
const out = outDir('flow-cost');
mkdirSync(out, { recursive: true });
const only = process.env.FLOWS ? process.env.FLOWS.split(',').map(Number) : null;
const widths = process.env.WIDTHS ? process.env.WIDTHS.split(',').map(Number) : [1280, 390];
const glb = process.env.ROOM_GLB;

// ---- the cost engine ------------------------------------------------------------------------------------------

class Run {
  constructor(page, width, flow) {
    Object.assign(this, {
      page,
      width,
      flow,
      cost: 0,
      steps: [],
      problems: [],
      phone: width < 761,
    });
  }
  log(step, cost, how, note = '') {
    this.cost += cost;
    this.steps.push({ step, cost, how, note });
  }
  problem(step, kind, note) {
    this.problems.push({ step, kind, note });
  }
  async shot(tag) {
    const f = `f${this.flow}-${this.width}-${tag}.png`.replace(/[^\w.-]+/g, '_');
    await this.page.screenshot({ path: `${out}/${f}` }).catch(() => {});
    return f;
  }
}

const visible = async (loc) =>
  (await loc.count()) > 0 &&
  loc
    .first()
    .isVisible()
    .catch(() => false);
/** On screen without scrolling: inside the window and inside every scrolling ancestor. */
const inView = (loc) =>
  loc
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false;
      for (let e = el.parentElement; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (/auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) {
          const b = e.getBoundingClientRect();
          if (r.top < b.top - 1 || r.bottom > b.bottom + 1) return false;
        }
      }
      return true;
    })
    .catch(() => false);

const bar = (page) => page.getByRole('toolbar', { name: 'What to change' });

/** The closed folds a user could open, in the drawer or an open dialog. */
async function closedFolds(page) {
  const scope = (await page.locator('dialog[open]').count())
    ? page.locator('dialog[open]').last()
    : page.locator('aside.side, main.work');
  return scope.locator('details:not([open]) > summary:visible');
}

/**
 * Reach the control `make(page)` the way a user would and add what it cost: on screen (0), scrolled away (+1), in a
 * closed fold (+3), in another drawer group (+2, +3 if folded there), behind the phone sheet (+1), in the ⋯ More menu
 * (+3). Returns the locator, or null after logging a dead end.
 */
async function reach(run, step, make) {
  const { page } = run;
  let extra = 0;
  const hows = [];
  const found = async () => {
    const loc = make(page);
    if (!(await visible(loc))) return null;
    if (!(await inView(loc))) {
      await loc
        .first()
        .scrollIntoViewIfNeeded()
        .catch(() => {});
      extra += COST.scroll;
      hows.push('scroll');
    }
    return loc.first();
  };
  const inFolds = async () => {
    const folds = await closedFolds(page);
    const n = Math.min(await folds.count(), 25);
    for (let i = 0; i < n; i++) {
      const s = (await closedFolds(page)).nth(0);
      const label = ((await s.innerText().catch(() => '')) || '').split('\n')[0].slice(0, 40);
      await s.click().catch(() => {});
      await page.waitForTimeout(120);
      const loc = await found();
      if (loc) {
        extra += COST.hidden;
        hows.push(`fold "${label}"`);
        return loc;
      }
      await s.click().catch(() => {}); // close it again: it did not hold the control
    }
    return null;
  };
  let loc = await found();
  if (!loc && run.phone) {
    const stop = await page
      .getByRole('slider', { name: 'Resize the sheet' })
      .getAttribute('aria-valuetext')
      .catch(() => null);
    if (stop && stop !== 'Full screen') {
      await sheetTo(page, 'Full screen').catch(() => {});
      loc = await found();
      if (loc) {
        extra += COST.sheet;
        hows.push('raise sheet');
      }
    }
  }
  if (!loc && run.phone) {
    // A phone's results are a place of their own (Cut list): the drawer is back in the Editor place.
    const editor = page
      .getByRole('navigation', { name: 'Places' })
      .getByRole('link', { name: 'Editor' });
    if ((await visible(editor)) && (await editor.getAttribute('aria-current')) !== 'page') {
      await editor.click().catch(() => {});
      await page.waitForTimeout(500);
      loc = await found();
      if (loc) {
        extra += COST.group;
        hows.push('back to the Editor place');
      }
    }
  }
  if (!loc) loc = await inFolds();
  if (!loc && (await visible(bar(page)))) {
    const names = await bar(page).getByRole('button').allInnerTexts();
    for (const g of names) {
      const b = bar(page).getByRole('button', { name: g, exact: true });
      if ((await b.getAttribute('aria-pressed')) === 'true') continue;
      await b.click().catch(() => {});
      await page.waitForTimeout(200);
      loc = (await found()) || (await inFolds());
      if (loc) {
        extra += COST.group;
        hows.push(`group ${g}`);
        break;
      }
    }
  }
  if (!loc) {
    // Room mode (N474) hides the pieces and their tools: pressing Room again turns it off.
    const room = bar(page).getByRole('button', { name: 'Room', exact: true });
    if ((await visible(room)) && (await room.getAttribute('aria-pressed')) === 'true') {
      await room.click().catch(() => {});
      await page.waitForTimeout(250);
      loc = (await found()) || (await inFolds());
      if (loc) {
        extra += COST.group;
        hows.push('Room off');
        run.problem(
          step,
          'mode',
          'Room mode hid this control; it shows only after pressing Room again',
        );
      }
    }
  }
  if (!loc && (await visible(bar(page)))) {
    // A project closes its open group when it is pressed again (D14): the pieces list and Add a piece come back.
    const open = bar(page)
      .locator('button[aria-pressed="true"]')
      .filter({ hasNotText: /^Room$/ });
    if (await visible(open)) {
      const g = (await open.first().innerText()).trim();
      await open
        .first()
        .click()
        .catch(() => {});
      await page.waitForTimeout(250);
      loc = (await found()) || (await inFolds());
      if (loc) {
        extra += COST.group;
        hows.push(`close group ${g}`);
        run.problem(
          step,
          'mode',
          `hidden while the ${g} group is open; it shows only after pressing ${g} again`,
        );
      }
    }
  }
  if (!loc) {
    const menu = page.locator('details.menu.more').first();
    if (await visible(menu)) {
      if (!(await menu.evaluate((d) => d.open))) await menu.locator('summary').click();
      loc = await found();
      if (loc) {
        extra += COST.hidden;
        hows.push('More menu');
      } else await page.keyboard.press('Escape');
    }
  }
  if (!loc) {
    run.log(step, COST.dead, 'dead end');
    run.problem(step, 'dead end', `not reachable; screenshot ${await run.shot(step)}`);
    return null;
  }
  run.log(step, extra + COST.act, hows.join(', ') || 'on screen');
  if (extra >= COST.hidden) run.problem(step, 'hidden', hows.join(', '));
  return loc;
}

const btn = (name) => (p) => {
  const o = { name, exact: typeof name === 'string' };
  return p
    .getByRole('button', o)
    .or(p.getByRole('radio', o))
    .or(p.getByRole('checkbox', o))
    .or(p.getByRole('switch', o))
    .or(p.getByRole('link', o))
    .filter({ visible: true });
};
const field = (name) => (p) =>
  p
    .getByRole('spinbutton', { name, exact: typeof name === 'string' })
    .or(p.getByRole('textbox', { name, exact: typeof name === 'string' }))
    .filter({ visible: true });
const tab = (name) => (p) => p.getByRole('tab', { name }).filter({ visible: true });
const tree = (n) => (p) => {
  const rows = p.locator('aside.side [role="treeitem"]').filter({ visible: true });
  return typeof n === 'number' ? rows.nth(n) : rows.filter({ hasText: n }).first();
};

/** A yes/no prompt opened by the last click: count it (one act) and accept it, as the flow intends the change. */
async function confirmPrompt(r, step) {
  const d = r.page
    .locator('dialog[open]')
    .filter({ has: r.page.getByRole('button', { name: 'Cancel', exact: true }) });
  if (!(await visible(d))) return;
  const text = (
    (await d
      .first()
      .innerText()
      .catch(() => '')) || ''
  )
    .split('\n')[0]
    .slice(0, 120);
  const yes = d
    .first()
    .getByRole('button')
    .filter({ hasNotText: /^Cancel$/ })
    .last();
  if (!(await visible(yes))) return;
  if (!text.includes('?')) return;
  r.problem(step, 'prompt', `asked "${text}"`);
  r.log(`${step}: answer the prompt`, COST.act, 'prompt');
  await yes.click().catch(() => {});
  await r.page.waitForTimeout(250);
}

// The flow language: each op scores itself through `reach`.
const op = {
  click:
    (name, step = `click ${name}`) =>
    async (r) => {
      const l = await reach(r, step, btn(name));
      if (l) await l.click().catch((e) => r.problem(step, 'error', e.message.split('\n')[0]));
      const isLink = l ? await l.evaluate((e) => e.tagName === 'A').catch(() => false) : false;
      await r.page.waitForTimeout(isLink ? 1200 : 250);
      if (l) await confirmPrompt(r, step);
      return !!l;
    },
  /** Switch the drawer to group `name` (the "What to change" row): free when it is already open. */
  group:
    (name, step = `group ${name}`) =>
    async (r) => {
      const b = bar(r.page).getByRole('button', { name, exact: true });
      if (!(await visible(b))) return op.click(name, step)(r);
      if ((await b.getAttribute('aria-pressed')) === 'true') {
        r.log(step, 0, 'already open');
        return true;
      }
      await b.click();
      await r.page.waitForTimeout(250);
      r.log(step, COST.group, 'group switch');
      return true;
    },
  /** Open the fold whose summary reads `name` (free when it is open). */
  fold:
    (name, step = `open fold ${name}`) =>
    async (r) => {
      const l = await reach(r, step, (p) =>
        p.locator('summary').filter({ hasText: name }).filter({ visible: true }),
      );
      if (!l) return false;
      const open = await l.evaluate((s) => s.parentElement?.open ?? false);
      if (!open) await l.click();
      else {
        r.steps.at(-1).cost -= COST.act;
        r.cost -= COST.act;
        r.steps.at(-1).how += ' (already open)';
      }
      await r.page.waitForTimeout(200);
      return true;
    },
  /** Pick option `index` of the select named `name`. */
  choose:
    (name, index, step = `choose ${name} #${index}`) =>
    async (r) => {
      const l = await reach(r, step, (p) =>
        p
          .getByRole('combobox', { name, exact: typeof name === 'string' })
          .filter({ visible: true }),
      );
      if (!l) return false;
      const values = await l.evaluate((s) => [...s.options].map((o) => o.value));
      await l.selectOption(values[Math.min(index, values.length - 1)]).catch(() => {});
      await r.page.waitForTimeout(250);
      return true;
    },
  type:
    (name, value, step = `type ${name} = ${value}`) =>
    async (r) => {
      const l = await reach(r, step, field(name));
      if (!l) return false;
      await l.fill(String(value)).catch(() => {});
      const inDialog = await l.evaluate((e) => !!e.closest('dialog'));
      await l.press(inDialog ? 'Tab' : 'Enter').catch(() => {});
      await r.page.waitForTimeout(250);
      const now = await l.inputValue().catch(() => '');
      if (now.replace(/\D/g, '') !== String(value).replace(/\D/g, ''))
        r.problem(step, 'value', `field reads "${now}" after typing ${value}`);
      return true;
    },
  /** Select the n-th row of the drawer's Structure tree (0 the whole piece, 1 its interior, 2… the parts). */
  select:
    (n, step = `select tree row ${n}`) =>
    async (r) => {
      let l = await reach(r, step, tree(n));
      if (!l && (typeof n !== 'number' || n > 1)) {
        // The row may sit under a collapsed node: undo the dead end, open the nodes (one act each) and try again.
        r.steps.pop();
        r.problems.pop();
        r.cost -= COST.dead;
        const closed = r.page
          .locator('aside.side [role="treeitem"][aria-expanded="false"]')
          .filter({ visible: true });
        for (let k = 0; k < 6 && (await closed.count()); k++) {
          await closed
            .first()
            .click({ position: { x: 8, y: 8 } })
            .catch(() => {});
          await closed
            .first()
            .press('ArrowRight')
            .catch(() => {});
          await r.page.waitForTimeout(150);
          r.log('expand a tree row', COST.act, 'tree');
        }
        if (r.steps.at(-1)?.step === 'expand a tree row')
          r.problem(step, 'hidden', 'the part is under a collapsed tree row');
        l = await reach(r, step, tree(n));
      }
      if (l) await l.click().catch(() => {});
      await r.page.waitForTimeout(250);
      return !!l;
    },
  results:
    (name, step = `results ${name}`) =>
    async (r) => {
      let l = await reach(r, step, tab(name));
      if (!l) {
        // A phone also has the Cut list place in the bottom nav: count it as a group switch.
        r.steps.pop();
        r.problems.pop();
        r.cost -= COST.dead;
        await goBuild(r.page).catch(() => {});
        await r.page.waitForTimeout(300);
        l = await reach(r, step, tab(name));
        if (l) r.steps.at(-1).cost += COST.group;
        if (l) r.cost += COST.group;
      }
      if (l) await l.click().catch(() => {});
      await r.page.waitForTimeout(300);
      return !!l;
    },
  /** Click a dialog's way forward until it closes or `done` shows (a wizard). */
  through:
    (names, step = 'wizard steps') =>
    async (r) => {
      for (let i = 0; i < 8; i++) {
        if (!(await r.page.locator('dialog[open]').count())) return true;
        let hit = null;
        for (const n of names) {
          const l = r.page
            .locator('dialog[open]')
            .getByRole('button', { name: n })
            .filter({ visible: true });
          if (await visible(l)) {
            hit = l.first();
            break;
          }
        }
        if (!hit) {
          r.log(step, COST.dead, 'dead end');
          r.problem(step, 'dead end', `no way forward; screenshot ${await r.shot('through')}`);
          return false;
        }
        r.log(`${step}: ${(await hit.innerText()).split('\n')[0]}`, COST.act, 'on screen');
        await hit.click().catch(() => {});
        await r.page.waitForTimeout(400);
      }
      return true;
    },
  /** Start a single piece from the New dialog's catalog item `rx`. */
  piece: (rx) => async (r) => {
    await r.page.goto(url);
    await r.page.waitForTimeout(300);
    const ok = await op.click('New single piece', 'start: New single piece')(r);
    if (!ok) return false;
    const l = await reach(r, `pick ${rx}`, (p) =>
      p.locator('dialog[open]').getByRole('button', { name: rx }).filter({ visible: true }),
    );
    if (!l) return false;
    await l.click();
    await r.page
      .locator('main.work')
      .waitFor({ state: 'visible', timeout: 8000 })
      .catch(() => {});
    await skipHints(r.page).catch(() => {});
    await r.page.waitForTimeout(400);
    return true;
  },
  /** Start from a New dialog entry (Project, Fill a wall, Fill the room, Room preset, step by step). */
  start: (rx) => async (r) => {
    await r.page.goto(url);
    await r.page.waitForTimeout(300);
    if (!(await op.click('New single piece', 'start: New single piece')(r))) return false;
    const l = await reach(r, `start: ${rx}`, (p) =>
      p.locator('dialog[open]').getByRole('button', { name: rx }).filter({ visible: true }),
    );
    if (!l) return false;
    await l.click();
    await r.page.waitForTimeout(700);
    await skipHints(r.page).catch(() => {});
    return true;
  },
  /** In a dialog: pick the first item whose name matches `rx`. */
  pick:
    (rx, step = `pick ${rx}`) =>
    async (r) => {
      const l = await reach(r, step, (p) =>
        p.locator('dialog[open]').getByRole('button', { name: rx }).filter({ visible: true }),
      );
      if (l) await l.click().catch(() => {});
      await r.page.waitForTimeout(700);
      await skipHints(r.page).catch(() => {});
      // With a room, a new piece waits to be placed ("Tap the plan to place …"): everything else waits for it.
      const place = r.page.getByText(/^Tap the plan to place/).filter({ visible: true });
      if (await visible(place)) {
        r.problem(
          step,
          'mode',
          'the new piece waits for a tap on the plan before anything else can be done',
        );
        const right = btn('Place to the right')(r.page);
        if (await visible(right)) {
          await right.first().click();
          r.log(`${step}: place it`, COST.act, 'placement banner');
        }
        await r.page.waitForTimeout(400);
      }
      return !!l;
    },
  search:
    (text, step = `search ${text}`) =>
    async (r) => {
      const l = await reach(r, step, (p) =>
        p
          .locator('dialog[open]')
          .getByRole('searchbox')
          .or(p.locator('dialog[open]').getByRole('textbox', { name: /Search/ }))
          .filter({ visible: true }),
      );
      if (l) await l.fill(text);
      await r.page.waitForTimeout(400);
      return !!l;
    },
  file:
    (labelRx, path, step = `upload ${labelRx}`) =>
    async (r) => {
      if (!path || !existsSync(path)) {
        r.problem(step, 'not run', 'no file to upload');
        return false;
      }
      const l = await reach(r, step, btn(labelRx));
      if (!l) return false;
      const [chooser] = await Promise.all([
        r.page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null),
        l.click(),
      ]);
      if (chooser) await chooser.setFiles(path);
      else r.problem(step, 'error', 'no file chooser opened');
      await r.page.waitForTimeout(1500);
      return !!chooser;
    },
  /** Leave a project piece for the pieces list: All pieces when it shows, else (a dead end) Esc as the only way. */
  back:
    (step = 'back to the pieces list') =>
    async (r) => {
      const all = btn(/^All pieces/);
      if (await visible(all(r.page))) return op.click(/^All pieces/, step)(r);
      if (await visible(r.page.locator('ul.pieces'))) {
        r.log(step, 0, 'list already shown');
        return true;
      }
      for (let k = 0; k < 4 && !(await visible(all(r.page))); k++) {
        await r.page.keyboard.press('Escape');
        await r.page.waitForTimeout(250);
      }
      r.log(step, COST.dead, 'no button: Esc only');
      r.problem(
        step,
        'dead end',
        'no visible way out of the project piece; only Esc (keyboard) goes up a level',
      );
      if (await visible(all(r.page))) await all(r.page).first().click();
      await r.page.waitForTimeout(250);
      return true;
    },
  /** Select project piece `i` from the pieces list. */
  pieceAt:
    (i, step = `select piece ${i}`) =>
    async (r) => {
      const l = await reach(r, step, (p) =>
        p.locator('ul.pieces > li').filter({ visible: true }).nth(i).getByRole('button').first(),
      );
      if (l) await l.click().catch(() => {});
      await r.page.waitForTimeout(300);
      return !!l;
    },
  key: (k) => async (r) => {
    await r.page.keyboard.press(k);
    await r.page.waitForTimeout(250);
    return true;
  },
  reload: () => async (r) => {
    await r.page.reload();
    await r.page.waitForTimeout(1500);
    await skipHints(r.page).catch(() => {});
    r.log('reopen the app', COST.act, 'reload');
    return true;
  },
  note: (text) => async (r) => {
    r.problem('observation', 'note', text);
    return true;
  },
};
const {
  click,
  type,
  select,
  results,
  through,
  piece,
  start,
  pick,
  search,
  file,
  key,
  reload,
  group,
  fold,
  choose,
  back,
  pieceAt,
} = op;
const allPieces = back();
const next = [
  /^Next$/,
  /^Show suggestions$/,
  /^Use /,
  /^Create/,
  /^Add (these|all|the)/,
  /^Make/,
  /^Place/,
  /^Done$/,
  /^Finish/,
];

// ---- the 30 flows (docs/research/2026-12-08-flow-components.md, section 6) -------------------------------------

const FLOWS = {
  1: [
    'Size first, then split',
    [
      piece(/^Bookcase \(with back\)/),
      group('Sizing'),
      type('Width', 1200),
      type('Height', 2000),
      type('Depth', 400),
      select(1),
      group('Divide'),
      click('Side by side'),
      click('More parts'),
      select(2),
      group('Divide'),
      click('Stacked'),
      click('More parts'),
      select(3),
      group('Contents'),
      click('Drawers'),
      select(1),
      group('Fronts'),
      click('Pair'),
      results(/^Parts/),
      results(/^Sheets/),
    ],
  ],
  2: [
    'Split first, size last',
    [
      piece(/Bin cabinet/),
      select(1),
      group('Divide'),
      click('Side by side'),
      click('More parts'),
      select(2),
      group('Contents'),
      click('Shelves'),
      select(3),
      group('Contents'),
      click('Drawers'),
      select(0),
      group('Sizing'),
      type('Width', 900),
      type('Height', 800),
      results(/^Parts/),
    ],
  ],
  3: [
    'Fronts before insides',
    [
      piece(/Bin cabinet/),
      group('Sizing'),
      type('Width', 800),
      select(1),
      group('Fronts'),
      click('Pair'),
      group('Divide'),
      click('Stacked'),
      click('More parts'),
      select(2),
      group('Contents'),
      click('Shelves'),
      results(/^Parts/),
    ],
  ],
  4: [
    'Material-driven',
    [
      piece(/Chest of drawers: 4 drawers/),
      group('Material'),
      click('Carcass'),
      fold('Board'),
      choose(/Board/, 1),
      click('Apply material'),
      group('Sizing'),
      type('Width', 900),
      results(/^Sheets/),
      group('Material'),
      click('Fronts'),
      fold('Board'),
      choose(/Board/, 2),
      click('Apply material'),
      results(/^Sheets/),
    ],
  ],
  5: [
    'Construction-driven',
    [
      piece(/Sideboard: 3 doors/),
      group('Construction'),
      click('Inset'),
      click('Two rails'),
      fold('Fasteners'),
      type('Carcass joint: how many per joint', 4),
      group('Sizing'),
      type('Width', 1500),
      results(/^Hardware/),
    ],
  ],
  6: [
    'Catalog and adapt',
    [
      piece(/^Wardrobe: 2 doors, hanging/),
      group('Sizing'),
      type('Width', 1000),
      select(/Hanging/),
      group('Contents'),
      click('Drawers'),
      select(1),
      group('Fronts'),
      click('Sliding'),
      results(/^Parts/),
    ],
  ],
  7: [
    'Wizard and fine-tune',
    [
      start(/^New piece, step by step/),
      click(/^Cabinet \(closed box\)/),
      through([/^Create piece$/, ...next]),
      group('Sizing'),
      type('Width', 700),
      select(1),
      group('Divide'),
      click('Stacked'),
      results(/^Parts/),
    ],
  ],
  8: [
    'Cut list check loop',
    [
      piece(/Sideboard: 3 doors/),
      results(/^Sheets/),
      group('Sizing'),
      type('Width', 1700),
      results(/^Sheets/),
      group('Sizing'),
      type('Width', 1600),
      results(/^Sheets/),
      group('Sizing'),
      type('Depth', 420),
      results(/^Sheets/),
    ],
  ],
  9: [
    'Inside-out from one space',
    [
      piece(/Bin cabinet/),
      select(1),
      group('Contents'),
      click('Drawers'),
      group('Divide'),
      click('Side by side'),
      click('More parts'),
      select(0),
      group('Sizing'),
      type('Width', 1000),
      results(/^Parts/),
    ],
  ],
  10: [
    'Panel or frame only',
    [
      piece(/Panel|Shelf board|Frame/),
      group('Sizing'),
      type('Width', 600),
      group('Material'),
      results(/^Parts/),
    ],
  ],
  11: [
    'Room, then fill',
    [
      start(/^Fill the room/),
      type('Width', 4000),
      type('Depth', 3500),
      click('Add outlet'),
      through(next, 'fill the room'),
      pieceAt(0),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      group('Sizing'),
      type('Width', 900),
      results(/^Parts/),
    ],
  ],
  12: [
    'Room, piece, room, piece',
    [
      start(/^Project with several pieces/),
      group('Room'),
      click('Add the room'),
      type('Room width', 3600),
      click('Add a piece'),
      pick(/Wall cabinet: 2 doors/),
      group('Sizing'),
      type('Width', 1000),
      allPieces,
      group('Room'),
      type('Room width', 3000),
      group('Room'),
      pieceAt(0),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      select(1),
      group('Divide'),
      click('Side by side'),
      click('More parts'),
      results(/^Parts/),
    ],
  ],
  13: [
    'Imported room',
    [
      start(/^Project with several pieces/),
      group('Room'),
      file('Import room from 3D model', glb),
      through(next, 'import the room'),
      click('Add a piece'),
      pick(/Base cabinet, doors: 1 door/),
      group('Position'),
      type('From left', 500),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      group('Sizing'),
      type('Width', 700),
      results(/^Parts/),
    ],
  ],
  14: [
    'TV wall',
    [
      start(/^Room preset/),
      search('TV'),
      pick(/TV/),
      group('Sizing'),
      type('Width', 1800),
      select(1),
      group('Fronts'),
      click('Door'),
      click('Knob'),
      results(/^Parts/),
    ],
  ],
  15: [
    'Around an outlet',
    [
      start(/^Project with several pieces/),
      group('Room'),
      click('Add the room'),
      click('Add outlet'),
      through(next, 'outlet'),
      click('Add a piece'),
      pick(/Base cabinet, doors: 2 doors/),
      group('Position'),
      type('From left', 300),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      select(1),
      group('Divide'),
      click('Stacked'),
      results(/^Parts/),
    ],
  ],
  16: [
    'Wall picture as a guide',
    [
      start(/^Project with several pieces/),
      group('Room'),
      click('Add the room'),
      choose('Wall 1 background', 0),
      click('Add a piece'),
      pick(/Sideboard: 3 doors/),
      group('Position'),
      type('From left', 200),
      group('Sizing'),
      type('Width', 1400),
      results(/^Parts/),
    ],
  ],
  17: [
    'Kitchen run',
    [
      start(/^Project with several pieces/),
      click('Add a piece'),
      pick(/Base cabinet, doors: 1 door/),
      click('Add a piece'),
      pick(/Base cabinet, drawers: 3 drawers/),
      click('Add a piece'),
      pick(/Sink base: 2 doors/),
      group('Construction'),
      click('Suggest run parts'),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      select(1),
      group('Contents'),
      click('Shelves'),
      results(/^Parts/),
    ],
  ],
  18: [
    'Corner first',
    [
      start(/^Project with several pieces/),
      group('Room'),
      click('Add the room'),
      click('Add a piece'),
      pick(/L corner: Base L/),
      group('Position'),
      type('From left', 0),
      click('Add a piece'),
      pick(/Base cabinet, doors: 1 door/),
      group('Sizing'),
      type('Width', 500),
      results(/^Parts/),
    ],
  ],
  19: [
    'One piece, then copies',
    [
      start(/^Project with several pieces/),
      click('Add a piece'),
      pick(/Base cabinet, doors: 1 door/),
      group('Sizing'),
      type('Width', 500),
      group('Contents'),
      click(/^Edit this piece$|^Edit (?!wall|history)/, 'click Edit this piece'),
      select(1),
      group('Contents'),
      click('Drawers'),
      allPieces,
      pieceAt(0),
      group('Piece'),
      click(/^Duplicate/, 'click Duplicate'),
      group('Position'),
      type('From left', 600),
      results(/^Parts/),
    ],
  ],
  20: [
    'Batch edit',
    [
      start(/^Room preset/),
      pick(/^Kitchen and desk/),
      click('Select'),
      pieceAt(0),
      pieceAt(1),
      pieceAt(2),
      group('Material'),
      click('Whole project'),
      fold('Board'),
      choose(/Board/, 1),
      click('Apply material'),
      results(/^Sheets/),
    ],
  ],
  21: [
    'Group and resize',
    [
      start(/^Room preset/),
      pick(/^Bedroom: bed/),
      click('Select'),
      pieceAt(0),
      pieceAt(1),
      click('Group'),
      group('Sizing'),
      type('Height', 900),
      results(/^Parts/),
    ],
  ],
  22: [
    'Replace a piece',
    [
      start(/^Room preset/),
      pick(/^Home office/),
      pieceAt(1),
      click('More actions'),
      click(/^Replace/),
      pick(/Chest of drawers: 4 drawers/),
      group('Sizing'),
      type('Width', 500),
      results(/^Parts/),
    ],
  ],
  23: [
    'Remove and rebalance',
    [
      start(/^Room preset/),
      pick(/^Kitchen and desk/),
      pieceAt(0),
      click('More actions'),
      click('Remove from project'),
      allPieces,
      pieceAt(0),
      group('Sizing'),
      type('Width', 1000),
      results(/^Parts/),
    ],
  ],
  24: [
    'Template project',
    [
      start(/^Room preset/),
      pick(/^Home office/),
      allPieces,
      group('Construction'),
      click('Save as project template'),
      through(next.concat([/^Save/]), 'save the template'),
      start(/^Project with several pieces/),
      click('Add a piece'),
      pick(/Home office/),
      group('Room'),
      type('Room width', 3200),
      results(/^Parts/),
    ],
  ],
  25: [
    'Change of mind on width',
    [
      piece(/Sideboard: Doors · drawers · doors/),
      results(/^Parts/),
      group('Sizing'),
      type('Width', 1400),
      select(2),
      group('Sizing'),
      type('Width', 450),
      results(/^Parts/),
    ],
  ],
  26: [
    'Undo exploration',
    [
      piece(/Bin cabinet/),
      select(1),
      group('Divide'),
      click('Side by side'),
      click('More parts'),
      click('Undo'),
      click('Undo'),
      group('Divide'),
      click('Stacked'),
      click('More parts'),
      results(/^Parts/),
    ],
  ],
  27: [
    'Shared design',
    [
      piece(/Chest of drawers: 4 drawers/),
      click(/^Copy code/),
      key('Escape'),
      click('Projects'),
      click('Open from code'),
      key('Escape'),
      click('Editor'),
      group('Sizing'),
      type('Width', 700),
      results(/^Parts/),
    ],
  ],
  28: [
    'Reuse my own piece',
    [
      piece(/Bin cabinet/),
      select(1),
      group('Contents'),
      click('Shelves'),
      click(/^Catalog/),
      click(/Catalog actions/),
      click('Save this piece as a template'),
      through([/^Save$/], 'save to catalog'),
      start(/^Project with several pieces/),
      click('Add a piece'),
      search('Bin'),
      pick(/Bin/),
      group('Sizing'),
      type('Width', 500),
      results(/^Parts/),
    ],
  ],
  29: [
    'Resume tomorrow',
    [
      piece(/Sideboard: 3 doors/),
      group('Sizing'),
      type('Width', 1500),
      reload(),
      group('Sizing'),
      type('Width', 1550),
      results(/^Parts/),
    ],
  ],
  30: [
    'Shopping last',
    [
      piece(/Sideboard: 3 doors/),
      results(/^Hardware/),
      select(2),
      group('Fronts'),
      click('Knob'),
      results(/^Shopping/),
      click(/^Print/),
    ],
  ],
};

// ---- run --------------------------------------------------------------------------------------------------------

const browser = await launchBrowser({ appDefault: true });
const all = [];
for (const width of widths) {
  for (const [id, [title, ops]] of Object.entries(FLOWS)) {
    if (only && !only.includes(Number(id))) continue;
    const ctx = await browser.newContext(
      width < 761
        ? { viewport: { width, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width, height: 900 } },
    );
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('fb:canvas-coach', 'done');
      } catch {
        /* ignore */
      }
    });
    ctx.setDefaultTimeout(4000);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const run = new Run(page, width, Number(id));
    let stopped = null;
    for (const [i, f] of ops.entries()) {
      try {
        const ok = await f(run);
        if (!ok && i === 0) {
          stopped = 'start failed';
          break;
        }
      } catch (e) {
        run.problem(`op ${i}`, 'error', e.message.split('\n')[0]);
      }
    }
    if (errors.length) run.problem('page', 'page error', errors.join(' / ').slice(0, 300));
    await run.shot('end');
    all.push({
      id: Number(id),
      title,
      width,
      cost: run.cost,
      steps: run.steps,
      problems: run.problems,
      stopped,
    });
    writeFileSync(`${out}/flow-cost.json`, JSON.stringify({ cost: COST, runs: all }, null, 1));
    console.log(
      `${id} ${width} ${title}: ${run.cost} pts, ${run.problems.filter((p) => p.kind === 'dead end').length} dead ends`,
    );
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${out}/flow-cost.json`, JSON.stringify({ cost: COST, runs: all }, null, 1));
console.log(`\nwrote ${out}/flow-cost.json`);
