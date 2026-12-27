// ADR-322 acceptance: the Android build of the page, driven by fingers, with Capacitor's own bridge script and a
// stand-in for the native side (`device.mjs`). It proves what the page does and asks of the phone, not the phone.
//   pnpm android:web && node tools/android/find-it.mjs [-] [out dir]
// It serves `dist-android` itself; the URL argument of the other scripts is not used.
import { mkdirSync } from 'node:fs';
import {
  finish,
  launchBrowser,
  makeChecker,
  noSideScroll,
  outDir,
  trackErrors,
} from '../lib/harness.mjs';
import { fingers, phone, serve } from './device.mjs';

const out = outDir('dist-acceptance');
mkdirSync(out, { recursive: true });
const results = [];
const { check: line } = makeChecker(results);
const only = process.env.ONLY?.split(',');

const server = await serve();
const browser = await launchBrowser({
  appDefault: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});

const UPRIGHT = { width: 412, height: 860 };
const SMALL = { width: 360, height: 680 };
const SIDEWAYS = { width: 860, height: 412 };

/** A phone with the app open, in a context of its own. */
async function open(name, { viewport = UPRIGHT, ...device } = {}) {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
  ctx.setDefaultTimeout(8000);
  await ctx.addInitScript(() => localStorage.setItem('fb:canvas-coach', 'done'));
  const d = await phone(ctx, device);
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  await page.goto(server.url);
  await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
  const p = {
    page,
    d,
    ctx,
    errors,
    wait: (ms) => page.waitForTimeout(ms),
    tap: (role, n, o = {}) => page.getByRole(role, { name: n, ...o }).first().tap(),
    shot: (n) => page.screenshot({ path: `${out}/android-${name}-${n}.png` }),
    check: (n, ok, detail) => line(page.viewportSize().width, `${name}: ${n}`, ok, detail),
    /** Android's Back. */
    async back() {
      await page.waitForTimeout(120);
      const asked = d.backHandled;
      if (asked) await d.send(page, 'back');
      await page.waitForTimeout(250);
      return asked;
    },
    fingers: await fingers(page),
  };
  return p;
}
const dialog = (p) => p.page.locator('dialog[open]');
async function wardrobe(p) {
  await p.tap('button', /New single piece/);
  await dialog(p)
    .getByRole('button', { name: /Wardrobe: 2 doors, hanging \+ shelves/ })
    .first()
    .tap();
  await p.page.getByRole('radio', { name: 'Front', exact: true }).tap();
  await p.page.locator('svg[data-drawing^="front:"]').waitFor();
  await p.wait(400);
}
async function office(p) {
  await p.tap('button', /New single piece/);
  await dialog(p).getByRole('button', { name: /Room preset/ }).tap();
  await dialog(p).getByRole('button', { name: /^Home office/ }).tap();
  await p.page.getByRole('radio', { name: 'Plan', exact: true }).tap();
  await p.page.locator('svg[data-drawing^="plan:"]').waitFor();
  await p.wait(400);
}
const centre = async (loc) => {
  const b = await loc.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
};
const zoomOf = (p) =>
  p.page.locator('svg[data-drawing]').first().evaluate((e) => {
    const w = (v) => Number(v.split(' ')[2]);
    return w(e.dataset.base) / w(e.getAttribute('viewBox'));
  });
const value = (p, name) => p.page.getByRole('toolbar', { name: 'Adjust the selection' }).getByLabel(name, { exact: true }).inputValue();

const SECTIONS = {
  async view(p) {
    await wardrobe(p);
    p.check('no sideways scroll in 2D', await noSideScroll(p.page));
    const at = await centre(p.page.locator('svg[data-drawing]').first());
    await p.fingers.pinch(at, 80, 240);
    const k = await zoomOf(p);
    p.check('two fingers zoom', k > 2.5 && k < 3.5, k.toFixed(2));
    const saved = await p.page.locator('.undo, [aria-label^="Undo"]').first().isDisabled();
    p.check('zooming edits nothing', saved);
    const before = await p.page.locator('svg[data-drawing]').first().getAttribute('viewBox');
    await p.fingers.drag(at, [at[0] + 90, at[1] + 60]);
    p.check(
      'one finger moves the zoomed drawing',
      before !== (await p.page.locator('svg[data-drawing]').first().getAttribute('viewBox')),
    );
    p.check(
      'moving it selects nothing',
      await p.page.getByText('Tap a space to edit it').isVisible(),
    );
    await p.shot('zoomed');
    await p.tap('button', 'Show the whole drawing');
    await p.wait(150);
    p.check('the whole drawing again in one tap', (await zoomOf(p)) === 1);
    await p.fingers.hold([150, 400]);
    const list = p.page.getByRole('dialog', { name: 'What is here' });
    p.check('a long press lists what is there', await list.isVisible());
    await p.shot('under');
    const names = await list.getByRole('button').allTextContents();
    p.check('the list goes from the whole piece in', names.some((n) => /Hanging/.test(n)), names.join(' / '));
    await list.getByRole('button', { name: /Hanging/ }).tap();
    p.check(
      'choosing selects it',
      await p.page.getByText(/Selected: .*Hanging/).first().isVisible(),
    );
    await p.tap('button', 'Full screen');
    await p.wait(300);
    const box = await p.page.locator('svg[data-drawing]').first().boundingBox();
    p.check('full screen leaves only the drawing', p.d.fullScreen && box.height > 640, `${Math.round(box.height)} px`);
    await p.shot('full');
    p.check('Back leaves full screen', (await p.back()) && !p.d.fullScreen);
    await p.tap('radio', '3D');
    await p.page.locator('.view.three canvas').waitFor();
    await p.wait(800);
    p.check('no sideways scroll in 3D', await noSideScroll(p.page));
    await p.shot('3d');
  },
  async edit(p) {
    await wardrobe(p);
    for (let i = 0; i < 3; i++) {
      await p.page.touchscreen.tap(150, 400);
      await p.wait(150);
    }
    await p.shot('selected');
    p.check('selecting keeps the sheet down', await p.page.locator('.sheet-peek').getAttribute('aria-expanded') === 'false');
    const h = Number(await value(p, 'Height'));
    await p.tap('button', 'Step: 10 mm. Tap to change it');
    await p.tap('button', 'Step: 100 mm. Tap to change it');
    await p.tap('button', 'Height: larger by 1 mm');
    await p.wait(200);
    p.check('one step is exactly 1 mm', Number(await value(p, 'Height')) === h + 1, `${h} → ${await value(p, 'Height')}`);
    await p.fingers.hold(await centre(p.page.getByRole('button', { name: 'Height: smaller by 1 mm' })), 1200);
    const held = Number(await value(p, 'Height'));
    p.check('holding repeats', held < h - 1, `${h + 1} → ${held}`);
    await p.tap('button', /^Undo/);
    await p.wait(200);
    p.check('one Undo takes the whole hold back', Number(await value(p, 'Height')) === h + 1);
    const field = p.page.getByRole('toolbar', { name: 'Adjust the selection' }).getByLabel('Height', { exact: true });
    await field.tap();
    await p.wait(100);
    await p.page.keyboard.type('1500');
    await p.page.keyboard.press('Enter');
    await p.wait(200);
    p.check('a typed size replaces the old one', (await value(p, 'Height')) === '1500');
    await field.tap();
    await p.page.keyboard.type('99999');
    await p.page.keyboard.press('Enter');
    p.check('an impossible size is refused with the range', await p.page.getByText(/Height: enter 1 to 1965 mm/).isVisible());
    p.check('and changes nothing', (await value(p, 'Height')) === '1500');
    await p.tap('button', 'Up one level');
    await p.wait(200);
    const bar = p.page.getByRole('slider', { name: /^Divider/ }).first();
    const at = await centre(bar);
    const was = await bar.getAttribute('aria-valuenow');
    await p.page.touchscreen.tap(...at);
    await p.wait(200);
    p.check('a tap on a divider moves nothing', (await p.page.getByRole('slider', { name: /^Divider/ }).first().getAttribute('aria-valuenow').catch(() => was)) === was);
  },
  async divider(p) {
    await wardrobe(p);
    // The whole piece, then the divided space inside it.
    await p.page.touchscreen.tap(150, 400);
    await p.wait(200);
    await p.page.touchscreen.tap(150, 400);
    await p.wait(200);
    const bar = p.page.getByRole('slider', { name: /^Divider/ }).first();
    const was = Number(await bar.getAttribute('aria-valuenow'));
    const at = await centre(bar);
    let bubble = '';
    await p.fingers.drag(at, [at[0], at[1] + 40], {
      before: async () => {
        await p.wait(60);
        bubble = (await p.page.locator('.android-bubble').textContent({ timeout: 1000 }).catch(() => '')) ?? '';
        await p.shot('drag');
      },
    });
    const now = Number(await p.page.getByRole('slider', { name: /^Divider/ }).first().getAttribute('aria-valuenow'));
    p.check('a finger drags a divider', now > was + 20, `${was} → ${now}`);
    p.check('the size shows above the finger', /\d/.test(bubble), bubble);
    // A second finger while dragging: the drag is dropped, the drawing zooms.
    const a = await centre(p.page.getByRole('slider', { name: /^Divider/ }).first());
    const cdp = await p.ctx.newCDPSession(p.page);
    const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await send('touchStart', [a]);
    for (let i = 1; i < 6; i++) await send('touchMove', [[a[0], a[1] + i * 6]]);
    await send('touchStart', [[a[0] - 30, a[1]], [a[0] + 60, a[1]]]);
    await send('touchMove', [[a[0] - 90, a[1]], [a[0] + 120, a[1]]]);
    await send('touchEnd', []);
    await p.wait(300);
    const after = Number(await p.page.getByRole('slider', { name: /^Divider/ }).first().getAttribute('aria-valuenow'));
    p.check('a second finger cancels the drag', after === now, `${now} → ${after}`);
    p.check('and zooms instead', (await zoomOf(p)) > 1.5);
    await p.tap('button', 'Drawing tools');
    await p.tap('button', /^Look only/);
    const c = await centre(p.page.getByRole('slider', { name: /^Divider/ }).first());
    await p.fingers.drag(c, [c[0], c[1] + 50]);
    p.check('Look only: a drag on a divider edits nothing', Number(await p.page.getByRole('slider', { name: /^Divider/ }).first().getAttribute('aria-valuenow')) === now);
  },
  async measure(p) {
    await wardrobe(p);
    await p.tap('button', 'Drawing tools');
    await p.shot('tools');
    await p.tap('button', 'Measure between two points');
    const m = await p.page.locator('svg[data-drawing]').first().evaluate((e) => {
      const c = e.getScreenCTM();
      const at = (x, y) => [c.a * x + c.e, c.d * y + c.f];
      return [at(0, -1500), at(1200, -1500)];
    });
    await p.page.touchscreen.tap(m[0][0] - 4, m[0][1]);
    await p.wait(100);
    await p.page.touchscreen.tap(m[1][0] + 4, m[1][1]);
    await p.wait(150);
    const text = await p.page.getByRole('status').filter({ hasText: 'Direct' }).textContent();
    p.check('two taps near the sides measure the exact width', /Across 1200 ·/.test(text), text);
    await p.shot('measured');
    p.check('Back ends measuring', (await p.back()) && !(await p.page.getByText(/Direct/).isVisible()));
  },
  async project(p) {
    await office(p);
    await p.shot('plan');
    const piece = p.page.locator('svg[data-drawing^="plan:"]').getByRole('button', { name: /mm$/ }).first();
    const at = await centre(piece);
    await p.page.touchscreen.tap(...at);
    await p.wait(300);
    const bar = p.page.getByRole('toolbar', { name: 'Adjust the selection' });
    p.check('a selected piece has its row', await bar.isVisible());
    const [x0] = await centre(piece);
    await p.tap('button', 'Step: 10 mm, 15°. Tap to change it');
    await p.tap('button', 'Move right by 100 mm');
    await p.wait(300);
    const [x1] = await centre(piece);
    p.check('the arrow moves it', x1 > x0 + 2, `${x0.toFixed(0)} → ${x1.toFixed(0)}`);
    await p.shot('moved');
    // Measured again: the quick counts dock under the plan once a piece is selected (G-749), so the plan is smaller.
    const [xd, yd] = await centre(piece);
    await p.fingers.drag([xd, yd], [xd - 30, yd + 40]);
    const [x2, y2] = await centre(piece);
    p.check('a finger drags it on the plan', Math.abs(y2 - yd) > 8 || Math.abs(x2 - xd) > 8, `${xd.toFixed(0)},${yd.toFixed(0)} → ${x2.toFixed(0)},${y2.toFixed(0)}`);
    await p.tap('button', 'Turn right by 90°');
    await p.wait(300);
    p.check('no script errors so far', p.errors.length === 0, p.errors.join(' | '));
    await p.tap('button', 'Drawing tools');
    await p.tap('button', 'Select all pieces');
    await p.wait(200);
    p.check('all pieces selected', (await p.page.locator('svg[data-drawing^="plan:"]').getByRole('button', { pressed: true }).count()) >= 2);
    await p.fingers.pinch([200, 300], 60, 160);
    p.check('the plan zooms', (await zoomOf(p)) > 1.8, (await zoomOf(p)).toFixed(2));
    await p.shot('plan-zoomed');
  },
  async room(p) {
    // The kitchen has pieces on the wall.
    await p.tap('button', /New single piece/);
    await dialog(p).getByRole('button', { name: /Room preset/ }).tap();
    await dialog(p).getByRole('button', { name: /^Kitchen and desk/ }).tap();
    await p.page.getByRole('radio', { name: 'Plan', exact: true }).tap();
    const plan = p.page.locator('svg[data-drawing^="plan:"]');
    await plan.waitFor();
    await p.wait(500);
    const pressed = () => plan.getByRole('button', { pressed: true }).count();
    await p.tap('button', 'Drawing tools');
    await p.tap('button', 'Measure between two points');
    const at = await centre(plan.getByRole('button', { name: /mm$/ }).first());
    await p.page.touchscreen.tap(...at);
    await p.page.touchscreen.tap(at[0] + 40, at[1]);
    await p.wait(300);
    p.check('measuring on a piece selects nothing', (await pressed()) === 0);
    p.check('and measures', await p.page.getByText(/Direct \d+ mm/).isVisible());
    await p.tap('radio', '3D');
    await p.wait(300);
    p.check('measuring ends with the drawing', !(await p.page.getByText(/Tap the (first|second) point|Direct/).isVisible()));
    await p.tap('radio', 'Plan');
    await p.wait(400);

    const piece = plan.getByRole('button', { name: /mm$/ }).first();
    let was = await centre(piece);
    await p.fingers.hold(was);
    const list = p.page.getByRole('dialog', { name: 'What is here' });
    p.check('a long press on a piece lists what is there', await list.isVisible());
    p.check('and selects nothing by itself', (await pressed()) === 0);
    await p.back();
    // The last piece stands free; the first is held by the corner and its neighbours.
    const free = plan.getByRole('button', { name: /mm$/ }).last();
    was = await centre(free);
    await p.fingers.drag(was, [was[0] + 30, was[1] - 45], { rest: 800 });
    await p.wait(300);
    const now = await centre(free);
    p.check('resting on a piece first still drags it', Math.hypot(now[0] - was[0], now[1] - was[1]) > 8, `${was.map(Math.round)} → ${now.map(Math.round)}`);

    const front = p.page.locator('svg[data-drawing^="room:"]');
    if (!(await front.isVisible())) await p.tap('radio', 'Front');
    await front.scrollIntoViewIfNeeded();
    // The last one: the quick counts may stand over the first.
    const wall = front.getByRole('button', { name: /[Ww]all/ }).last();
    await wall.tap();
    await p.wait(400);
    const row = p.page.getByRole('toolbar', { name: 'Adjust the selection' });
    p.check('a hanging piece has the height switch', await row.getByRole('button', { name: /change the height/ }).isVisible());
    const cut = await row.evaluate((e) =>
      [...e.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.width < 44 || r.height < 48;
      }).length,
    );
    p.check('its longer row fits', cut === 0, `${cut} do not`);
    await p.shot('hanging');
    // G-749: the quick counts stand under the drawing, not over a piece, with fingers' buttons.
    const docked = p.page.locator('.android-counts .count-stepper');
    p.check('the quick counts dock under the drawing', await docked.isVisible());
    const small = await docked.locator('.cs-counter button').evaluateAll(
      (all) => all.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width < 47.5 || r.height < 47.5;
      }).length,
    );
    p.check('their − and + are 48 px', small === 0, `${small} smaller`);
    const under = await docked.boundingBox();
    const drawn = await front.boundingBox();
    p.check('and cover nothing of the front view', !!under && !!drawn && under.y >= drawn.y + drawn.height - 1);
    const y0 = await centre(wall);
    await p.fingers.drag(y0, [y0[0], y0[1] + 40]);
    await p.wait(400);
    const y1 = await centre(wall);
    p.check('a finger drags its height', y1[1] > y0[1] + 8, `${Math.round(y0[1])} → ${Math.round(y1[1])}`);
    await p.fingers.pinch([y1[0], y1[1]], 60, 160);
    const zoomed = () => front.evaluate((e) => e.dataset.base !== e.getAttribute('viewBox'));
    const z = await zoomed();
    await p.tap('button', 'Show the whole drawing');
    await p.wait(200);
    p.check('the whole drawing again, for the front view too', z && !(await zoomed()));
  },
  async tools(p) {
    await wardrobe(p);
    const svg = p.page.locator('svg[data-drawing]').first();
    // Each tap goes one level in, down to a space that can be divided.
    for (let i = 0; i < 3; i++) {
      await p.page.touchscreen.tap(120, 400);
      await p.wait(250);
    }
    const plus = p.page.getByRole('button', { name: /^Divide (side by side|stacked)$/ });
    p.check('a green + shows', (await plus.count()) > 0);
    await p.tap('button', 'Drawing tools');
    await p.tap('button', /^Look only/);
    await p.wait(200);
    const left = await plus.evaluateAll((l) => l.filter((e) => e.getClientRects().length).length);
    p.check('Look only takes every edit off the drawing', left === 0 && !(await p.page.getByRole('toolbar', { name: 'Adjust the selection' }).isVisible()));
    await p.tap('button', 'Drawing tools');
    await p.tap('button', 'Zoom in');
    const v = await svg.getAttribute('viewBox');
    await p.tap('button', 'Look further left');
    p.check('buttons move the zoomed drawing', v !== (await svg.getAttribute('viewBox')));
    await p.shot('tools');
    await p.back();
    // A picture field and a file field, as the app has them in several places.
    const asked = await p.page.evaluate(() => {
      const seen = [];
      const f = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg' });
      f.id = 'try';
      document.body.append(f);
      f.addEventListener('click', (e) => {
        // Refused already: Android opens nothing.
        if (!e.defaultPrevented) seen.push([f.accept, f.getAttribute('capture')]);
        e.preventDefault();
      });
      window.__seen = seen;
      f.click();
      return seen.length;
    });
    p.check('a picture field asks first', asked === 0 && (await p.page.getByRole('dialog', { name: 'Add a picture' }).isVisible()));
    await p.shot('picture');
    await p.tap('button', 'Take a photo');
    const seen = await p.page.evaluate(async () => {
      const f = document.querySelector('#try');
      f.accept = '.glb,.gltf';
      f.click();
      await new Promise((r) => setTimeout(r, 20));
      const end = [...window.__seen, [f.accept, f.getAttribute('capture')]];
      f.remove();
      return end;
    });
    p.check('the camera, then any file, then the field as it was', JSON.stringify(seen) === '[["image/*","environment"],["",null],[".glb,.gltf",null]]', JSON.stringify(seen));
  },
  async sheets(p) {
    await wardrobe(p);
    await p.page.getByRole('link', { name: /^Cut List/ }).first().tap();
    await p.wait(300);
    await p.page.getByRole('tab', { name: /^Sheets/ }).or(p.page.getByRole('button', { name: /^Sheets/ })).first().tap();
    const sheet = p.page.locator('.output svg').first();
    await sheet.waitFor({ timeout: 15_000 });
    p.check('the sheet layout is worked out in the app', await sheet.isVisible());
    await p.shot('sheet');
  },
  async back(p) {
    p.check('on Projects Android has Back', (await p.back()) === false);
    await wardrobe(p);
    p.check('Back is asked for in the editor', p.d.backHandled);
    await p.page.locator('.sheet-peek').tap();
    await p.wait(300);
    p.check('the sheet is open', (await p.page.locator('.sheet-peek').getAttribute('aria-expanded')) === 'true');
    await p.back();
    p.check('Back closes the sheet', (await p.page.locator('.sheet-peek').getAttribute('aria-expanded')) === 'false');
    await p.tap('button', 'Drawing tools');
    await p.wait(100);
    await p.back();
    p.check('Back closes a dialog', (await dialog(p).count()) === 0);
    await p.page.getByRole('link', { name: /^Cut List/ }).first().tap();
    await p.wait(500);
    await p.shot('cut-list');
    await p.back();
    p.check('Back returns from the cut list', await p.page.locator('.work.mode-compose').isVisible());
    await p.back();
    p.check('Back goes to Projects', await p.page.getByRole('heading', { name: 'Projects', level: 1 }).isVisible());
    p.check('and then leaves the app to Android', (await p.back()) === false);
  },
  async files(p) {
    await wardrobe(p);
    await p.page.getByRole('link', { name: /^Cut List/ }).first().tap();
    await p.wait(400);
    await p.page.getByRole('button', { name: /CSV/ }).first().tap();
    p.check('a file asks where it goes', await p.page.getByRole('button', { name: 'Save to this phone' }).isVisible());
    await p.shot('out');
    p.d.saves = false;
    await p.tap('button', 'Save to this phone');
    await p.wait(200);
    p.check('backing out of Android’s picker keeps the choice open', await p.page.getByRole('button', { name: 'Send to another app' }).isVisible());
    await p.tap('button', 'Send to another app');
    await p.wait(300);
    const sent = p.d.of('shareFile')[0];
    const file = sent && p.d.files.get(sent.id);
    p.check('the file is shared whole', !!file && /\.csv$/.test(file.name) && file.bytes.length > 100, file && `${file.name}, ${file.bytes.length} bytes, ${sent.mime}`);
    p.check('the dialog is gone', (await dialog(p).count()) === 0);
    await p.page.getByRole('button', { name: /^Print/ }).first().tap();
    await p.wait(1200);
    p.check('Print goes to Android', p.d.of('print').length === 1 && !!p.d.of('print')[0].name);
    // A file another app sends in.
    const id = 'in-1';
    const design = await p.page.evaluate(
      () =>
        new Promise((resolve) => {
          const r = indexedDB.open('furniture-builder');
          r.onsuccess = () => {
            const q = r.result.transaction('designs').objectStore('designs').getAll();
            q.onsuccess = () => resolve(q.result[0]?.design ?? null);
          };
          r.onerror = () => resolve(null);
        }),
    );
    p.d.files.set(id, { name: 'x.json', bytes: Buffer.from(JSON.stringify({ ...design, name: 'From another app' })) });
    await p.d.send(p.page, 'incoming', { file: id, name: 'x.json' });
    await p.wait(300);
    // Asked first: it is saved on this phone (audit A-SEC-5).
    await p.tap('button', 'Open', { exact: true });
    await p.wait(900);
    p.check('a design another app sends opens as a copy', await p.page.getByText('From another app').first().isVisible().catch(() => false) || (await p.page.locator('input[value="From another app"]').count()) > 0);
    await p.d.send(p.page, 'incoming', { text: 'not a code' });
    await p.wait(300);
    await p.tap('button', 'Open', { exact: true });
    await p.wait(300);
    p.check('a text that is no code is refused with words', (await p.page.locator('.notice.error').count()) > 0);
    // Out to the browser, never by leaving the page.
    await p.tap('button', 'Dismiss');
    await p.page.getByRole('link', { name: /^Editor/ }).first().tap();
    await p.tap('button', 'Drawing tools');
    await p.tap('button', 'View in AR with the web app');
    await p.wait(500);
    p.check('AR hands the design to the web app', /^https:\/\/chiriacsergiucs-v2\.github\.io\/furniture-builder\/#open=/.test(p.d.of('openUrl')[0]?.url ?? ''));
  },
  async life(p) {
    await wardrobe(p);
    for (let i = 0; i < 3; i++) {
      await p.page.touchscreen.tap(150, 400);
      await p.wait(150);
    }
    await p.fingers.pinch([200, 400], 80, 200);
    const zoom = await zoomOf(p);
    const field = p.page.getByRole('toolbar', { name: 'Adjust the selection' }).getByLabel('Height', { exact: true });
    await field.tap();
    await p.page.keyboard.type('1444');
    // Home button with the number still being typed, then Android ends the app.
    await p.d.send(p.page, 'pause');
    await p.wait(700);
    const copy = Object.keys(p.d.folders['app:safety-copy']).filter((f) => /^designs\/.*\.json$/.test(f));
    p.check('leaving the app writes its safety copy', copy.length === 1, copy.join());
    p.d.restored = true;
    await p.page.goto(server.url + '?again');
    await p.page.locator('svg[data-drawing^="front:"]').waitFor();
    await p.wait(800);
    p.check('the app comes back in the editor', (await p.page.evaluate(() => location.hash)) === '#editor');
    p.check('with the selection', await p.page.getByText(/Selected: .*Hanging/).first().isVisible());
    const typed = await value(p, 'Height').catch((e) => e.message);
    p.check('and the number that was being typed', typed === '1444', typed);
    p.check('and the zoom', Math.abs((await zoomOf(p)) - zoom) < 0.05, `${zoom.toFixed(2)} → ${(await zoomOf(p)).toFixed(2)}`);
    // Android clears the storage, not the safety copy.
    p.d.restored = false;
    await p.page.evaluate(async () => {
      localStorage.clear();
      localStorage.setItem('fb:canvas-coach', 'done');
      for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name);
    });
    await p.page.goto(server.url + '?cleared');
    await p.page.getByRole('button', { name: 'Bring it back' }).waitFor();
    await p.shot('lost');
    await p.tap('button', 'Bring it back');
    await p.page.getByRole('button', { name: /Wardrobe/ }).first().waitFor().then(
      () => p.check('lost work comes back from the safety copy', true),
      () => p.check('lost work comes back from the safety copy', false),
    );
    await p.shot('back');
  },
  async sideways(p) {
    await wardrobe(p);
    const box = await p.page.locator('svg[data-drawing]').first().boundingBox();
    p.check('the drawing keeps the height', box.height > 260, `${Math.round(box.width)} × ${Math.round(box.height)} px`);
    await p.shot('closed');
    await p.page.touchscreen.tap(...(await centre(p.page.locator('svg[data-drawing]').first())));
    await p.wait(200);
    const row = await p.page.getByRole('toolbar', { name: 'Adjust the selection' }).boundingBox();
    p.check('the row stands beside the drawing and fits', row.y + row.height <= 412 && row.width < 140, `${Math.round(row.width)} × ${Math.round(row.height)} px`);
    await p.shot('row');
    await p.tap('button', 'Full screen');
    await p.wait(300);
    const full = await p.page.locator('.stage').first().boundingBox();
    p.check(
      'full screen leaves only the drawing and its row',
      full.y === 0 && Math.round(full.height) === SIDEWAYS.height && !(await p.page.locator('.work > .side').isVisible()),
      `${Math.round(full.width)} × ${Math.round(full.height)} px from ${Math.round(full.y)}`,
    );
    await p.shot('full');
    await p.back();
    p.check('Back leaves full screen', !(await p.page.locator('html.fb-full').count()));
    await p.page.locator('svg[data-drawing]').first().getByRole('button', { name: /^Width 1200 mm$/ }).first().tap().catch(() => {});
    await p.wait(400);
    p.check('a size tag opens the panel', await p.page.locator('.side-body').isVisible());
    await p.shot('open');
    p.check('no sideways scroll', await noSideScroll(p.page));
    await p.back();
    p.check('Back closes the panel', !(await p.page.locator('.side-body').isVisible()));
    await p.page.getByRole('radio', { name: 'Cut List' }).or(p.page.getByRole('link', { name: /^Cut List/ })).first().tap();
    await p.wait(500);
    await p.shot('cut-list');
  },
  async small(p) {
    await office(p);
    p.check('no sideways scroll on the plan', await noSideScroll(p.page));
    await p.page.touchscreen.tap(...(await centre(p.page.locator('svg[data-drawing^="plan:"]').getByRole('button', { name: /mm$/ }).first())));
    await p.wait(300);
    const cut = await p.page.getByRole('toolbar', { name: 'Adjust the selection' }).evaluate((e) =>
      [...e.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.width < 40 || r.height < 44;
      }).length,
    );
    p.check('every button of the row fits and is large enough', cut === 0, `${cut} do not`);
    await p.shot('row');
    await p.tap('radio', '3D');
    await p.wait(1200);
    p.check('no sideways scroll in 3D', await noSideScroll(p.page));
    await p.shot('3d');
  },
};
const PHONES = { sideways: { viewport: SIDEWAYS }, room: { viewport: SMALL }, small: { viewport: SMALL } };

const names = Object.keys(SECTIONS).filter((n) => !only || only.includes(n));
/** Three at a time: the 3D view is drawn by the processor here. */
const queue = [...names];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      let p;
      try {
        p = await open(n, PHONES[n]);
        await SECTIONS[n](p);
        p.check('no script errors', p.errors.length === 0, p.errors.join(' | '));
      } catch (e) {
        line(p?.page.viewportSize().width ?? 0, `${n}: ran to its end`, false, e.message.split('\n')[0]);
        await p?.shot('failed').catch(() => {});
      }
      await p?.ctx.close();
    }
  }),
);
server.close();
await finish(browser, results);
