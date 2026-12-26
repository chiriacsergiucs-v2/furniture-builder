// ADR-322: the installed app on a running Android (a phone with USB debugging, or an emulator), touched through `adb`
// and read through the WebView's own debugging port, so taps, Back, turning the phone and being ended in the background
// are Android's, not a browser's.
//   node tools/android/device-check.mjs <app-debug.apk> [out dir]
// It installs the debug build (its own id, beside a release) and clears that build's data first.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { _android as android } from 'playwright-core';
import { makeChecker, trackErrors } from '../lib/harness.mjs';

const [apk, out = 'device-check'] = process.argv.slice(2);
const APP = 'io.github.chiriacsergiucsv2.furniturebuilder.debug';
const SCREEN = `${APP}/io.github.chiriacsergiucsv2.furniturebuilder.MainActivity`;
mkdirSync(out, { recursive: true });
const results = [];
const { check: line } = makeChecker(results);
let width = 0;
const check = (name, ok, detail) => line(width, name, !!ok, detail);
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e8, timeout: 90_000 });
const sh = (cmd) => adb('shell', cmd).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) =>
  writeFileSync(`${out}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
/** The activity on top, as Android names it. */
const top = () => /topResumedActivity=.*?(\S+\/\S+)/.exec(sh('dumpsys activity activities'))?.[1] ?? '';
async function until(what, test, ms = 15_000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await Promise.resolve()
      .then(test)
      .catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`waited for ${what}`);
    await sleep(200);
  }
}
/** Never waits for ever: a page under one of Android's own screens hears no touch. */
const within = (what, work, ms) => {
  let timer;
  const late = new Promise((_, no) => {
    timer = setTimeout(() => no(new Error(`${what} took over ${ms / 1000} s`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};
const notes = {};

const [device] = await android.devices();
if (!device) throw new Error('No Android device: start an emulator or connect a phone.');
let page;
/** The app's page; a new one after each start of the app. */
async function attach() {
  // By process: just after a restart, the page of the ended one is still listed.
  page = await until(
    'the page of the running app',
    async () => {
      const pid = Number(sh(`pidof ${APP}`));
      const found = await device.webViews().find((v) => v.pid() === pid)?.page();
      return found && (await found.evaluate(() => document.readyState === 'complete')) && found;
    },
    60_000,
  );
  page.setDefaultTimeout(15_000);
  // Every start of the app counts, not only the last.
  logs.push(trackErrors(page));
  width = await page.evaluate(() => innerWidth);
}
const logs = [];
/** Where the page's corner is on the glass, measured with a touch the app itself never hears. */
let corner = null;
async function measure() {
  const [w, h] = /cur=(\d+)x(\d+)/.exec(sh('dumpsys window displays')).slice(1).map(Number);
  const [x, y] = [Math.round(w / 2), Math.round(h / 2)];
  const seen = page.evaluate(
    () =>
      new Promise((done) => {
        const kinds = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click'];
        const hear = (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.type !== 'touchstart') return;
          const { clientX, clientY } = e.touches[0];
          setTimeout(() => {
            for (const k of kinds) window.removeEventListener(k, hear, true);
            done([clientX, clientY, devicePixelRatio]);
          }, 400);
        };
        for (const k of kinds) window.addEventListener(k, hear, { capture: true, passive: false });
      }),
  );
  await sleep(300);
  sh(`input tap ${x} ${y}`);
  const [cx, cy, dpr] = await within('the touch reaching the page', seen, 10_000);
  corner = { left: x - cx * dpr, top: y - cy * dpr, dpr };
}
const glass = (x, y) => [
  Math.round(corner.left + x * corner.dpr),
  Math.round(corner.top + y * corner.dpr),
];
async function centre(loc) {
  const b = await loc.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}
async function tap(loc) {
  await loc.waitFor();
  await sleep(150);
  const [x, y] = glass(...(await centre(loc)));
  sh(`input tap ${x} ${y}`);
  await sleep(350);
}
const back = async () => {
  sh('input keyevent KEYCODE_BACK');
  await sleep(600);
};
const button = (name) => page.getByRole('button', { name }).first();
const divider = () => page.getByRole('slider', { name: /^Divider/ }).first();
const mm = async () => Number(await divider().getAttribute('aria-valuenow'));

/** The colour of one point of the screen: a raw picture is width, height, format and colour space, then RGBA. */
const pixel = (x, y) => {
  const raw = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 1e8, timeout: 90_000 });
  const i = 16 + 4 * (Math.round(y) * raw.readUInt32LE(0) + Math.round(x));
  return [...raw.subarray(i, i + 3)];
};

/** One part of the check. When it stops early, the app is started again, so the parts after it still run. */
async function part(name, go) {
  try {
    await within('it', go(), 150_000);
  } catch (e) {
    check(`${name}: ran to its end`, false, `${e.message.split('\n')[0]}; on top: ${top()}`);
    shot(`failed-${name.replace(/\W+/g, '-')}`);
    sh('settings put system user_rotation 0');
    sh(`am force-stop ${APP}`);
    sh(`am start -W -n ${SCREEN}`);
    await attach();
    await page.evaluate(() => (location.hash = 'editor'));
    await sleep(2500);
    await measure();
    await tap(page.getByRole('radio', { name: 'Front' }));
  }
}

try {
  adb('install', '-r', '-t', apk);
  sh(`pm clear ${APP}`);
  // Android explains full screen once, in a window that covers the app and takes every touch.
  sh('settings put secure immersive_mode_confirmations confirmed');
  sh('settings put system accelerometer_rotation 0; settings put system user_rotation 0');
  const start = sh(`am start -W -n ${SCREEN}`);
  notes.coldStartMs = Number(/TotalTime: (\d+)/.exec(start)?.[1]);
  await attach();
  notes.android = sh('getprop ro.build.version.release');
  notes.webView = await page.evaluate(() => /Chrome\/([\d.]+)/.exec(navigator.userAgent)?.[1]);
  await page.evaluate(() => localStorage.setItem('fb:canvas-coach', 'done'));
  await page.reload();
  await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
  notes.pageReadyMs = await page.evaluate(() =>
    Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
  );
  check('the app starts on its own Projects page', true, `Android ${notes.android}, WebView ${notes.webView}`);
  const bars = await page.evaluate(() => document.querySelector('header.bar').getBoundingClientRect().top);
  check('the top bar starts at the top of the page', bars === 0);
  shot('1-projects');
  await measure();

  await tap(button(/New single piece/));
  const wardrobe = page.locator('dialog[open]').getByRole('button', { name: /Wardrobe: 2 doors, hanging \+ shelves/ }).first();
  await wardrobe.scrollIntoViewIfNeeded();
  await tap(wardrobe);
  const svg = page.locator('svg[data-drawing^="front:"]').first();
  await svg.waitFor();
  await sleep(600);
  shot('2-editor');
  const [cx, cy] = await centre(svg);
  const left = glass(cx - 60, cy);
  sh(`input tap ${left.join(' ')}`);
  await sleep(500);
  sh(`input tap ${left.join(' ')}`);
  await sleep(500);
  check('a finger selects a space', await page.getByText(/Selected: Left/).first().isVisible());
  shot('3-selected');
  const before = await mm();
  const from = glass(...(await centre(divider())));
  sh(`dumpsys gfxinfo ${APP} reset`);
  sh(`input swipe ${from[0]} ${from[1]} ${from[0]} ${from[1] + 140} 900`);
  await sleep(500);
  const after = await mm();
  check('a finger drags a divider', after !== before, `${before} → ${after} mm`);
  notes.dragFrames = sh(`dumpsys gfxinfo ${APP}`)
    .split('\n')
    .filter((l) => /Total frames|Janky frames:|percentile/.test(l))
    .slice(0, 6)
    .map((l) => l.trim());
  await tap(button(/^Undo/));
  check('Undo takes it back', (await mm()) === before);

  await part('coming back', async () => {
    // Being ended in the background, and coming back.
    sh('input keyevent KEYCODE_HOME');
    await sleep(1500);
    // Android ends it this way only once it is idle in the background.
    await until(
      'the app to end',
      () => {
        sh(`am kill ${APP}`);
        return sh(`pidof ${APP} || true`) === '';
      },
      60_000,
    );
    sh(`am start -W -n ${SCREEN} -a android.intent.action.MAIN -c android.intent.category.LAUNCHER`);
    await attach();
    await until('the drawing again', () => page.locator('svg[data-drawing^="front:"]').first().isVisible(), 30_000);
    await sleep(1500);
    check('ended in the background, it comes back in the editor with the selection', await page.getByText(/Selected: Left/).first().isVisible());
    shot('4-back-again');
    await measure();
  });

  await part('turning', async () => {
    // Turning the phone.
    sh('settings put system user_rotation 1');
    await until('the turn', () => page.evaluate(() => innerWidth > innerHeight));
    await sleep(1200);
    shot('5-sideways');
    await measure();
    const wide = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    check('held sideways nothing scrolls sideways and the selection stays', wide[0] <= wide[1] + 1 && (await page.locator('.android-adjust').isVisible()), wide.join(' of '));
    await tap(button('Full screen'));
    await sleep(800);
    shot('6-full');
    check('full screen takes the bars away', await page.locator('html.fb-full').count());
    await back();
    check('Back leaves full screen', !(await page.locator('html.fb-full').count()) && top().startsWith(APP));
    sh('settings put system user_rotation 0');
    await until('the turn back', () => page.evaluate(() => innerWidth < innerHeight));
    await sleep(1000);
    await measure();
  });

  await part('3D', async () => {
    // 3D.
    await tap(page.getByRole('radio', { name: '3D' }));
    await page.locator('.view.three canvas').waitFor({ timeout: 40_000 });
    await sleep(4000);
    shot('7-3d');
    check('3D draws', !(await page.getByText(/3D is not available/).count()));
    await tap(page.getByRole('radio', { name: 'Front' }));
  });

  await part('files out', async () => {
    // Files out.
    await tap(page.getByRole('link', { name: /^Cut List/ }).first());
    await tap(button(/CSV/));
    await tap(button('Send to another app'));
    await until('the share sheet', () => /Chooser|Resolver|intentresolver/i.test(top()));
    check('sharing opens Android’s share sheet', true, top());
    await sleep(3000);
    shot('8-share');
    await back();
    await until('the app', () => top().startsWith(APP));
    // A sheet closed without a choice is not a share (G-753): the question stays, ready again after a moment.
    await until('the question again', () => button('Save to this phone').isEnabled());
    check('backing out of the share sheet keeps the question', true);
    await tap(button('Save to this phone'));
    await until('the file picker', () => /documentsui/i.test(top()));
    check('saving opens Android’s file picker', true, top());
    await sleep(3000);
    shot('9-save');
    await back();
    if (/documentsui/i.test(top())) await back();
    await until('the app', () => top().startsWith(APP));
    check('backing out of it keeps the question', await button('Save to this phone').isVisible());
    await back();
  });

  await part('printing', async () => {
    await tap(page.getByRole('link', { name: /^Cut List/ }).first());
    await tap(button(/^Print/));
    await until('the print screen', () => /printspooler/i.test(top()), 25_000);
    check('Print opens Android’s print screen', true, top());
    // The preview names its pages once Android has the pages, and draws them a little later.
    const pages = await until(
      'the pages of the preview',
      () => {
        sh('uiautomator dump /sdcard/screen.xml');
        return /Page \d+ of \d+/.exec(sh('cat /sdcard/screen.xml'))?.[0];
      },
      60_000,
    ).catch(() => null);
    await sleep(5000);
    shot('10-print');
    check('the print preview has pages', pages, pages ?? 'none');
    // The margin of the first page, a little inside its top left corner: paper, not the app's own colour.
    const at = /Page 1 of[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/
      .exec(sh('cat /sdcard/screen.xml'))
      ?.slice(1)
      .map(Number);
    const margin = at && pixel(at[0] + (at[2] - at[0]) * 0.03, at[1] + (at[3] - at[1]) * 0.02);
    check('the margins of the page are white', margin?.every((v) => v > 240), String(margin));
    if (!pages) writeFileSync(`${out}/print-screen.xml`, sh('cat /sdcard/screen.xml'));
    await back();
    await until('the app', () => top().startsWith(APP));
  });

  await part('files in', async () => {
    // Files in: a file another app shows. The shell's own provider is not there, so a plain web link stands for it.
    const code = await page.evaluate(() => location.hash);
    check('the app kept its place', code === '#editor', code);
    notes.memoryMb = Math.round(Number(/TOTAL PSS:\s+(\d+)/.exec(sh(`dumpsys meminfo ${APP}`))?.[1] ?? 0) / 1024);
    sh(`am start -W -n ${SCREEN} -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT not-a-code`);
    await page.getByText('Open the design from this link?', { exact: false }).waitFor();
    check('a text another app shares is asked about', true);
    await back();
  });
  check('no script errors', logs.flat().length === 0, logs.flat().join(' | '));

  // Back all the way.
  for (let i = 0; i < 6 && top().startsWith(APP); i++) await back();
  check('Back goes all the way out of the app', !top().startsWith(APP), top());
  const crash = sh('logcat -d -b crash');
  check('Android recorded no crash of the app', !crash.includes(APP), crash.slice(0, 300));
} catch (e) {
  check('ran to its end', false, e.message.split('\n')[0]);
  shot('failed');
}
writeFileSync(`${out}/log.txt`, adb('logcat', '-d', '-t', '4000'));
writeFileSync(`${out}/notes.json`, JSON.stringify(notes, null, 2));
console.log(JSON.stringify(notes, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
await device.close();
process.exit(failed ? 1 : 0);
