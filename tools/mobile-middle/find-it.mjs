// Find-it acceptance for the phone editor middle ground (ADR-295, backlog N385), run against a production build:
//   pnpm build && pnpm preview &  node tools/mobile-middle/find-it.mjs [url] [out dir] [--json report.json]
// Since ADR-312 the phone editor is one sheet: its peek row (the edit bar's place), the handle, the one scrolling panel
// with its folds and the Results fold. ADR-312 removed the edit bar, Find an action, the jump index and the flat groups
// (ADR-295 decisions 1, 3, 4 and 6), so their checks are gone; each place says so.
// Starts every context from the bare app at 390×844 and 844×390 (plus the peek row at 320×640 and a project's room
// drawings at 844×390, G-604), finds the sheet's peek row, the one scrolling panel, Results, Settings and Material by
// role and visible text, counts the taps to every control, and compares the quick-count card box with its host in 3D. Writes `<out dir>/mobile-middle-taps.json` and screenshots
// `<out dir>/mm-<w>x<h>-<step>.png`. Exit 1 when any check fails; a failing step is a FAIL, never a crash.
// Sideways-scroll checks compare with the layout viewport (`document.documentElement.clientWidth`): under mobile
// emulation `innerWidth` grows with a page wider than the screen, so a check against it always passed (G-610).
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser, makeChecker, outDir, previewUrl } from '../lib/harness.mjs';
import { sheetStop } from '../lib/steps.mjs';

const url = previewUrl();
const out = outDir();
const jsonAt = process.argv.indexOf('--json');
const jsonPath = jsonAt > -1 ? process.argv[jsonAt + 1] : undefined;
mkdirSync(out, { recursive: true });
const results = [];
const { check } = makeChecker(results);
const TIMEOUT = 10_000;
const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const SECTIONS = [
  'Structure',
  'Divide this space',
  'Contents',
  'Doors and handles',
  'Layouts',
  'Construction',
  'Drawers and runners',
  'Boards, sheets and saw cut',
  'Fasteners',
  'Checks',
  'Hardware',
];
const taps = []; // one row per control: { state, surface, label, tag, taps }
const reached = new Map(); // section -> states where a block with that title was found

const browser = await launchBrowser({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const tag = (vp) => `${vp.width}x${vp.height}`;
const msg = (e) => String(e?.message ?? e).split('\n')[0];
// A failing step is a FAIL line, not a crash.
const step = async (w, name, fn) => {
  try {
    await fn();
  } catch (e) {
    check(w, `${name} (script error)`, false, msg(e));
  }
};
const tap = async (loc) => {
  try {
    await loc.tap({ timeout: TIMEOUT });
  } catch {
    await loc.click({ timeout: TIMEOUT });
  }
};

// A fresh context and page from the bare app: New single piece › Chest of drawers › skip the hints.
const freshPage = async (vp) => {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'New single piece' }).click();
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: /Chest of drawers/ })
    .first()
    .click();
  await page.locator('main.work').waitFor({ state: 'visible' });
  const hints = page.getByRole('dialog', { name: 'Getting started' });
  try {
    await hints.waitFor({ state: 'visible', timeout: 1500 });
    await hints.getByRole('button', { name: 'Skip' }).click();
  } catch {
    /* no hints */
  }
  await page.waitForTimeout(200);
  return { ctx, page };
};
// The first tap selects the piece, the second the space inside it (ADR-083).
const selectPiece = async (page) => {
  await page.locator('.el-space').first().click({ force: true });
  await page.waitForTimeout(300);
};
const selectSpace = async (page) => {
  await selectPiece(page);
  await page.locator('.el-space').first().click({ force: true });
  await page.waitForTimeout(300);
};
const select = (page, state) => (state === 'space' ? selectSpace(page) : selectPiece(page));

// The sheet's peek row (ADR-312, the edit bar's place): the handle, the summary button that opens and closes the sheet,
// and the Checks chip.
const bar = (page) => page.locator('aside.side .sheet-peek-row');
const editBtn = (page) => page.locator('aside.side .sheet-peek');
const panel = (page) => page.getByRole('complementary', { name: 'Compose' });
/** The sheet is open (its handle reads Half or Full screen). */
const sheetOpen = async (page) => ((await sheetStop(page)) ?? 'Collapsed') !== 'Collapsed';
const visible = async (loc) =>
  loc
    .first()
    .isVisible()
    .catch(() => false);
// Open the sheet from its peek row (one tap), unless a tap on the drawing already opened it.
const openEdit = async (page) => {
  if ((await editBtn(page).getAttribute('aria-expanded')) !== 'true') await tap(editBtn(page));
  await panel(page).waitFor({ state: 'visible' });
  await page.waitForTimeout(250);
};
const shot = (page, vp, name) =>
  page.screenshot({ path: `${out}/mm-${tag(vp)}-${name}.png` }).catch(() => {});

// Every control in `root` that is shown (it has a box; a closed <details> has none), outside the head and edit bar,
// with its accessible label: aria-label, aria-labelledby, label[for], wrapping label, text, placeholder, title.
const listControls = (page, rootSel) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return null;
    const text = (e) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const labelOf = (e) => {
      const al = e.getAttribute('aria-label');
      if (al) return al.trim();
      const by = e.getAttribute('aria-labelledby');
      if (by) {
        const t = by
          .split(/\s+/)
          .map((id) => text(document.getElementById(id)))
          .join(' ')
          .trim();
        if (t) return t;
      }
      if (e.id) {
        const l = document.querySelector(`label[for="${CSS.escape(e.id)}"]`);
        if (l && text(l)) return text(l);
      }
      const w = e.closest('label');
      if (w && text(w)) return text(w);
      return (
        (e.tagName === 'SELECT' ? '' : text(e)) ||
        e.getAttribute('placeholder') ||
        e.getAttribute('title') ||
        '(unlabelled)'
      );
    };
    const skip = '.sheet-peek-row, header';
    return [...root.querySelectorAll('input, select, textarea, button')]
      .filter((e) => e.type !== 'hidden' && !e.closest(skip))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
      })
      .map((e) => ({ label: labelOf(e), tag: e.tagName.toLowerCase() }));
  }, rootSel);

// Section titles shown in `rootSel`: aria-label groups, .group-title, .card-title, headings, and the Results buttons
// (Hardware is a button in the Results block).
const collectTitles = (page, rootSel) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return [];
    const t = (e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim();
    const out = [];
    for (const e of root.querySelectorAll(
      'section[aria-label], div[aria-label], fieldset[aria-label]',
    ))
      out.push(e.getAttribute('aria-label'));
    for (const e of root.querySelectorAll('.group-title, .card-title, h1,h2,h3,h4,h5,h6,summary'))
      out.push(t(e));
    for (const b of root.querySelectorAll('[data-lens-key="Results"] button')) out.push(t(b));
    return out;
  }, rootSel);
const markReached = (where, titles) => {
  for (const sec of SECTIONS)
    if (titles.some((x) => x.trim().toLowerCase() === sec.toLowerCase()))
      reached.set(sec, [...new Set([...(reached.get(sec) ?? []), where])]);
};

const record = (w, state, surface, n, list) => {
  const seen = new Set();
  for (const c of list ?? []) {
    const key = `${c.tag}|${c.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    taps.push({ state, surface, label: c.label, tag: c.tag, taps: n });
  }
  check(
    w,
    `${state}: ${surface} lists controls in ${n} tap(s)`,
    (list?.length ?? 0) > 0,
    `${seen.size} controls`,
  );
};

// ---- the three surfaces of one state, each from a fresh bare app --------------------------------------------------
const editSurface = async (vp, state) => {
  const w = tag(vp);
  const { ctx, page } = await freshPage(vp);
  try {
    await select(page, state);
    await openEdit(page);
    const first = (await listControls(page, 'aside[aria-label="Compose"]')) ?? [];
    record(w, state, 'Edit panel', 1, first);
    // ADR-312 brought the folds back (ADR-295's flat groups are gone), so there is no "no <details>" check: a closed
    // fold is one more tap, and its controls count 2 taps.
    const closed = panel(page).locator('details:not([open]) > summary');
    for (let i = 0, n = await closed.count(); i < n; i++) await tap(closed.first());
    await page.waitForTimeout(200);
    const seen = new Set(first.map((c) => `${c.tag}|${c.label}`));
    const more = ((await listControls(page, 'aside[aria-label="Compose"]')) ?? []).filter(
      (c) => !seen.has(`${c.tag}|${c.label}`),
    );
    if (more.length) record(w, state, 'Edit panel fold', 2, more);
    // Each titled block shows after a scroll.
    const blocks = panel(page).locator('[data-lens-key]');
    const n = await blocks.count();
    let bad = [];
    const titles = [];
    for (let i = 0; i < n; i++) {
      const b = blocks.nth(i);
      await b.scrollIntoViewIfNeeded();
      const info = await b.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const h = el.querySelector('h1,h2,h3,h4,h5,h6,summary,[class*="title"]');
        const body = [...el.children].some((c) => c !== h && c.getBoundingClientRect().height > 0);
        return {
          key: el.getAttribute('data-lens-key'),
          title: (h?.textContent ?? el.getAttribute('data-lens-key') ?? '').trim(),
          h: r.height,
          body,
        };
      });
      titles.push(info.title);
      if (!(await b.isVisible()) || info.h <= 0 || !info.body) bad.push(info.key);
    }
    check(
      w,
      `${state}: ${n} titled blocks, each visible with content after scrolling`,
      n > 0 && bad.length === 0,
      bad.join(', '),
    );
    markReached(`${state} panel`, [
      ...titles,
      ...(await collectTitles(page, 'aside[aria-label="Compose"]')),
    ]);
    // ADR-312 removed the jump index (Jump to section): no check of its options.
    // Scrolling alone reaches Hardware.
    if (state === 'space') await hardwareByScroll(page, w);
  } catch (e) {
    check(w, `${state}: Edit panel (script error)`, false, msg(e));
  }
  await ctx.close();
};

const hardwareByScroll = async (page, w) => {
  const found = await page.evaluate(async () => {
    const aside = document.querySelector('aside[aria-label="Compose"]');
    const scrollers = [aside, ...aside.querySelectorAll('*')].filter((e) => {
      const o = getComputedStyle(e).overflowY;
      return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1;
    });
    const sc = scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] ?? aside;
    const inView = () => {
      const pr = sc.getBoundingClientRect();
      return [...aside.querySelectorAll('button')].some((b) => {
        if (b.textContent.trim() !== 'Hardware') return false;
        const r = b.getBoundingClientRect();
        return (
          r.height > 0 &&
          r.top >= Math.max(0, pr.top) - 1 &&
          r.bottom <= Math.min(innerHeight, pr.bottom) + 1
        );
      });
    };
    sc.scrollTop = 0;
    let steps = 0;
    while (steps < 200) {
      await new Promise((r) => setTimeout(r, 40));
      if (inView()) return { ok: true, steps, h: sc.scrollHeight };
      const before = sc.scrollTop;
      sc.scrollTop += Math.max(60, Math.floor(sc.clientHeight * 0.6));
      steps++;
      if (sc.scrollTop === before) break;
    }
    await new Promise((r) => setTimeout(r, 40));
    return { ok: inView(), steps, h: sc.scrollHeight };
  });
  check(
    w,
    'a Hardware button is found by scrolling the panel only',
    found.ok,
    `${found.steps} steps, ${found.h} px tall`,
  );
};

const sheetSurface = async (vp, state, button) => {
  const w = tag(vp);
  const { ctx, page } = await freshPage(vp);
  try {
    await select(page, state);
    await tap(page.getByRole('button', { name: button, exact: true }).first());
    await page.waitForTimeout(500);
    const root = await page.evaluate(() => {
      const vis = (e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const cand = [
        ...document.querySelectorAll(
          'dialog[open], [role="dialog"], aside:not([aria-label="Compose"])',
        ),
      ].filter(vis);
      const slot = document.querySelector('#sheet-slot');
      const el = slot && vis(slot) && slot.children.length ? slot : cand[cand.length - 1];
      if (!el) return null;
      el.setAttribute('data-mm-root', '1');
      return '[data-mm-root="1"]';
    });
    check(w, `${state}: ${button} opens into a sheet`, !!root);
    // ADR-312 brought the folds back (ADR-295's flat groups are gone): no "no <details> in main.work" check.
    markReached(`${state} ${button}`, root ? await collectTitles(page, root) : []);
    record(w, state, button, 1, await listControls(page, root ?? 'main.work'));
  } catch (e) {
    check(w, `${state}: ${button} (script error)`, false, msg(e));
  }
  await ctx.close();
};

const resultsSurface = async (vp, state) => {
  const w = tag(vp);
  const { ctx, page } = await freshPage(vp);
  try {
    await select(page, state);
    await openEdit(page);
    const res = panel(page).locator('[data-lens-key]', { hasText: 'Results' }).first();
    const group = (await res.count()) ? res : panel(page);
    const names = ['Parts', 'Sheets', 'Hardware', 'Assembly', 'Shopping'];
    const missing = [];
    for (const n of names)
      if (!(await group.getByRole('button', { name: n, exact: true }).count())) missing.push(n);
    check(
      w,
      `${state}: Results has Parts, Sheets, Hardware, Assembly, Shopping`,
      missing.length === 0,
      missing.join(', '),
    );
    const hw = group.getByRole('button', { name: 'Hardware', exact: true }).first();
    await hw.scrollIntoViewIfNeeded();
    await tap(hw);
    await page.waitForTimeout(500);
    const out2 = page.locator('.output').first();
    await out2.waitFor({ state: 'visible' });
    const text = ((await out2.innerText()) ?? '').toLowerCase();
    const selected = await page
      .getByRole('tab', { name: 'Hardware' })
      .first()
      .getAttribute('aria-selected')
      .catch(() => null);
    check(
      w,
      `${state}: Hardware (tap 2) shows the hardware output`,
      selected === 'true' || text.includes('hardware'),
    );
    if (state === 'space') await shot(page, vp, 'hardware');
    await page.evaluate(() => document.querySelector('.output')?.setAttribute('data-mm-root', '1'));
    record(w, state, 'Results output', 2, await listControls(page, '[data-mm-root="1"]'));
  } catch (e) {
    check(w, `${state}: Results (script error)`, false, msg(e));
  }
  await ctx.close();
};

// ---- 3D: the quick-count card fits its host -----------------------------------------------------------------------
const counters = async (vp) => {
  const w = tag(vp);
  const { ctx, page } = await freshPage(vp);
  try {
    await selectSpace(page);
    await page.getByRole('radio', { name: '3D', exact: true }).click();
    await page.waitForTimeout(2500);
    const fold = page.getByRole('button', { name: 'Quick counts', exact: true });
    if ((await fold.count()) && (await fold.first().getAttribute('aria-expanded')) === 'false') {
      await tap(fold.first());
      await page.waitForTimeout(300);
    }
    const card = page.getByRole('group', { name: 'Quick counts' }).first();
    await card.waitFor({ state: 'visible' });
    const r = await card.evaluate((el) => {
      const b = (e) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom };
      };
      const cb = b(el);
      const dock = el.closest('#count-dock');
      let host = dock;
      let hostName = '#count-dock';
      if (!host) {
        const cv = document.querySelector('canvas');
        let p = cv?.parentElement ?? null;
        hostName = '3D pane';
        while (p) {
          const r = p.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && p.contains(el)) break;
          p = p.parentElement;
        }
        host = p ?? cv?.parentElement ?? null;
        if (!p) hostName = 'canvas parent';
      }
      const hb = host ? b(host) : null;
      const kids = [...el.querySelectorAll('button, output')]
        .map((e) => ({
          n: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24),
          t: e.tagName,
          ...b(e),
        }))
        .filter((k) => k.w > 0 && k.h > 0);
      return { cb, hb, hostName, kids, vw: document.documentElement.clientWidth, vh: innerHeight };
    });
    const e = 0.5;
    const inside = (c, o) => c.x >= o.x - e && c.y >= o.y - e && c.r <= o.r + e && c.b <= o.b + e;
    const viewport = { x: 0, y: 0, r: r.vw, b: r.vh };
    const fmt = (o) =>
      o ? `[${o.x.toFixed(1)},${o.y.toFixed(1)} ${o.w.toFixed(1)}x${o.h.toFixed(1)}]` : 'none';
    check(
      w,
      '3D: quick-count card box is inside the viewport',
      inside(r.cb, viewport),
      `card ${fmt(r.cb)} viewport ${r.vw}x${r.vh}`,
    );
    const outsideKids = r.kids.filter((k) => !inside(k, r.cb));
    check(
      w,
      '3D: every card button and output is inside the card box',
      outsideKids.length === 0,
      outsideKids.map((k) => `${k.n} ${fmt(k)}`).join('; ') + ` card ${fmt(r.cb)}`,
    );
    check(
      w,
      `3D: card box is inside its host (${r.hostName})`,
      !!r.hb && inside(r.cb, r.hb),
      `card ${fmt(r.cb)} host ${fmt(r.hb)}`,
    );
    const btns = r.kids.filter((k) => k.t === 'BUTTON');
    const overlaps = [];
    for (let i = 0; i < btns.length; i++)
      for (let j = i + 1; j < btns.length; j++) {
        const a = btns[i];
        const c = btns[j];
        if (
          Math.min(a.r, c.r) - Math.max(a.x, c.x) > e &&
          Math.min(a.b, c.b) - Math.max(a.y, c.y) > e
        )
          overlaps.push(`${a.n} ${fmt(a)} x ${c.n} ${fmt(c)}`);
      }
    check(w, '3D: no two stepper controls overlap', overlaps.length === 0, overlaps.join('; '));
    await shot(page, vp, '3d-counters');
  } catch (e) {
    check(w, '3D counters (script error)', false, msg(e));
  }
  await ctx.close();
};

// ---- editor screenshots, the edit bar and the open/close robustness -----------------------------------------------
const editorFlow = async (vp) => {
  const w = tag(vp);
  const portrait = vp.width === 390;
  const { ctx, page } = await freshPage(vp);
  try {
    await selectSpace(page);
    await shot(page, vp, 'editor');
    if (vp.width > 760) {
      // Desktop layout (the canvas editor is phone-only, <= 760 px): Compose is the always-visible side panel.
      console.log(`INFO ${w} Edit x3 / goBack checks: n/a at desktop layout`);
      check(
        w,
        'no chip rail and no "Editor actions" toolbar',
        (await page.getByRole('toolbar', { name: 'Editor actions' }).count()) === 0 &&
          (await page.locator('.chip-rail').count()) === 0,
      );
      check(w, 'Compose side panel is visible', await visible(panel(page)));
      const sx = await page.evaluate(() => {
        const page =
          document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
        const stage = document.querySelector('main.work') ?? document.body;
        const bad = [...stage.querySelectorAll('*')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            const ox = getComputedStyle(e).overflowX;
            return (
              r.height > 0 &&
              (ox === 'auto' || ox === 'scroll') &&
              e.scrollWidth > e.clientWidth + 1
            );
          })
          .map((e) => ({
            name: `${e.tagName.toLowerCase()}.${String(e.className).trim().replace(/\s+/g, '.')}`,
            tools:
              !!e.closest('[role="radiogroup"], .stage-tools') ||
              !!e.querySelector('[role="radio"]'),
          }));
        return { page, bad };
      });
      check(w, 'no horizontal page scroll', sx.page);
      const info = sx.bad.filter((x) => x.tools).map((x) => x.name);
      if (info.length)
        console.log(`INFO ${w} stage-tools radio row scrolls sideways: ${info.join(', ')}`);
      const other = sx.bad.filter((x) => !x.tools).map((x) => x.name);
      check(
        w,
        'no element in the stage scrolls sideways (except the stage-tools radio row)',
        other.length === 0,
        other.join(', '),
      );
      await page.setViewportSize(PORTRAIT);
      await page.waitForTimeout(500);
      await page.setViewportSize(vp);
      await page.waitForTimeout(500);
      check(
        w,
        'rotation 844 to 390 and back keeps the editor and Compose, no errors',
        (await visible(panel(page))) &&
          (await visible(page.locator('main.work'))) &&
          page.errors.length === 0,
        page.errors.join(' | '),
      );
      await ctx.close();
      return;
    }
    const b = bar(page);
    await b.waitFor({ state: 'visible' });
    // ADR-312 removed the edit bar and Find an action: the peek row holds the handle and the summary that opens the
    // sheet.
    check(
      w,
      'the sheet peek row has the handle "Resize the sheet" and the summary button',
      (await visible(b.getByRole('slider', { name: 'Resize the sheet' }))) &&
        (await visible(editBtn(page))),
    );
    check(
      w,
      'no edit bar, no Find an action, no chip rail',
      (await page.getByRole('toolbar', { name: 'Editor bar' }).count()) === 0 &&
        (await page.getByRole('button', { name: 'Find an action' }).count()) === 0 &&
        (await page.getByRole('toolbar', { name: 'Editor actions' }).count()) === 0 &&
        (await page.locator('.chip-rail').count()) === 0,
    );
    const scroll = await page.evaluate(() => {
      const bar = document.querySelector('aside.side .sheet-peek-row');
      const own = bar ? bar.scrollWidth <= bar.clientWidth + 1 : false;
      const stage = document.querySelector('main.work') ?? document.body;
      const lim = innerHeight - 120;
      const bad = [...stage.querySelectorAll('*')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          if (r.height <= 0 || r.bottom < lim) return false;
          const ox = getComputedStyle(e).overflowX;
          return (ox === 'auto' || ox === 'scroll') && e.scrollWidth > e.clientWidth + 1;
        })
        .map((e) => e.className || e.tagName);
      return { own, bad };
    });
    check(w, 'the peek row does not scroll sideways', scroll.own);
    check(
      w,
      'nothing in the bottom 120 px of the stage scrolls sideways',
      scroll.bad.length === 0,
      scroll.bad.join(', '),
    );

    // The tapped space opened the sheet (ADR-312); the peek row closes, opens, closes, opens it: aria-expanded
    // alternates.
    const ex = async () => editBtn(page).getAttribute('aria-expanded');
    const seq = [await ex()];
    for (let i = 0; i < 4; i++) {
      await tap(editBtn(page));
      await page.waitForTimeout(350);
      seq.push(await ex());
    }
    check(
      w,
      'the peek row ×4 alternates aria-expanded (true, false, true, false, true)',
      seq.join() === 'true,false,true,false,true',
      seq.join(','),
    );
    check(w, 'after the peek row ×4 the sheet is open', await sheetOpen(page));
    await shot(page, vp, 'panel-open');

    // Panel open: tap a different space keeps it open.
    // The new chest has one space: Stacked (Divide this space, in the open panel) makes a second one first.
    if ((await page.locator('.el-space').count()) < 2)
      await panel(page)
        .getByRole('button', { name: 'Stacked', exact: true })
        .first()
        .click()
        .catch(() => {});
    await page.waitForTimeout(400);
    const n = await page.locator('.el-space').count();
    if (n > 1) {
      await page
        .locator('.el-space')
        .nth(1)
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (top && (top === el || el.contains(top))) return;
          for (const t of ['pointerdown', 'pointerup', 'click'])
            el.dispatchEvent(
              new MouseEvent(t, { bubbles: true, clientX: r.x + 2, clientY: r.y + 2 }),
            );
        });
      await page.waitForTimeout(100);
      await page
        .locator('.el-space')
        .nth(1)
        .click({ force: true })
        .catch(() => {});
      await page.waitForTimeout(400);
    }
    check(
      w,
      'the sheet stays open after tapping a different space',
      n > 1 && (await sheetOpen(page)) && (await ex()) === 'true',
      `${n} spaces`,
    );

    // Back closes the panel and the app stays on the editor.
    await page.goBack({ timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(500);
    check(
      w,
      'goBack closes the sheet (aria-expanded false, handle Collapsed)',
      (await ex()) === 'false' && !(await sheetOpen(page)),
    );
    check(w, 'goBack leaves the app on the editor', await visible(page.locator('main.work')));

    // Rotation and back: no crash, aria-expanded matches the panel.
    await tap(editBtn(page));
    await page.waitForTimeout(350);
    const other = portrait ? LANDSCAPE : PORTRAIT;
    await page.setViewportSize(other);
    await page.waitForTimeout(500);
    await page.setViewportSize(vp);
    await page.waitForTimeout(500);
    const exp = await ex();
    const vis = await sheetOpen(page);
    check(
      w,
      'rotation and back: no crash, the peek row aria-expanded matches the sheet',
      (exp === 'true') === vis && page.errors.length === 0,
      `aria-expanded=${exp} sheet open=${vis} errors=${page.errors.join(' | ')}`,
    );
  } catch (e) {
    check(w, 'editor flow (script error)', false, msg(e));
  }
  await ctx.close();
};

// G-604: the sheet's peek row (the edit bar's place since ADR-312) at the narrowest phone width keeps every control
// inside the screen and never scrolls.
const narrowBar = async () => {
  const vp = { width: 320, height: 640 };
  const w = tag(vp);
  const { ctx, page } = await freshPage(vp);
  try {
    await selectSpace(page);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('aside.side .sheet-peek-row');
      if (!bar) return null;
      const btns = [...bar.querySelectorAll('button, [role="slider"]')].filter(
        (b) => b.getBoundingClientRect().width > 0,
      );
      const out = btns.filter((b) => {
        const x = b.getBoundingClientRect();
        return x.left < -1 || x.right > document.documentElement.clientWidth + 1;
      });
      const small = btns.filter((b) => {
        const x = b.getBoundingClientRect();
        return x.width < 43.5 || x.height < 43.5;
      });
      return {
        n: btns.length,
        own: bar.scrollWidth <= bar.clientWidth + 1,
        page: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        out: out.map((b) => b.getAttribute('aria-label') || b.textContent.trim()),
        small: small.map((b) => b.getAttribute('aria-label') || b.textContent.trim()),
      };
    });
    check(w, 'peek row exists at 320 px', !!r && r.n > 0, r ? `${r.n} controls` : 'no row');
    if (r) {
      check(w, 'peek row does not scroll sideways at 320 px', r.own);
      check(
        w,
        'every peek row control is inside the screen at 320 px',
        r.out.length === 0,
        r.out.join(', '),
      );
      check(
        w,
        'every peek row control is at least 44 px at 320 px',
        r.small.length === 0,
        r.small.join(', '),
      );
      check(w, 'no horizontal page scroll at 320 px', r.page);
    }
    await shot(page, vp, 'peek-row');
    check(w, 'no script errors at 320 px', page.errors.length === 0, page.errors.join(' | '));
  } finally {
    await ctx.close();
  }
};

// G-604: a project's room drawings (plan and front) at short landscape fit the screen with no sideways page scroll;
// G-601: each drawing is at least 80 px high.
const roomDrawings = async () => {
  const vp = LANDSCAPE;
  const w = tag(vp);
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    const dlg = page.locator('dialog[open]');
    await page.goto(url);
    await page.getByRole('button', { name: 'Create a new project', exact: true }).click();
    await dlg.locator('input').fill('Room drawings');
    await dlg.getByRole('button', { name: 'Create project' }).click();
    await page.locator('main.work').waitFor({ state: 'visible' });
    const hints = page.getByRole('dialog', { name: 'Getting started' });
    if (await hints.isVisible().catch(() => false))
      await hints.getByRole('button', { name: 'Skip' }).click();
    await page.getByRole('button', { name: 'Add a piece', exact: true }).first().click();
    await dlg.getByRole('searchbox', { name: 'Search the items' }).fill('Base cabinet');
    // The catalog finder's tiles (the default since G-582), or the grouped rows when the finder is off.
    await dlg.locator('.finder-tile, .start-group .row-btn').first().click();
    await dlg.waitFor({ state: 'detached' }).catch(() => {});
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth;
      // G-610: every top bar control inside the screen (redo was cut off at 844×390).
      const barOut = [...document.querySelectorAll('header.bar :is(a, button, summary, input)')]
        .filter((e) => {
          const x = e.getBoundingClientRect();
          return x.width > 0 && (x.left < -1 || x.right > cw + 1);
        })
        .map((e) => e.getAttribute('aria-label') || e.textContent.trim() || e.tagName);
      const box = (label) => {
        const e = document.querySelector(`[aria-label="${label}"]`);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        // The drawing itself: the tallest svg in the figure (the others are info icons).
        const svgs = [...e.querySelectorAll('svg')].map((s) => s.getBoundingClientRect().height);
        const svg = Math.round(Math.max(0, ...svgs));
        return { left: b.left, right: b.right, width: b.width, height: b.height, svg };
      };
      return {
        plan: box('Room plan, seen from above. Select a piece.'),
        front: box('Room seen from the front. Select a piece.'),
        page: document.documentElement.scrollWidth <= cw + 1,
        sw: document.documentElement.scrollWidth,
        barOut,
      };
    });
    // G-601: each drawing keeps a usable height (it was 20 px); the work column scrolls instead.
    const MIN_DRAWING = 80;
    for (const [name, b] of [
      ['plan', r.plan],
      ['front', r.front],
    ])
      check(
        w,
        `room ${name} drawing is at least ${MIN_DRAWING} px high`,
        (b?.svg ?? 0) >= MIN_DRAWING,
        `${b?.svg ?? 0} px`,
      );
    const inside = (b) =>
      !!b && b.width > 0 && b.height > 0 && b.left >= -1 && b.right <= vp.width + 1;
    check(
      w,
      'room plan is shown and fits the screen width',
      inside(r.plan),
      JSON.stringify(r.plan),
    );
    check(
      w,
      'room front view is shown and fits the screen width',
      inside(r.front),
      JSON.stringify(r.front),
    );
    check(w, 'room drawings: no horizontal page scroll', r.page, `page ${r.sw} px wide`);
    check(
      w,
      'project editor: every top bar control is inside the screen (G-610)',
      r.barOut.length === 0,
      r.barOut.join(', '),
    );
    await shot(page, vp, 'room-drawings');
    check(w, 'room drawings: no script errors', errors.length === 0, errors.join(' | '));
  } finally {
    await ctx.close();
  }
};

// ---- run ----------------------------------------------------------------------------------------------------------
for (const vp of [PORTRAIT, LANDSCAPE]) {
  await step(tag(vp), 'editor flow', () => editorFlow(vp));
  await step(tag(vp), '3D counters', () => counters(vp));
}
await step('320x640', 'narrow peek row', narrowBar);
await step(tag(LANDSCAPE), 'room drawings', roomDrawings);
// The tap table is read at phone portrait.
for (const state of ['piece', 'space']) {
  await step(tag(PORTRAIT), `${state} Edit panel`, () => editSurface(PORTRAIT, state));
  for (const button of ['Settings', 'Material'])
    await step(tag(PORTRAIT), `${state} ${button}`, () => sheetSurface(PORTRAIT, state, button));
  await step(tag(PORTRAIT), `${state} Results`, () => resultsSurface(PORTRAIT, state));
}

const w0 = tag(PORTRAIT);
// ADR-312 removed the jump index: no "Jump to section keeps one fixed order" check.
for (const s of SECTIONS)
  check(
    w0,
    `section "${s}" is reachable`,
    reached.has(s),
    reached.has(s) ? `in ${reached.get(s).join(', ')}` : 'not found',
  );
check(
  w0,
  'every control needs at most 2 taps',
  taps.length > 0 && taps.every((t) => t.taps <= 2),
  `${taps.length} controls`,
);

console.log('\nTap-count table (state | surface | taps | control)');
for (const t of taps)
  console.log(`${t.state.padEnd(5)} | ${t.surface.padEnd(14)} | ${t.taps} | ${t.tag} ${t.label}`);
writeFileSync(`${out}/mobile-middle-taps.json`, JSON.stringify(taps, null, 2));

await browser.close();
const failed = results.filter((r) => !r.ok);
if (jsonPath)
  writeFileSync(
    jsonPath,
    JSON.stringify({ results, taps, reached: Object.fromEntries(reached) }, null, 2),
  );
console.log(`\n${results.length - failed.length}/${results.length} PASS`);
for (const f of failed) console.log(`FAILED ${f.width} ${f.name}`);
process.exit(failed.length ? 1 : 0);
